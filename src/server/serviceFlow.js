import crypto from 'node:crypto';
import Order from './models/Order';
import Listing from './models/Listing';
import User from './models/User';
import Partner from './models/Partner';
import ServiceOrder from './models/ServiceOrder';
import CouponRedemption from './models/CouponRedemption';
import { sendUpdate, activeAdmins } from './orderEvents';
import sendEmail from './sendEmail';
import { escapeHtml } from './escape';
import { ownFile } from './files';
import { cleanArticle, plainText } from './articleHtml';
import { checkLink, checkPage } from './linkCheck';
import { readBrief } from './orderFlow';
import { problemText } from './linkMonitor';
import { checkoutContext, agencyDiscountOf, agencyFields, projectClientName } from './agency';
import { seesAllOrders } from '@/data/agency';
import {
  placeOrders, checkCoupon, reserveCoupon, unreserveCoupon, releaseCouponIfVoid, normalizeCode, cents,
} from './buying';
import { findOption, matchingQuery } from './services';
import { getTaxonomy } from './taxonomy';
import {
  ValidationError, str, url as urlField, email as emailField, num, oneOf, objectId,
} from './validate';
import LEGAL from '@/data/legal';
import BRAND from '@/data/brand';
import { PRODUCTS, PRODUCT_LABEL } from '@/data/products';
import {
  BRIEF_FIELDS, fieldShown, KIND_INFO, unitText, SO_OPEN, ITEM_STATUSES,
} from '@/data/services';
import { can } from './staff';

// How a service or package order runs (Module 8). Our team delivers it:
// the buyer orders with one form, our team confirms and starts, assigns it to
// a team member or a partner, records each link / publication / listing as it
// goes live, and delivers. The buyer checks it (or it is approved
// automatically), and package links keep being monitored.

const DAY = 24 * 60 * 60 * 1000;
export const CHECK_EVERY_DAYS = 30;
const MAX_ITEMS = 600;
const MAX_MESSAGES = 1000;

const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY);
const idOf = (x) => String(x?._id || x || '');
const need = (cond, message, field) => { if (!cond) throw new ValidationError(message, field); };
export const refOf = (order) => `#${idOf(order).slice(-6).toUpperCase()}`;
const linkOf = (order) => `/service-orders/${idOf(order)}`;
const refundNote = (order) => (order.paymentStatus === 'paid' ? ' You will get a full refund.' : '');

export const viewerOf = (order, user) => {
  if (!user) return null;
  // Module 9: an agency's owner and managers act as the buyer on every
  // order their team placed.
  const isBuyer = idOf(order.buyer) === user.id
    || (!!order.agency && idOf(order.agency) === idOf(user.agency) && seesAllOrders(user.agencyRole));
  const isTeam = can(user, 'orders');
  return isBuyer || isTeam ? { isBuyer, isTeam } : null;
};

export const isLate = (order, now = new Date()) => order.status === 'in_progress' && !!order.dueAt && new Date(order.dueAt) < now;

const addEvent = (order, { by, role, type, note, internal }) => {
  order.events.push({ at: new Date(), by, role, type, note: note?.slice(0, 2000), internal: internal || undefined });
  order.lastActivityAt = new Date();
};

const notifyBuyer = async (order, message, { from, subject } = {}) => {
  const buyer = await User.findById(idOf(order.buyer)).select('name email');
  await sendUpdate([buyer], { message, link: linkOf(order), subject: subject || `${order.name}: update on your order`, from });
};

// The person in charge, or every admin when nobody is.
const notifyTeam = async (order, message, { from, subject } = {}) => {
  const mine = order.assignee?.user ? await User.findOne({ _id: idOf(order.assignee.user), role: 'admin', isSuspended: { $ne: true } }).select('name email') : null;
  await sendUpdate(mine ? [mine] : await activeAdmins(), { message, link: linkOf(order), subject: subject || `${order.name} ${refOf(order)}`, from });
};

// ---------- the order form ----------

const readField = (field, body) => {
  const raw = body[field.key];
  const required = !!field.required;
  switch (field.type) {
    case 'url': return urlField(raw, field.key, field.label, { required });
    case 'email': return emailField(raw, field.key, { required });
    case 'choice': return oneOf(raw, field.key, field.label, field.choices.map(([v]) => v), { required });
    case 'article': return cleanArticle(raw, { field: field.key, required });
    default: return str(raw, field.key, field.label.replace(/\?$/, ''), { required, min: field.min || 0, max: field.max || 2000 });
  }
};

// The buyer's answers for this kind of service.
export const readServiceBrief = (kind, body = {}) => {
  const out = {};
  BRIEF_FIELDS[kind].forEach((field) => {
    if (!fieldShown(field, out)) return;
    const value = readField(field, body);
    if (value !== undefined) out[field.key] = value;
  });
  return out;
};

// Link packages: where the links point, at most one per link.
export const readTargets = (raw, quantity) => {
  const rows = (Array.isArray(raw) ? raw : []).filter((t) => t && (String(t.url || '').trim() || String(t.anchor || '').trim()));
  need(rows.length, 'Add at least one page for your links to point to.', 'targets');
  need(rows.length <= quantity, `This size has ${quantity} links, so add at most ${quantity} pages.`, 'targets');
  return rows.map((t, i) => ({
    url: urlField(t.url, 'targets', `Target URL ${i + 1}`),
    anchor: str(t.anchor, 'targets', `Anchor text ${i + 1}`, { max: 200 }),
  }));
};

export const placeServiceOrder = async (user, body) => {
  const { service, option } = await findOption(body.serviceId, body.optionId);
  const clientName = str(body.clientName, 'clientName', 'Client name', { required: false, max: 120 });
  let country;
  if (service.countries?.length) {
    country = service.countries.length === 1 && !body.country ? service.countries[0] : oneOf(body.country, 'country', 'Country', service.countries);
  }
  const brief = readServiceBrief(service.kind, body.brief || {});
  const targets = service.kind === 'link_package' ? readTargets(body.targets, option.quantity) : undefined;

  const agency = await checkoutContext(user, body.projectId || undefined);
  const price = cents(option.price);
  let coupon = null;
  let discount = 0;
  if (normalizeCode(body.couponCode)) {
    ({ coupon, discount } = await checkCoupon(String(body.couponCode), user, price));
    await reserveCoupon(coupon, price, discount);
  }
  // Module 9: an agency's volume discount, on what is left after the coupon.
  const agencyOff = agency ? agencyDiscountOf(cents(price - discount), agency.percent) : 0;
  const checkout = crypto.randomUUID();
  const order = new ServiceOrder({
    service: service._id,
    buyer: user.id,
    kind: service.kind,
    name: service.name,
    option: { id: option._id, name: option.name, quantity: option.quantity, days: option.days },
    ...(service.kind === 'link_package' ? { criteria: service.toObject().criteria } : {}),
    country,
    price,
    checkout,
    discount: cents(discount + agencyOff),
    ...(coupon ? { coupon: { code: coupon.code, id: coupon._id } } : {}),
    ...agencyFields(agency, agencyOff),
    clientName: clientName || projectClientName(agency),
    brief,
    targets,
    unread: { team: true },
  });
  const notes = [
    discount > 0 && `Coupon ${coupon.code}: $${discount} off`,
    agencyOff > 0 && `${agency.label} (${agency.percent}%): $${agencyOff} off`,
  ].filter(Boolean);
  addEvent(order, { by: user.id, role: 'buyer', type: 'ordered', note: notes.length ? notes.join(' · ') : undefined });
  try {
    await order.save();
    if (coupon) {
      await CouponRedemption.create({ coupon: coupon._id, code: coupon.code, user: user.id, checkout, serviceOrder: order._id, subtotal: price, discount });
    }
  } catch (error) {
    await ServiceOrder.deleteOne({ _id: order._id }).catch(() => {});
    if (coupon) await unreserveCoupon(coupon, price, discount);
    throw error;
  }
  await notifyTeam(order, `New order ${refOf(order)}: ${order.name}, ${option.name} ($${cents(price - discount - agencyOff)}). Check the details and start it.`, { from: user.id, subject: `New order: ${order.name}` })
    .catch((err) => console.error('Service order notification failed:', err.message));
  return order;
};

// ---------- items (links, publications, listings) ----------

// What an item's marketplace order says about it.
const fromOrder = (o) => {
  if (!o || o.status === 'cancelled') return 'problem';
  if (['lost', 'problem'].includes(o.link?.status) && o.liveLink) return 'problem';
  if (o.status === 'published' || o.status === 'completed') return 'live';
  return 'planned';
};

// The order's items with the state of their marketplace orders filled in.
// The buyer gets no prices, sellers or internal ids.
export const itemViews = async (order, { team }) => {
  const ids = order.items.filter((i) => i.order).map((i) => i.order);
  const orders = ids.length
    ? await Order.find({ _id: { $in: ids } }).select('site status price product liveLink link.status link.last dueAt seller completedAt deliveredAt targetUrl anchorText').populate('seller', 'name').lean()
    : [];
  const byId = new Map(orders.map((o) => [String(o._id), o]));
  return order.items.map((i) => {
    const o = i.order ? byId.get(String(i.order)) : null;
    const status = i.order ? fromOrder(o) : i.status;
    const view = {
      _id: i._id,
      label: i.label || o?.site?.domain,
      url: i.order ? o?.liveLink : i.url,
      status,
      note: i.note,
      targetUrl: i.targetUrl,
      anchorText: i.anchorText,
      liveAt: i.order ? o?.deliveredAt : i.liveAt,
    };
    if (!team) return view;
    return {
      ...view,
      check: i.order ? o?.link?.last && { at: o.link.last.at, verdict: o.link.last.verdict, problems: o.link.last.problems } : i.check,
      order: i.order ? { _id: i.order, status: o?.status, price: o?.price, product: o?.product, dueAt: o?.dueAt, seller: o?.seller?.name } : null,
    };
  });
};

const liveCount = async (order) => (await itemViews(order, { team: true })).filter((i) => i.status === 'live').length;

// Opens an item's page and looks for the link (packages) or just that the
// page works (publications, listings).
const lookAt = async (order, { url, targetUrl, anchorText }) => {
  if (order.kind === 'link_package' && targetUrl) {
    const result = await checkLink({
      liveLink: url, targetUrl, anchorText,
      domain: new URL(url).hostname.toLowerCase().replace(/^www\./, ''),
      expectDofollow: order.criteria?.dofollow !== false,
    });
    return { at: result.at, verdict: result.verdict, problems: result.problems, error: result.error };
  }
  return checkPage(url);
};

export const checkItem = async (order, item) => {
  const result = await lookAt(order, item);
  const bad = !['ok', 'warning'].includes(result.verdict);
  item.check = { ...result, failStreak: bad ? (item.check?.failStreak || 0) + 1 : 0 };
  return result;
};

const readItem = (order, body, existing) => {
  const has = (k) => body[k] !== undefined;
  const out = {};
  if (!existing || has('label')) out.label = str(body.label, 'label', 'Name', { required: false, max: 200 });
  if (!existing || has('url')) out.url = urlField(body.url, 'url', 'URL', { required: false });
  if (!existing || has('status')) out.status = oneOf(body.status, 'status', 'Status', ITEM_STATUSES, { required: false }) || 'planned';
  if (!existing || has('note')) out.note = str(body.note, 'note', 'Note', { required: false, max: 500 });
  if (order.kind === 'link_package') {
    if (!existing || has('targetUrl')) out.targetUrl = urlField(body.targetUrl, 'targetUrl', 'Target URL', { required: false });
    if (!existing || has('anchorText')) out.anchorText = str(body.anchorText, 'anchorText', 'Anchor text', { required: false, max: 200 });
  }
  const next = { ...(existing ? existing.toObject() : {}), ...out };
  need(next.label || next.url, 'Add a name or a URL.', 'label');
  if (next.status === 'live') {
    need(next.url, 'Add the live URL first.', 'url');
    if (order.kind === 'link_package') need(next.targetUrl, 'Add the target URL, so we can check the link.', 'targetUrl');
  }
  return out;
};

// ---------- what each side may do ----------

export const availableActions = (order, viewer) => {
  const s = order.status;
  const out = [];
  if (viewer.isBuyer) {
    if ((s === 'new' || s === 'needs_info') && !order.startedAt) out.push('cancel');
    if (s === 'new' || s === 'needs_info') out.push('send_info');
    if (s === 'delivered') out.push('approve', 'request_fix');
  }
  if (viewer.isTeam) {
    const open = SO_OPEN.includes(s);
    if (s === 'new' || (s === 'needs_info' && !order.startedAt)) out.push('start');
    if (s === 'needs_info' && order.startedAt) out.push('resume');
    if (s === 'new' || s === 'in_progress') out.push('ask_info');
    if (s === 'in_progress') out.push('deliver', 'extend');
    if (s === 'delivered') out.push('complete', 'reopen');
    if (open) out.push('team_cancel', 'assign');
    if (s !== 'cancelled') out.push('set_cost', 'email_partner');
    out.push('note');
    if (['in_progress', 'needs_info', 'delivered', 'completed'].includes(s) && order.startedAt) {
      out.push('add_item', 'add_items', 'update_item', 'remove_item', 'check_items');
      if (order.kind === 'link_package') out.push('place_order');
    }
  }
  out.push('message');
  return [...new Set(out)];
};

const complete = async (order, { by, role, completedBy, note }) => {
  const now = new Date();
  order.status = 'completed';
  order.completedAt = now;
  order.completedBy = completedBy;
  order.reviewBy = undefined;
  if (order.kind === 'link_package') {
    // Links placed through the marketplace are monitored by their own
    // orders; the rest are re-checked here.
    const until = new Date(now);
    until.setUTCMonth(until.getUTCMonth() + LEGAL.permanentGuaranteeMonths);
    order.guaranteeUntil = until;
    order.nextCheckAt = addDays(now, CHECK_EVERY_DAYS);
  }
  addEvent(order, { by, role, type: 'completed', note });
  await order.save();
};
export const completeServiceOrder = complete;

const cancel = async (order, { by, role, reason }) => {
  order.status = 'cancelled';
  order.cancelledAt = new Date();
  order.cancelledBy = role;
  order.cancelReason = reason;
  order.reviewBy = undefined;
  addEvent(order, { by, role, type: 'cancelled', note: reason });
  await order.save();
  await releaseCouponIfVoid(order).catch((err) => console.error('Coupon release failed:', err.message));
};

// The brief as plain lines, for the partner email.
const briefLines = async (order) => {
  const lines = [];
  if (order.country) {
    const taxonomy = await getTaxonomy();
    lines.push(['Country', taxonomy.countries.find((c) => c.code === order.country)?.name || order.country.toUpperCase()]);
  }
  BRIEF_FIELDS[order.kind].forEach((f) => {
    const v = order.brief?.[f.key];
    if (!v || !fieldShown(f, order.brief)) return;
    const text = f.type === 'article' ? plainText(v) : f.type === 'choice' ? f.choices.find(([k]) => k === v)?.[1] : v;
    lines.push([f.label.replace(/\?$/, ''), text]);
  });
  (order.targets || []).forEach((t, i) => lines.push([`Link ${i + 1}`, `${t.url} (anchor: ${t.anchor})`]));
  return lines;
};

// Runs one action. Returns a short message for the person who acted.
export const runServiceAction = async (order, user, viewer, body) => {
  const action = String(body.action || '');
  const now = new Date();
  need(availableActions(order, viewer).includes(action), 'That step isn’t available for this order right now. Refresh the page to see the latest status.', 'action');
  const teamOnly = !['cancel', 'send_info', 'approve', 'request_fix', 'message'].includes(action);
  const role = teamOnly ? 'team' : viewer.isBuyer ? 'buyer' : 'team';
  const who = { by: user.id, role };
  // Whoever acts has seen what was there.
  order.unread[viewer.isBuyer && !teamOnly ? 'buyer' : 'team'] = false;
  const file = (kinds) => ownFile(body.fileId, { serviceOrderId: order._id, userId: user.id, kinds });

  switch (action) {
    // ---- Buyer ----
    case 'send_info': {
      order.brief = readServiceBrief(order.kind, body.brief || {});
      order.markModified('brief');
      if (order.kind === 'link_package') order.targets = readTargets(body.targets, order.option.quantity);
      const asked = order.status === 'needs_info';
      if (asked) {
        order.status = order.startedAt ? 'in_progress' : 'new';
        order.infoRequest = undefined;
        // The clock stopped while we waited for the buyer.
        if (order.startedAt && order.dueAt && new Date(order.dueAt) < addDays(now, 2)) order.dueAt = addDays(now, 2);
        order.lateNotifiedAt = undefined;
      }
      order.unread.team = true;
      addEvent(order, { ...who, type: 'details_sent' });
      await order.save();
      await notifyTeam(order, `The buyer ${asked ? 'answered your question' : 'changed the details'} on ${order.name} ${refOf(order)}.`, { from: user.id });
      return asked ? 'Details sent. Our team carries on.' : 'Details saved.';
    }
    case 'cancel': {
      const reason = str(body.reason, 'reason', 'Reason', { required: false, max: 1000 });
      await cancel(order, { ...who, reason: reason || 'Cancelled by the buyer' });
      await notifyTeam(order, `The buyer cancelled ${order.name} ${refOf(order)}${reason ? `: ${reason}` : '.'}`, { from: user.id });
      return 'Order cancelled.';
    }
    case 'approve': {
      await complete(order, { ...who, completedBy: 'buyer' });
      await notifyTeam(order, `The buyer approved ${order.name} ${refOf(order)}.`, { from: user.id });
      return 'Order completed. Thank you!';
    }
    case 'request_fix': {
      const note = str(body.note, 'note', 'What is wrong', { min: 5, max: 2000 });
      order.fixCount += 1;
      order.status = 'in_progress';
      order.dueAt = addDays(now, LEGAL.linkFixDays);
      order.lateNotifiedAt = undefined;
      order.reviewBy = undefined;
      order.unread.team = true;
      addEvent(order, { ...who, type: 'fix_requested', note });
      await order.save();
      await notifyTeam(order, `The buyer asked for a fix on ${order.name} ${refOf(order)}: ${note}`, { from: user.id, subject: `Fix requested: ${order.name}` });
      return `Thanks. Our team fixes it within ${LEGAL.linkFixDays} days.`;
    }

    // ---- Chat ----
    case 'message': {
      const text = str(body.text, 'text', 'Message', { required: false, max: 5000 });
      const attached = await file(['chat']);
      need(text || attached, 'Write a message or attach a file.', 'text');
      need(order.messages.length < MAX_MESSAGES, 'This chat is full. Please email us instead.', 'text');
      // An admin who ordered it themselves writes as the buyer.
      const fromTeam = !viewer.isBuyer;
      order.messages.push({ at: now, by: user.id, fromTeam, text, file: attached });
      order.unread[fromTeam ? 'buyer' : 'team'] = true;
      order.lastActivityAt = now;
      await order.save();
      const preview = text ? (text.length > 200 ? `${text.slice(0, 200)}…` : text) : 'a file';
      if (fromTeam) await notifyBuyer(order, `${BRAND.supportName} wrote about ${order.name} ${refOf(order)}: ${preview}`, { from: user.id, subject: `New message about ${order.name}` });
      else await notifyTeam(order, `New message on ${order.name} ${refOf(order)}: ${preview}`, { from: user.id });
      return 'Message sent.';
    }

    // ---- Team: moving the order along ----
    case 'start': {
      order.status = 'in_progress';
      order.startedAt = now;
      order.infoRequest = undefined;
      order.dueAt = addDays(now, order.option.days || 14);
      if (!order.assignee?.user && !order.assignee?.partner) order.assignee = { user: user.id, at: now };
      addEvent(order, { ...who, type: 'started' });
      await order.save();
      await notifyBuyer(order, `Our team started on ${order.name} (${order.option.name}). Expected by ${order.dueAt.toDateString()}.`, { from: user.id });
      return 'Order started. The buyer has been told.';
    }
    case 'resume': {
      order.status = 'in_progress';
      order.infoRequest = undefined;
      addEvent(order, { ...who, type: 'resumed' });
      await order.save();
      return 'Back in progress.';
    }
    case 'ask_info': {
      const note = str(body.note, 'note', 'What you need', { min: 5, max: 2000 });
      order.status = 'needs_info';
      order.infoRequest = note;
      addEvent(order, { ...who, type: 'info_requested', note });
      await order.save();
      await notifyBuyer(order, `We need something from you for ${order.name} ${refOf(order)}: ${note}`, { from: user.id, subject: `Details needed: ${order.name}` });
      return 'The buyer has been asked.';
    }
    case 'extend': {
      const days = num(body.days, 'days', 'Extra days', { min: 1, max: 60, integer: true });
      order.dueAt = addDays(order.dueAt && new Date(order.dueAt) > now ? order.dueAt : now, days);
      order.lateNotifiedAt = undefined;
      addEvent(order, { ...who, type: 'extended', note: `${days} more day${days === 1 ? '' : 's'}` });
      await order.save();
      await notifyBuyer(order, `${order.name} ${refOf(order)} needs a little longer: now expected by ${order.dueAt.toDateString()}.`, { from: user.id });
      return 'Deadline moved. The buyer has been told.';
    }
    case 'deliver': {
      const live = await liveCount(order);
      const report = await file(['report']);
      const note = str(body.note, 'note', 'Note to the buyer', { required: false, max: 3000 });
      const total = order.option.quantity;
      need(live > 0 || report || order.report, `Add at least one live ${KIND_INFO[order.kind].unit}, or attach a report, before delivering.`, 'note');
      if (live < total) {
        need(body.short === true, `Only ${live} of ${unitText(order.kind, total)} are live. Add the rest, or confirm you want to deliver now and tell the buyer why.`, 'short');
        need(note && note.length >= 10, 'Tell the buyer what is missing and why (at least 10 characters).', 'note');
      }
      order.status = 'delivered';
      order.deliveredAt = now;
      order.reviewBy = addDays(now, LEGAL.autoApproveDays);
      order.deliveryNote = note;
      if (report) order.report = report;
      addEvent(order, { ...who, type: 'delivered', note: `${live} of ${unitText(order.kind, total)} live` });
      await order.save();
      await notifyBuyer(order, `${order.name} ${refOf(order)} is delivered: ${live} of ${unitText(order.kind, total)} live. Check it within ${LEGAL.autoApproveDays} days, or it is approved automatically.`, { from: user.id, subject: `Delivered: ${order.name}` });
      return 'Delivered. The buyer has been told.';
    }
    case 'reopen': {
      order.status = 'in_progress';
      order.reviewBy = undefined;
      order.dueAt = addDays(now, LEGAL.linkFixDays);
      order.lateNotifiedAt = undefined;
      addEvent(order, { ...who, type: 'reopened' });
      await order.save();
      return 'Back in progress.';
    }
    case 'complete': {
      const note = str(body.note, 'note', 'Note', { required: false, max: 1000 });
      await complete(order, { ...who, completedBy: 'team', note });
      await notifyBuyer(order, `Our team marked ${order.name} ${refOf(order)} as completed.`, { from: user.id });
      return 'Order completed.';
    }
    case 'team_cancel': {
      const reason = str(body.reason, 'reason', 'Reason', { min: 5, max: 1000 });
      const open = await Order.countDocuments({ serviceOrder: order._id, status: { $nin: ['cancelled', 'completed'] } });
      need(!open, `${open} marketplace order${open === 1 ? ' is' : 's are'} still open for this package. Cancel ${open === 1 ? 'it' : 'them'} first, so no publisher works for nothing.`, 'reason');
      await cancel(order, { ...who, reason });
      await notifyBuyer(order, `Our team cancelled ${order.name} ${refOf(order)}: ${reason}.${refundNote(order)}`, { from: user.id });
      return 'Order cancelled.';
    }

    // ---- Team: who does it, and what it costs ----
    case 'assign': {
      const type = oneOf(body.type, 'type', 'Assign to', ['team', 'partner', 'nobody']);
      let text;
      if (type === 'nobody') {
        order.assignee = undefined;
        text = 'Nobody';
      } else if (type === 'team') {
        const person = await User.findOne({ _id: objectId(body.id, 'id', 'Team member'), role: 'admin', isSuspended: { $ne: true } }).select('name email');
        need(person, 'Choose someone on the team.', 'id');
        order.assignee = { user: person._id, at: now };
        text = person.name;
        if (idOf(person) !== user.id) {
          await sendUpdate([person], { message: `${order.name} ${refOf(order)} was assigned to you.`, link: linkOf(order), subject: `Assigned to you: ${order.name}`, from: user.id });
        }
      } else {
        const partner = await Partner.findOne({ _id: objectId(body.id, 'id', 'Partner'), active: true });
        need(partner, 'Choose an active partner.', 'id');
        order.assignee = { partner: partner._id, at: now };
        text = partner.name;
      }
      addEvent(order, { ...who, type: 'assigned', note: text, internal: true });
      await order.save();
      return type === 'nobody' ? 'Nobody is assigned now.' : `Assigned to ${text}.`;
    }
    case 'set_cost': {
      const cost = num(body.cost, 'cost', 'Cost', { required: false, min: 0, max: 1000000 });
      order.partnerCost = cost === undefined ? undefined : cents(cost);
      addEvent(order, { ...who, type: 'cost_set', note: cost === undefined ? 'Removed' : `$${cents(cost)}`, internal: true });
      await order.save();
      return 'Cost saved.';
    }
    case 'note': {
      const text = str(body.text, 'text', 'Note', { max: 2000 });
      need(order.internalNotes.length < 200, 'There are too many notes on this order.', 'text');
      order.internalNotes.push({ at: now, by: user.id, text });
      order.lastActivityAt = now;
      await order.save();
      return 'Note added.';
    }
    case 'email_partner': {
      const partner = order.assignee?.partner ? await Partner.findById(idOf(order.assignee.partner)) : null;
      need(partner, 'Assign a partner first.', 'id');
      need(partner.email, `${partner.name} has no email address. Add one under Partners.`, 'id');
      const note = str(body.note, 'note', 'Note', { required: false, max: 2000 });
      const rows = await briefLines(order);
      await sendEmail({
        email: partner.email,
        subject: `${BRAND.name} ${refOf(order)}: ${order.name}, ${order.option.name}`,
        html: `<div style="font-family:sans-serif;max-width:640px">
          <p>Hi ${escapeHtml(partner.contactName || partner.name)},</p>
          <p>New work from ${escapeHtml(BRAND.name)}: <strong>${escapeHtml(order.name)}, ${escapeHtml(order.option.name)}</strong> (${escapeHtml(unitText(order.kind, order.option.quantity))})${order.dueAt ? `, due <strong>${escapeHtml(new Date(order.dueAt).toDateString())}</strong>` : ''}.</p>
          ${note ? `<p style="white-space:pre-wrap">${escapeHtml(note)}</p>` : ''}
          <table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:6px 10px;border:1px solid #ebe3d9;color:#746a62;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td><td style="padding:6px 10px;border:1px solid #ebe3d9;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`).join('')}</table>
          <p>Please reply with the live URLs when it is done, and mention ${escapeHtml(refOf(order))}.</p>
          <p style="color:#746a62;font-size:13px">${escapeHtml(BRAND.name)} · ${escapeHtml(BRAND.supportEmail)}</p>
        </div>`,
      }).catch(() => { throw new ValidationError('The email could not be sent. Check the email settings and try again.', 'id'); });
      order.partnerEmailedAt = now;
      addEvent(order, { ...who, type: 'partner_emailed', note: partner.name, internal: true });
      await order.save();
      return `Brief sent to ${partner.name}.`;
    }

    // ---- Team: links, publications and listings ----
    case 'add_item': {
      need(order.items.length < MAX_ITEMS, 'This order has too many entries.', 'label');
      const fields = readItem(order, body);
      if (fields.status === 'live') await requireLive(order, fields);
      order.items.push({ ...fields, ...(fields.status === 'live' ? { liveAt: now } : {}) });
      order.lastActivityAt = now;
      await order.save();
      return 'Added.';
    }
    case 'add_items': {
      // One per line: a URL, or "Name, URL".
      const text = str(body.lines, 'lines', 'List', { max: 60000 });
      const status = oneOf(body.status, 'status', 'Status', ['planned', 'submitted', 'live'], { required: false }) || 'submitted';
      need(order.kind !== 'link_package' || status !== 'live', 'Add package links one at a time, so each link is checked.', 'status');
      const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
      need(rows.length <= 300, 'Add at most 300 lines at once.', 'lines');
      need(order.items.length + rows.length <= MAX_ITEMS, 'This order has too many entries.', 'lines');
      const have = new Set(order.items.map((i) => i.url).filter(Boolean));
      let added = 0;
      rows.forEach((line, n) => {
        const m = line.match(/(https?:\/\/\S+|[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?\S*)\s*$/i);
        const label = (m ? line.slice(0, m.index) : line).replace(/[\s,;|\t–-]+$/, '').slice(0, 200) || undefined;
        const link = m ? urlField(m[1], 'lines', `URL on line ${n + 1}`) : undefined;
        need(label || link, `Line ${n + 1} is empty.`, 'lines');
        need(status !== 'live' || link, `Line ${n + 1} has no URL.`, 'lines');
        if (link && have.has(link)) return;
        if (link) have.add(link);
        order.items.push({ label: label || new URL(link).hostname.replace(/^www\./, ''), url: link, status, ...(status === 'live' ? { liveAt: now } : {}) });
        added += 1;
      });
      order.lastActivityAt = now;
      await order.save();
      return `${added} added${added < rows.length ? `, ${rows.length - added} already there` : ''}.`;
    }
    case 'update_item': {
      const item = order.items.id(objectId(body.itemId, 'itemId', 'Entry'));
      need(item, 'That entry is gone.', 'itemId');
      need(!item.order, 'This one follows its marketplace order. Change it there.', 'itemId');
      const fields = readItem(order, body, item);
      const next = { ...item.toObject(), ...fields };
      const changed = next.url !== item.url || next.targetUrl !== item.targetUrl;
      if (next.status === 'live' && (item.status !== 'live' || changed)) await requireLive(order, next);
      Object.entries(fields).forEach(([k, v]) => { item[k] = v; });
      if (item.status === 'live' && !item.liveAt) item.liveAt = now;
      if (next.check) item.check = next.check;
      order.lastActivityAt = now;
      await order.save();
      return 'Saved.';
    }
    case 'remove_item': {
      const item = order.items.id(objectId(body.itemId, 'itemId', 'Entry'));
      need(item, 'That entry is gone.', 'itemId');
      if (item.order) {
        const o = await Order.findById(item.order).select('status');
        need(!o || o.status === 'cancelled', 'Cancel its marketplace order first.', 'itemId');
      }
      item.deleteOne();
      order.lastActivityAt = now;
      await order.save();
      return 'Removed.';
    }
    case 'check_items': {
      // The ones never checked, or checked longest ago, 20 at a time.
      const only = body.itemId ? objectId(body.itemId, 'itemId', 'Entry') : null;
      const todo = order.items
        .filter((i) => !i.order && i.url && (only ? idOf(i) === only : ['live', 'submitted', 'problem'].includes(i.status)))
        .sort((a, b) => new Date(a.check?.at || 0) - new Date(b.check?.at || 0))
        .slice(0, 20);
      need(todo.length, 'There is nothing to check.', 'itemId');
      const results = await Promise.all(todo.map((i) => checkItem(order, i)));
      order.markModified('items');
      await order.save();
      const good = results.filter((r) => ['ok', 'warning'].includes(r.verdict)).length;
      const bad = results.filter((r) => r.verdict === 'problem').length;
      return `${todo.length} checked: ${good} fine${bad ? `, ${bad} with a problem` : ''}${todo.length - good - bad ? `, ${todo.length - good - bad} we couldn’t open` : ''}.`;
    }
    // A website from the marketplace for a package: places a normal order,
    // with our team as the buyer, so the publisher, the link check and the
    // monthly monitoring all work as usual.
    case 'place_order': {
      const listingId = objectId(body.listingId, 'listingId', 'Website');
      const product = oneOf(body.product, 'product', 'Product', PRODUCTS, { required: false }) || order.criteria?.product || 'guest_post';
      const listing = await Listing.findOne({ ...(await matchingQuery({ ...order.toObject().criteria, product })), _id: listingId });
      need(listing, 'This website doesn’t match what the package promises (DR, traffic, topic or link type), or it isn’t on sale.', 'listingId');
      need(idOf(listing.seller) !== user.id, 'This is your own website. Publish it yourself, then add the live link here.', 'listingId');
      const views = await itemViews(order, { team: true });
      const domain = listing.domain.toLowerCase();
      const used = views.filter((v) => v.status !== 'problem').some((v) => {
        if (String(v.label || '').toLowerCase() === domain) return true;
        try { return new URL(v.url).hostname.replace(/^www\./, '') === domain; } catch { return false; }
      });
      need(!used, `${listing.domain} is already in this package.`, 'listingId');
      const brief = readBrief(body, { product, domain });
      const { orders } = await placeOrders(user, [listingId], {
        brief,
        productOf: () => product,
        serviceOrder: order._id,
        clientName: `Package ${refOf(order)}`,
      });
      const placed = orders[0];
      order.items.push({ label: listing.domain, order: placed._id, listing: listing._id, targetUrl: brief.targetUrl, anchorText: brief.anchorText, status: 'planned' });
      addEvent(order, { ...who, type: 'site_ordered', note: `${PRODUCT_LABEL[product]} on ${listing.domain}`, internal: true });
      try {
        await order.save();
      } catch (error) {
        // Never leave a paid-for order nobody can see in the package.
        await Order.deleteOne({ _id: placed._id }).catch(() => {});
        throw error;
      }
      return `Ordered on ${listing.domain}.`;
    }
    default:
      throw new ValidationError('Unknown action', 'action');
  }
};

// Marking something live opens the page first: a missing link or a dead page
// is refused, like a publisher's own delivery.
async function requireLive(order, fields) {
  const result = await lookAt(order, fields);
  if (result.verdict === 'problem') {
    throw new ValidationError(`We checked ${fields.url} and found a problem: ${problemText(result.problems)}.`, 'url');
  }
  fields.check = { ...result, failStreak: 0 };
}

// ---------- scheduled jobs ----------

const each = async (orders, fn) => {
  let done = 0;
  for (const order of orders) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await fn(order);
      done += 1;
    } catch (error) {
      console.error(`[jobs] service order ${order._id}:`, error.message);
    }
  }
  return done;
};

export const autoApproveServices = async () => {
  const due = await ServiceOrder.find({ status: 'delivered', reviewBy: { $lt: new Date() } }).limit(100);
  const n = await each(due, async (order) => {
    await complete(order, { role: 'system', completedBy: 'auto', note: `Approved automatically after ${LEGAL.autoApproveDays} days` });
    await notifyBuyer(order, `${order.name} ${refOf(order)} was approved automatically after ${LEGAL.autoApproveDays} days and is now complete.`);
  });
  return `${n} service order(s) approved automatically`;
};

export const warnLateServices = async () => {
  const due = await ServiceOrder.find({ status: 'in_progress', dueAt: { $lt: new Date() }, lateNotifiedAt: null }).limit(100);
  const n = await each(due, async (order) => {
    order.lateNotifiedAt = new Date();
    addEvent(order, { role: 'system', type: 'late' });
    await order.save();
    await notifyTeam(order, `${order.name} ${refOf(order)} is past its deadline.`, { subject: `Late: ${order.name}` });
    await notifyBuyer(order, `${order.name} ${refOf(order)} is taking longer than planned. Our team is on it; you can ask about it on the order page.`);
  });
  return `${n} late service order(s) flagged`;
};

// Package links our team added by hand (not through the marketplace) are
// opened again every month. A confirmed problem goes to our team.
export const monitorServiceLinks = async () => {
  const now = new Date();
  const due = await ServiceOrder.find({ status: 'completed', kind: 'link_package', nextCheckAt: { $lte: now } }).sort({ nextCheckAt: 1 }).limit(10);
  let checked = 0;
  let lost = 0;
  await each(due, async (order) => {
    if (!order.guaranteeUntil || order.guaranteeUntil < now) {
      order.nextCheckAt = undefined;
      await order.save();
      return;
    }
    const broken = [];
    let again = false;
    for (const item of order.items.filter((i) => !i.order && i.url && i.targetUrl && ['live', 'problem'].includes(i.status))) {
      // eslint-disable-next-line no-await-in-loop
      const result = await checkItem(order, item);
      checked += 1;
      if (['ok', 'warning'].includes(result.verdict)) item.status = 'live';
      else {
        again = again || item.status === 'live';
        const streak = item.check.failStreak;
        // The same patience as the link guarantee: a problem twice in a row,
        // or a page that can't be opened for 5 days.
        if (item.status === 'live' && (result.verdict === 'problem' ? streak >= 2 : streak >= 5)) {
          item.status = 'problem';
          broken.push(`${item.url} (${problemText(result.problems)})`);
        }
      }
    }
    lost += broken.length;
    order.nextCheckAt = addDays(now, again && !broken.length ? 1 : CHECK_EVERY_DAYS);
    order.markModified('items');
    if (broken.length) addEvent(order, { role: 'system', type: 'link_lost', note: broken.join('\n') });
    await order.save();
    if (broken.length) {
      await notifyTeam(order, `A link in ${order.name} ${refOf(order)} needs replacing: ${broken.join('; ')}`, { subject: `Package link lost: ${order.name}` });
      await notifyBuyer(order, `We found a problem with a link in ${order.name} ${refOf(order)}. Our team is replacing it.`);
    }
  });
  return `${checked} package link(s) checked, ${lost} lost`;
};
