import User from './models/User';
import Notification from './models/Notification';
import { sendEmailInBackground } from './sendEmail';
import { getTemplates, renderEmail } from './emailTemplates';

// Telling buyers, sellers and our team about an order, and keeping its
// history list. Shared by the order workflow, link monitoring and the jobs.

const idOf = (x) => String(x?._id || x || '');

const orderLink = (order) => `/orders/${order._id}`;
export const site = (order) => order.site?.domain || 'your order';

export const activeAdmins = () => User.find({ role: 'admin', isSuspended: { $ne: true } }).select('name email');

// Sends an in-app notification and an email to `to` (buyer, seller, admins).
export const notify = async (order, to, message, { emailSubject, from } = {}) => {
  const people = [];
  const load = async (id) => (id && id.email !== undefined ? id : User.findById(idOf(id)).select('name email'));
  if (to.includes('buyer')) people.push(await load(order.buyer));
  if (to.includes('seller')) people.push(await load(order.seller));
  if (to.includes('admins')) people.push(...(await activeAdmins()));
  await sendUpdate(people, { message, link: orderLink(order), subject: emailSubject || `Order update: ${site(order)}`, from });
};

// The notification and email themselves, for any kind of order.
export const sendUpdate = async (people, { message, link, subject, from, button = 'Open the order' }) => {
  const recipients = people.filter(Boolean).filter((p, i, all) => all.findIndex((q) => idOf(q) === idOf(p)) === i);
  if (!recipients.length) return;

  await Notification.insertMany(recipients.map((p) => ({
    recipient: p._id,
    sender: from || undefined,
    type: 'order_update',
    message: message.slice(0, 500),
    link,
  })));

  // Module 12: the email frame is the editable "notification" template.
  const templates = await getTemplates().catch(() => null);
  await Promise.all(recipients.map(async (p) => {
    if (!p.email) return;
    const mail = await renderEmail('notification', { name: p.name || '', message }, { button, link, subject, templates: templates || undefined });
    sendEmailInBackground({ email: p.email, subject: mail.subject, html: mail.html, text: mail.text }, 'Order email');
  }));
};

export const addEvent = (order, { by, role, type, note }) => {
  order.events.push({ at: new Date(), by: by || undefined, role, type, note });
  order.lastActivityAt = new Date();
};

