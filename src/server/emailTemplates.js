import Setting from './models/Setting';
import { escapeHtml } from './escape';
import BRAND from '@/data/brand';
import { EMAIL_TEMPLATES, TEMPLATE_KEYS } from '@/data/emailTemplates';

// Module 12: editable emails. The text comes from Admin → Email templates
// (Setting "emailTemplates"), or the defaults in data/emailTemplates.js.
// Everything is escaped and put into one branded layout.

const KEY = 'emailTemplates';
const cache = { value: null, at: 0 };

export const getTemplates = async () => {
  if (cache.value && Date.now() - cache.at < 30_000) return cache.value;
  const doc = await Setting.findOne({ key: KEY }).lean().catch(() => null);
  const saved = doc?.value || {};
  cache.value = Object.fromEntries(TEMPLATE_KEYS.map((k) => {
    const def = EMAIL_TEMPLATES[k];
    const s = saved[k] || {};
    return [k, {
      subject: typeof s.subject === 'string' && s.subject.trim() ? s.subject : def.subject,
      body: typeof s.body === 'string' && s.body.trim() ? s.body : def.body,
      edited: !!(s.subject || s.body),
      updatedAt: s.updatedAt || null,
    }];
  }));
  cache.at = Date.now();
  return cache.value;
};

export const saveTemplate = async (key, { subject, body }, by) => {
  const doc = await Setting.findOne({ key: KEY }).lean();
  const value = { ...(doc?.value || {}) };
  if (subject === null && body === null) delete value[key];
  else value[key] = { subject, body, updatedAt: new Date() };
  await Setting.updateOne({ key: KEY }, { $set: { value, updatedBy: by } }, { upsert: true });
  cache.value = null;
  return getTemplates();
};

const fill = (text, vars) => String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''));

const base = () => (process.env.FRONTEND_URL || '').replace(/\/$/, '');
const absolute = (link) => (!link ? '' : /^https?:\/\//.test(link) ? link : `${base()}${link.startsWith('/') ? '' : '/'}${link}`);

// The branded frame: the name in the site colours, the text, an optional
// button, and a footer.
export const layout = ({ paragraphs, button, link }) => {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.6">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
  const href = absolute(link);
  const cta = button && href
    ? `<p style="margin:22px 0 8px"><a href="${escapeHtml(href)}" style="display:inline-block;background:#1f4d3a;color:#ffffff;padding:11px 20px;border-radius:9px;text-decoration:none;font-weight:600">${escapeHtml(button)}</a></p>`
    : '';
  const [first, second] = BRAND.wordmark;
  return `<div style="background:#f7f3ea;padding:28px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1b1b18">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6e0d2;border-radius:14px;padding:28px">
    <p style="margin:0 0 22px;font-size:19px;font-weight:800;letter-spacing:-0.3px"><span style="color:#1f4d3a">${escapeHtml(first)}</span><span style="color:#957a3e">${escapeHtml(second)}</span></p>
    <div style="font-size:15px">${body}${cta}</div>
  </div>
  <p style="max-width:560px;margin:14px auto 0;text-align:center;font-size:12px;color:#7a746a">${escapeHtml(BRAND.name)} · ${escapeHtml(BRAND.tagline)}</p>
</div>`;
};

// { subject, html, text } for a template. `vars` are filled in (and
// escaped); `button` + `link` add a button. `subject` overrides an empty
// template subject (the notification frame uses each update's own subject).
export const renderEmail = async (key, vars = {}, { button, link, subject, templates } = {}) => {
  const t = (templates || (await getTemplates()))[key];
  const all = { site: BRAND.name, ...vars };
  const text = fill(t.body, all).trim();
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const btn = button || EMAIL_TEMPLATES[key].button;
  return {
    subject: fill(t.subject, all).trim() || subject || BRAND.name,
    html: layout({ paragraphs, button: btn && !btn.startsWith('(') ? btn : undefined, link: link || vars.link }),
    text: `${text}${link || vars.link ? `\n\n${absolute(link || vars.link)}` : ''}`,
  };
};
