import crypto from 'node:crypto';
import sendEmail from '../sendEmail';
import ContactMessage from '../models/ContactMessage';
import User from '../models/User';
import Notification from '../models/Notification';
import { protect } from '../auth';
import { escapeHtml } from '../escape';
import { json, readBody, serverError, queryParams, getPaging, pageInfo, escapeRegex } from '../http';
import { str, email as emailField, objectId, oneOf } from '../validate';
import { rateLimit, clientIp, HOUR } from '../rateLimit';
import { renderEmail } from '../emailTemplates';
import { can } from '../staff';
import logActivity from '../logger';

// The contact form (Module 12: every message is kept as a ticket in Admin →
// Contact inbox, and our team replies from there by email).

const STATUSES = ['new', 'open', 'replied', 'closed'];
export const CONTACT_TOPICS = ['general', 'buying', 'selling', 'billing', 'partnership', 'other'];
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newRef = () => Array.from(crypto.randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('');

const oneLine = (s) => String(s || '').replace(/[\r\n]+/g, ' ');

export const submitContact = async (request) => {
  try {
    const body = await readBody(request);
    const name = str(body.name, 'name', 'Name', { max: 80 });
    const from = emailField(body.email).toLowerCase();
    const message = str(body.message, 'message', 'Message', { max: 5000 });
    const topic = oneOf(body.topic, 'topic', 'Topic', CONTACT_TOPICS, { required: false }) || 'general';

    const limited = rateLimit('contact', clientIp(request), { limit: 5, windowMs: HOUR });
    if (limited) return limited;

    // Signed in? Link the ticket to the account (a missing or old token is fine).
    const auth = request.headers.get('authorization') ? await protect(request).catch(() => ({})) : {};
    let ticket;
    for (let i = 0; i < 4 && !ticket; i += 1) {
      try {
        ticket = await ContactMessage.create({ ref: newRef(), name, email: from, topic, message, user: auth.user?._id });
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }

    // Tell our support team in the app, and the owner by email (as before).
    const team = await User.find({ role: 'admin', isSuspended: { $ne: true } }).select('_id staffRole email role');
    const support = team.filter((u) => can(u, 'support'));
    if (support.length) {
      await Notification.insertMany(support.map((u) => ({
        recipient: u._id, type: 'contact', message: `New contact message from ${oneLine(name)} (#${ticket.ref})`, link: `/admin/inbox?open=${ticket._id}`,
      })));
    }
    sendEmail({
      email: process.env.MY_EMAIL,
      subject: `Contact #${ticket.ref} from ${oneLine(name)}`,
      text: `New message from the contact form (#${ticket.ref}):\n\nName: ${name}\nEmail: ${from}\nTopic: ${topic}\n\n${message}\n\nReply from Admin → Contact inbox.`,
      html: `<div style="font-family:sans-serif;max-width:560px"><h2 style="margin:0 0 12px">Contact #${escapeHtml(ticket.ref)}</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(from)}<br><strong>Topic:</strong> ${escapeHtml(topic)}</p>
        <p style="white-space:pre-wrap">${escapeHtml(message)}</p><p style="color:#7a746a;font-size:13px">Reply from Admin → Contact inbox.</p></div>`,
    }).catch((err) => console.error('Contact email failed:', err.message));

    return json({ success: true, ref: ticket.ref, message: `Thank you! Your message has been sent. Your reference is #${ticket.ref}.` });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- Admin → Contact inbox ----------

// GET /api/admin/inbox?status=new|open|replied|closed|all&q=&page=
export const listInbox = async (request) => {
  try {
    const q = queryParams(request);
    const status = q.status === 'all' ? null : STATUSES.includes(q.status) ? q.status : null;
    const query = {};
    if (status) query.status = status;
    else if (q.status !== 'all') query.status = { $ne: 'closed' };
    if (q.q) {
      const re = { $regex: escapeRegex(String(q.q).slice(0, 80)), $options: 'i' };
      query.$or = [{ name: re }, { email: re }, { ref: re }, { message: re }];
    }
    const paging = getPaging(request);
    const [messages, total, counts] = await Promise.all([
      ContactMessage.find(query).sort({ lastActivityAt: -1 }).skip(paging.skip).limit(paging.limit).populate('user', 'name role').lean(),
      ContactMessage.countDocuments(query),
      ContactMessage.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    return json({
      messages,
      counts: Object.fromEntries(STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.n || 0])),
      ...pageInfo(total, paging),
    });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/inbox/:id { action: reply | status | note, text, status }
export const actOnMessage = async (request, params, user) => {
  try {
    const ticket = await ContactMessage.findById(objectId(params.id, 'id', 'Message'));
    if (!ticket) return json({ message: 'Message not found' }, 404);
    const body = await readBody(request);
    const action = oneOf(body.action, 'action', 'Action', ['reply', 'status', 'note']);
    const now = new Date();

    if (action === 'status') {
      ticket.status = oneOf(body.status, 'status', 'Status', STATUSES);
      ticket.lastActivityAt = now;
      await ticket.save();
      return json({ message: 'Updated.', ticket: await ticket.populate('user', 'name role') });
    }
    if (action === 'note') {
      ticket.note = str(body.text, 'text', 'Note', { required: false, max: 2000 }) || '';
      await ticket.save();
      return json({ message: 'Note saved.', ticket: await ticket.populate('user', 'name role') });
    }

    const text = str(body.text, 'text', 'Reply', { min: 2, max: 5000 });
    const limited = rateLimit('inbox-reply', user.id, { limit: 60, windowMs: HOUR });
    if (limited) return limited;
    const mail = await renderEmail('contact_reply', { name: ticket.name, reply: text, ref: ticket.ref, original: ticket.message });
    let sent = true;
    try {
      await sendEmail({ email: ticket.email, subject: mail.subject, html: mail.html, text: mail.text });
    } catch (err) {
      sent = false;
      console.error('Contact reply email failed:', err.message);
    }
    ticket.replies.push({ at: now, by: user._id, text, sent });
    if (sent) ticket.status = 'replied';
    ticket.lastActivityAt = now;
    await ticket.save();
    await logActivity(user._id, 'CONTACT_REPLY', ticket._id, `Replied to #${ticket.ref}`);
    return json({
      message: sent ? `Reply sent to ${ticket.email}.` : 'The reply is saved, but the email could not be sent. Try again later.',
      ticket: await ticket.populate([{ path: 'user', select: 'name role' }, { path: 'replies.by', select: 'name' }]),
    }, sent ? 200 : 502);
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/inbox/:id (opening a new message marks it open)
export const getMessage = async (request, params) => {
  try {
    const ticket = await ContactMessage.findById(objectId(params.id, 'id', 'Message')).populate('user', 'name role').populate('replies.by', 'name');
    if (!ticket) return json({ message: 'Message not found' }, 404);
    if (ticket.status === 'new') {
      ticket.status = 'open';
      await ticket.save();
    }
    const earlier = await ContactMessage.find({ email: ticket.email, _id: { $ne: ticket._id } }).sort({ createdAt: -1 }).limit(5).select('ref status createdAt').lean();
    return json({ ticket, earlier });
  } catch (error) {
    return serverError(error);
  }
};
