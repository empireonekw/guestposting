import Setting from '../models/Setting';
import Referral from '../models/Referral';
import User from '../models/User';
import sendEmail from '../sendEmail';
import { json, readBody, serverError, queryParams, getPaging, pageInfo } from '../http';
import { str, objectId, oneOf, num, ValidationError } from '../validate';
import { getTemplates, saveTemplate, renderEmail } from '../emailTemplates';
import { getReferralSettings, setReferralSettings, ensureCode } from '../referrals';
import { rateLimit, HOUR, MINUTE } from '../rateLimit';
import logActivity from '../logger';
import { EMAIL_TEMPLATES, TEMPLATE_KEYS, SAMPLE_VARS } from '@/data/emailTemplates';

// Module 12: the announcement bar, email templates and the referral program.

// ---------- announcement bar ----------

// What shows today (kept the same until our team edits it).
export const DEFAULT_ANNOUNCEMENT = {
  enabled: true,
  label: 'New:',
  text: 'link packages and niche edits.',
  linkText: 'Let our team pick the sites',
  href: '/packages',
  version: 1,
};
const cache = { value: null, at: 0 };

export const getAnnouncementValue = async () => {
  if (cache.value && Date.now() - cache.at < 30_000) return cache.value;
  const doc = await Setting.findOne({ key: 'announcement' }).lean();
  cache.value = { ...DEFAULT_ANNOUNCEMENT, ...(doc?.value || {}) };
  cache.at = Date.now();
  return cache.value;
};

// GET /api/announcement (public)
export const getAnnouncement = async () => {
  try {
    const a = await getAnnouncementValue();
    return json(a.enabled ? a : { enabled: false, version: a.version });
  } catch (error) {
    return serverError(error);
  }
};

// A site path ("/packages") or a full https link.
const readHref = (value) => {
  const v = str(value, 'href', 'Link', { required: false, max: 300 });
  if (!v) return '';
  if (v.startsWith('/') && !v.startsWith('//')) return v;
  if (/^https:\/\/[^\s]+$/i.test(v)) return v;
  throw new ValidationError('Use a page on this site (like /packages) or a full https:// link', 'href');
};

// PUT /api/admin/announcement
export const updateAnnouncement = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const current = await getAnnouncementValue();
    const next = {
      enabled: !!body.enabled,
      label: str(body.label, 'label', 'Label', { required: false, max: 20 }) || '',
      text: str(body.text, 'text', 'Message', { required: !!body.enabled, max: 120 }) || '',
      linkText: str(body.linkText, 'linkText', 'Link text', { required: false, max: 50 }) || '',
      href: readHref(body.href),
    };
    // A changed message shows again to people who closed the old one.
    const changed = ['label', 'text', 'linkText', 'href'].some((k) => next[k] !== current[k]);
    next.version = (current.version || 1) + (changed ? 1 : 0);
    await Setting.updateOne({ key: 'announcement' }, { $set: { value: next, updatedBy: user._id } }, { upsert: true });
    cache.value = next;
    cache.at = Date.now();
    await logActivity(user._id, 'ANNOUNCEMENT_UPDATED', null, next.enabled ? next.text : 'Announcement bar turned off');
    return json(next);
  } catch (error) {
    return serverError(error);
  }
};

export const adminGetAnnouncement = async () => {
  try {
    return json(await getAnnouncementValue());
  } catch (error) {
    return serverError(error);
  }
};

// ---------- email templates ----------

const templateList = async () => {
  const saved = await getTemplates();
  return TEMPLATE_KEYS.map((key) => ({
    key,
    label: EMAIL_TEMPLATES[key].label,
    when: EMAIL_TEMPLATES[key].when,
    vars: EMAIL_TEMPLATES[key].vars,
    required: EMAIL_TEMPLATES[key].required || [],
    defaults: { subject: EMAIL_TEMPLATES[key].subject, body: EMAIL_TEMPLATES[key].body },
    ...saved[key],
  }));
};

// GET /api/admin/email-templates
export const listTemplates = async () => {
  try {
    return json({ templates: await templateList() });
  } catch (error) {
    return serverError(error);
  }
};

const readTemplate = (key, body) => {
  const def = EMAIL_TEMPLATES[key];
  const subject = str(body.subject, 'subject', 'Subject', { required: key !== 'notification', max: 200 }) || '';
  const text = str(body.body, 'body', 'Email text', { max: 5000 });
  (def.required || []).forEach((v) => {
    if (!text.includes(`{{${v}}}`)) throw new ValidationError(`Keep {{${v}}} in the text: it is where the ${def.vars[v].toLowerCase()} goes.`, 'body');
  });
  return { subject, body: text };
};

// PUT /api/admin/email-templates { key, subject, body } or { key, reset: true }
export const updateTemplate = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const key = oneOf(body.key, 'key', 'Template', TEMPLATE_KEYS);
    if (body.reset) await saveTemplate(key, { subject: null, body: null }, user._id);
    else await saveTemplate(key, readTemplate(key, body), user._id);
    await logActivity(user._id, 'EMAIL_TEMPLATE_UPDATED', null, `${EMAIL_TEMPLATES[key].label}${body.reset ? ' reset to default' : ''}`);
    return json({ templates: await templateList() });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/email-templates/preview { key, subject, body, send? }:
// the email with sample values; with send, also emails it to you.
export const previewTemplate = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const key = oneOf(body.key, 'key', 'Template', TEMPLATE_KEYS);
    const draft = readTemplate(key, body);
    const templates = { ...(await getTemplates()), [key]: draft };
    const mail = await renderEmail(key, { ...SAMPLE_VARS, name: user.name || SAMPLE_VARS.name }, {
      templates, ...(key === 'notification' ? { button: 'Open the order', link: '/orders', subject: 'Order update: example.com' } : {}),
    });
    if (body.send) {
      const limited = rateLimit('template-test', user.id, { limit: 10, windowMs: HOUR });
      if (limited) return limited;
      try {
        await sendEmail({ email: user.email, subject: `[Test] ${mail.subject}`, html: mail.html, text: mail.text });
      } catch (err) {
        return json({ message: `The test email couldn’t be sent: ${err.message}`, ...mail }, 502);
      }
      return json({ message: `Test sent to ${user.email}.`, ...mail });
    }
    return json(mail);
  } catch (error) {
    return serverError(error);
  }
};

// ---------- referrals ----------

const SITE = () => (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');

// GET /api/referrals: my link and the people I referred.
export const myReferrals = async (request, params, user) => {
  try {
    const limited = rateLimit('referrals', user.id, { limit: 60, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const settings = await getReferralSettings();
    const code = await ensureCode(user._id);
    const list = await Referral.find({ referrer: user._id }).sort({ createdAt: -1 }).limit(100).populate('referred', 'name createdAt').lean();
    const sum = (status) => list.filter((r) => r.status === status).reduce((a, r) => a + (r.reward || 0), 0);
    return json({
      enabled: settings.enabled,
      reward: settings.reward,
      code,
      link: `${SITE()}/register?ref=${code}`,
      referrals: list.map((r) => ({
        _id: r._id,
        // First name only: the friend's privacy.
        name: String(r.referred?.name || 'Someone').split(' ')[0],
        joinedAt: r.createdAt,
        status: r.status,
        reward: r.reward,
      })),
      totals: { signedUp: list.length, earned: sum('earned'), paid: sum('paid') },
    });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/referrals?status=
export const adminReferrals = async (request) => {
  try {
    const q = queryParams(request);
    const query = ['signed_up', 'earned', 'paid', 'void'].includes(q.status) ? { status: q.status } : {};
    const paging = getPaging(request);
    const [rows, total, counts, settings] = await Promise.all([
      Referral.find(query).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
        .populate('referrer', 'name email').populate('referred', 'name email createdAt').lean(),
      Referral.countDocuments(query),
      Referral.aggregate([{ $group: { _id: '$status', n: { $sum: 1 }, reward: { $sum: '$reward' } } }]),
      getReferralSettings(),
    ]);
    return json({ referrals: rows, counts, settings, ...pageInfo(total, paging) });
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/admin/referrals { enabled, reward }
export const updateReferralSettings = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const settings = await setReferralSettings({
      enabled: !!body.enabled,
      reward: num(body.reward, 'reward', 'Reward', { min: 0, max: 1000 }),
    }, user._id);
    await logActivity(user._id, 'REFERRAL_SETTINGS', null, `Referrals ${settings.enabled ? 'on' : 'off'}, reward $${settings.reward}`);
    return json({ settings });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/referrals/:id { action: pay | void, reason }
// pay: credits the reward to the referrer's balance once.
export const actOnReferral = async (request, params, user) => {
  try {
    const id = objectId(params.id, 'id', 'Referral');
    const body = await readBody(request);
    const action = oneOf(body.action, 'action', 'Action', ['pay', 'void']);
    if (action === 'pay') {
      const r = await Referral.findOneAndUpdate({ _id: id, status: 'earned' }, { $set: { status: 'paid', paidAt: new Date() } }, { returnDocument: 'after' });
      if (!r) return json({ message: 'Only an earned reward can be paid.' }, 400);
      if (r.reward > 0) await User.updateOne({ _id: r.referrer }, { $inc: { balance: r.reward } });
      await logActivity(user._id, 'REFERRAL_PAID', r._id, `Paid a $${r.reward} referral reward`);
      return json({ message: `$${r.reward} added to their balance.`, referral: r });
    }
    const reason = str(body.reason, 'reason', 'Reason', { min: 3, max: 300 });
    const r = await Referral.findOneAndUpdate({ _id: id, status: { $in: ['signed_up', 'earned'] } }, { $set: { status: 'void', voidReason: reason } }, { returnDocument: 'after' });
    if (!r) return json({ message: 'This referral can’t be cancelled (already paid or cancelled).' }, 400);
    await logActivity(user._id, 'REFERRAL_VOID', r._id, reason);
    return json({ message: 'Referral cancelled.', referral: r });
  } catch (error) {
    return serverError(error);
  }
};
