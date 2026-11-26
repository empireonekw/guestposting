import mongoose from 'mongoose';
import User, { vacationOf } from './models/User';
import Order from './models/Order';
import Review, { VISIBLE_REVIEWS } from './models/Review';
import Listing from './models/Listing';
import Message from './models/Message';
import Conversation from './models/Conversation';
import ChatMessage from './models/ChatMessage';
import Notification from './models/Notification';
import BadgeRule from './models/BadgeRule';
import {
  DEFAULT_BADGES, BADGE_KEYS, RULE_FIELDS, MIN_SAMPLE, STATS_WINDOW_DAYS, earnsBadge, checkRule,
} from '@/data/badges';

// Seller reputation (Module 7): ratings, delivery record, reply time, links
// kept live, and the badges they earn. Everything is worked out from what
// really happened; sellers can't type any of it.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const UNANSWERED_AFTER = DAY; // a message still unanswered after this counts as a slow reply
const round1 = (n) => Math.round(n * 10) / 10;
const pct = (part, whole) => (whole >= MIN_SAMPLE ? round1((part / whole) * 100) : null);
const marketplace = { kind: { $ne: 'self' } };

// ---------- delivery record ----------

const eventAt = (order, type) => order.events?.find((e) => e.type === type)?.at || null;
const hadEvent = (order, type, before) => (order.events || []).some((e) => e.type === type && (!before || new Date(e.at) <= new Date(before)));

const firstDelivery = (order) => order.firstDeliveredAt || eventAt(order, 'published') || order.deliveredAt || null;

// true / false, or null when there is no deadline to judge by.
export const wasOnTime = (order) => {
  if (typeof order.onTime === 'boolean') return order.onTime;
  const at = firstDelivery(order);
  if (!at) return null;
  // Orders delivered before Module 7: the "deadline passed" note in the
  // history says it was late. The deadline itself may have moved since.
  if (hadEvent(order, 'late', at)) return false;
  const moved = ['fix_requested', 'revision_requested', 'extended'].some((t) => hadEvent(order, t));
  if (moved) return true;
  return order.dueAt ? new Date(at) <= new Date(order.dueAt) : null;
};

// Orders that ended because the seller didn't deliver.
const sellerFailed = (o) => o.status === 'cancelled' && (
  o.cancelledBy === 'seller'
  || (o.cancelledBy === 'system') // the seller never answered
  || (o.cancelledBy === 'buyer' && hadEvent(o, 'late'))
);

// ---------- reply time ----------

// Hours from a buyer's message to the seller's next one, per wait. Our own
// team's messages are ignored. `items`: { at, mine }, oldest first.
const waits = (items, now) => {
  const out = [];
  let since = null;
  items.forEach((m) => {
    if (m.mine) {
      if (since !== null) out.push((m.at - since) / HOUR);
      since = null;
    } else if (since === null) since = m.at;
  });
  if (since !== null && now - since > UNANSWERED_AFTER) out.push((now - since) / HOUR);
  return out;
};

const median = (list) => {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

const replyWaits = async (sellerId, orderIds, from, now) => {
  const listingIds = await Listing.find({ seller: sellerId }).distinct('_id');
  const chats = await Conversation.find({ kind: 'direct', listing: { $in: listingIds }, participants: sellerId }).distinct('_id');
  const [orderMsgs, chatMsgs] = await Promise.all([
    Message.find({ order: { $in: orderIds }, fromTeam: { $ne: true }, createdAt: { $gte: from } })
      .select('order sender createdAt').sort({ createdAt: 1 }).limit(5000).lean(),
    ChatMessage.find({ conversation: { $in: chats }, fromTeam: { $ne: true }, createdAt: { $gte: from } })
      .select('conversation sender createdAt').sort({ createdAt: 1 }).limit(5000).lean(),
  ]);
  const threads = new Map();
  const add = (key, m) => {
    if (!threads.has(key)) threads.set(key, []);
    threads.get(key).push({ at: new Date(m.createdAt).getTime(), mine: String(m.sender) === String(sellerId) });
  };
  orderMsgs.forEach((m) => add(`o${m.order}`, m));
  chatMsgs.forEach((m) => add(`c${m.conversation}`, m));
  return [...threads.values()].flatMap((items) => waits(items, now));
};

// ---------- everything together ----------

export const computeSellerStats = async (sellerId, now = new Date()) => {
  const id = new mongoose.Types.ObjectId(String(sellerId));
  const from = new Date(now.getTime() - STATS_WINDOW_DAYS * DAY);
  const [orders, ratingRows] = await Promise.all([
    Order.find({ seller: id, ...marketplace })
      .select('buyer status createdAt briefAt dueAt deliveredAt firstDeliveredAt onTime cancelledBy cancelledAt completedAt events.type events.at link.guaranteeUntil link.status link.case.status')
      .lean(),
    Review.aggregate([
      { $match: { seller: id, ...VISIBLE_REVIEWS } },
      { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
    ]),
  ]);

  const completed = orders.filter((o) => o.status === 'completed');
  const buyers = new Set(completed.map((o) => String(o.buyer))).size;

  // Delivery: first deliveries in the window, plus orders that are late right
  // now or were given up on because they were late.
  const delivered = orders.filter((o) => firstDelivery(o) && new Date(firstDelivery(o)) >= from);
  let onTime = 0;
  let judged = 0;
  delivered.forEach((o) => {
    const r = wasOnTime(o);
    if (r === null) return;
    judged += 1;
    if (r) onTime += 1;
  });
  const neverDelivered = orders.filter((o) => !firstDelivery(o) && (
    (o.status === 'writing' && o.dueAt && new Date(o.dueAt) < now)
    || (o.status === 'cancelled' && o.cancelledBy === 'buyer' && hadEvent(o, 'late') && new Date(o.cancelledAt) >= from)
  )).length;
  judged += neverDelivered;
  const days = delivered
    .filter((o) => o.briefAt)
    .map((o) => Math.max(0, (new Date(firstDelivery(o)) - new Date(o.briefAt)) / DAY));

  // Declined, unanswered or never-delivered orders, out of all that finished.
  const failed = orders.filter((o) => sellerFailed(o) && new Date(o.cancelledAt || 0) >= from).length;
  const finished = completed.filter((o) => new Date(o.completedAt || o.createdAt) >= from).length + failed;

  // Links: sold links under guarantee that weren't lost for good.
  const tracked = completed.filter((o) => o.link?.guaranteeUntil);
  const gone = tracked.filter((o) => ['open', 'awaiting_decision', 'replaced', 'refunded'].includes(o.link?.case?.status)).length;

  const replies = await replyWaits(id, orders.map((o) => o._id), from, now.getTime());

  const reviews = ratingRows[0]?.n || 0;
  return {
    rating: reviews ? round1(ratingRows[0].avg) : null,
    reviews,
    completed: completed.length,
    buyers,
    deliveries: judged,
    onTimePct: pct(onTime, judged),
    deliveryDays: days.length >= MIN_SAMPLE ? round1(days.reduce((a, b) => a + b, 0) / days.length) : null,
    cancelPct: pct(failed, finished),
    responses: replies.length,
    responseHours: replies.length >= MIN_SAMPLE ? round1(median(replies)) : null,
    linksTracked: tracked.length,
    linksLivePct: pct(tracked.length - gone, tracked.length),
    updatedAt: now,
  };
};

// ---------- badge rules ----------

const RULES_CACHE_MS = 60 * 1000;
const cache = globalThis.__badgeRules || (globalThis.__badgeRules = { data: null, at: 0 });
export const clearBadgeCache = () => { cache.data = null; cache.at = 0; };

// The four badges with the admin's settings, in a fixed order.
export const getBadgeRules = async () => {
  if (cache.data && Date.now() - cache.at < RULES_CACHE_MS) return cache.data;
  const saved = new Map((await BadgeRule.find().lean()).map((r) => [r.key, r]));
  cache.data = DEFAULT_BADGES.map((d) => {
    const s = saved.get(d.key);
    return {
      key: d.key,
      name: s?.name || d.name,
      description: s?.description ?? d.description,
      enabled: s ? s.enabled !== false : true,
      rules: s?.rules || d.rules,
    };
  });
  cache.at = Date.now();
  return cache.data;
};

const badgesFor = (stats, rules) => rules.filter((b) => b.enabled && earnsBadge(b.rules, stats)).map((b) => b.key);

// How close a seller is to each badge, for their dashboard.
export const badgeProgress = (stats, rules) => rules.filter((b) => b.enabled).map((b) => ({
  key: b.key,
  name: b.name,
  description: b.description,
  earned: earnsBadge(b.rules, stats),
  rules: RULE_FIELDS.filter((f) => Number.isFinite(b.rules?.[f.key])).map((f) => ({
    key: f.key, label: f.label, unit: f.unit, dir: f.dir, wanted: b.rules[f.key], ...checkRule(f, b.rules[f.key], stats),
  })),
}));

// ---------- keeping it up to date ----------

const saveBadges = async (user, badges, rules) => {
  const before = user.sellerStats?.badges || [];
  const fresh = badges.filter((k) => !before.includes(k));
  if (fresh.length) {
    const names = fresh.map((k) => rules.find((r) => r.key === k)?.name || k);
    await Notification.create({
      recipient: user._id,
      type: 'badge',
      message: `You earned the ${names.join(' and ')} badge${names.length > 1 ? 's' : ''}. Buyers now see ${names.length > 1 ? 'them' : 'it'} on your sites.`,
      link: '/dashboard',
    });
  }
};

// Works out one seller's numbers and badges and saves them.
export const refreshSeller = async (sellerId) => {
  const user = await User.findById(sellerId).select('role sellerStats');
  if (!user || !['seller', 'admin'].includes(user.role)) return null;
  const [stats, rules] = await Promise.all([computeSellerStats(user._id), getBadgeRules()]);
  const badges = badgesFor(stats, rules);
  await User.updateOne({ _id: user._id }, { $set: { sellerStats: { ...stats, badges } } });
  await saveBadges(user, badges, rules);
  return { ...stats, badges };
};

// After something happened (an order completed, a review, ...): shortly
// afterwards, once, without holding up the request.
const pending = globalThis.__sellerRefresh || (globalThis.__sellerRefresh = new Map());
export const refreshSellerSoon = (sellerId) => {
  const id = String(sellerId?._id || sellerId || '');
  if (!id || pending.has(id)) return;
  const timer = setTimeout(() => {
    pending.delete(id);
    refreshSeller(id).catch((error) => console.error('[reputation]', error.message));
  }, 1500);
  timer.unref?.();
  pending.set(id, timer);
};

// The scheduled job: everyone who has sites.
export const refreshAllSellers = async () => {
  const ids = await Listing.find({ isDeleted: { $ne: true } }).distinct('seller');
  let done = 0;
  for (const id of ids) {
    try {
      // eslint-disable-next-line no-await-in-loop
      if (await refreshSeller(id)) done += 1;
    } catch (error) {
      console.error(`[reputation] seller ${id}:`, error.message);
    }
  }
  return `${done} seller(s) updated`;
};

// After an admin changes the badge rules: hand out badges again from the
// numbers already worked out.
export const reapplyBadges = async () => {
  clearBadgeCache();
  const rules = await getBadgeRules();
  const users = await User.find({ 'sellerStats.updatedAt': { $exists: true } }).select('sellerStats');
  let changed = 0;
  for (const user of users) {
    const stats = user.sellerStats.toObject ? user.sellerStats.toObject() : user.sellerStats;
    const badges = badgesFor(stats, rules);
    if (badges.join() !== (stats.badges || []).join()) {
      // eslint-disable-next-line no-await-in-loop
      await User.updateOne({ _id: user._id }, { $set: { 'sellerStats.badges': badges } });
      // eslint-disable-next-line no-await-in-loop
      await saveBadges(user, badges, rules);
      changed += 1;
    }
  }
  return { sellers: users.length, changed };
};

// ---------- what buyers see ----------

// Fields to populate for publicSeller().
export const SELLER_FIELDS = 'name role sellerStats vacation';

// A seller as buyers see them in lists and on site pages: never the email.
export const publicSeller = (user, rules) => {
  if (!user) return null;
  const s = user.sellerStats || {};
  return {
    _id: user._id,
    name: user.name,
    rating: s.rating ?? null,
    reviews: s.reviews || 0,
    badges: (s.badges || [])
      .filter((k) => BADGE_KEYS.includes(k))
      .map((k) => rules.find((r) => r.key === k))
      .filter((r) => r?.enabled)
      .map(({ key, name, description }) => ({ key, name, description })),
    vacation: vacationOf(user),
  };
};
