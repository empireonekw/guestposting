import mongoose from 'mongoose';
import User, { sellerStatusOf, vacationOf } from '../models/User';
import Listing from '../models/Listing';
import Order from '../models/Order';
import Review, { VISIBLE_REVIEWS } from '../models/Review';
import BadgeRule from '../models/BadgeRule';
import logActivity from '../logger';
import { json, readBody, serverError, queryParams } from '../http';
import { str, num, bool, oneOf, ValidationError } from '../validate';
import { dailyOrderValue } from './overviewController';
import { partyReview } from './reviewController';
import { isLate } from '../orderFlow';
import {
  computeSellerStats, getBadgeRules, badgeProgress, refreshSeller, reapplyBadges,
} from '../reputation';
import { RULE_FIELDS, DEFAULT_BADGES, BADGE_KEYS, MIN_SAMPLE, STATS_WINDOW_DAYS, earnsBadge } from '@/data/badges';
import { OPEN_STATUSES, OPEN_CASE } from '@/data/orderStatus';

// The seller dashboard, vacation mode and the admin's badge rules (Module 7).

const DAY = 24 * 60 * 60 * 1000;
const PERIODS = [7, 30, 90];

const sumOrders = async (match) => {
  const rows = await Order.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$price' }, n: { $sum: 1 } } }]);
  return { total: rows[0]?.total || 0, n: rows[0]?.n || 0 };
};

// GET /api/seller/dashboard?days=30
export const getSellerDashboard = async (request, params, user) => {
  try {
    const q = queryParams(request);
    const days = PERIODS.includes(Number(q.days)) ? Number(q.days) : 30;
    const now = new Date();
    // Whole days, so the chart's last point is today.
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DAY);
    const start = new Date(end.getTime() - days * DAY);
    const prevStart = new Date(start.getTime() - days * DAY);
    const id = new mongoose.Types.ObjectId(user.id);
    const mine = { seller: id, kind: { $ne: 'self' } };
    const placed = (from, to) => ({ ...mine, status: { $ne: 'cancelled' }, createdAt: { $gte: from, $lt: to } });
    const done = (from, to) => ({ ...mine, status: 'completed', completedAt: { $gte: from, $lt: to } });
    const toPublish = { ...mine, status: { $in: ['pending_acceptance', 'writing'] } };

    const [
      me, statusRows, lateCount, caseCount, ordersNow, ordersPrev, doneNow, donePrev,
      seriesNow, seriesPrev, todo, listingRows, reviews, unanswered, stats, rules,
    ] = await Promise.all([
      User.findById(id).select('name role sellerStatus sellerStatusReason vacation sellerStats'),
      Order.aggregate([{ $match: { ...mine, status: { $in: OPEN_STATUSES } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Order.countDocuments({ ...mine, status: 'writing', dueAt: { $lt: now } }),
      Order.countDocuments({ ...mine, 'link.case.status': { $in: OPEN_CASE } }),
      sumOrders(placed(start, end)), sumOrders(placed(prevStart, start)),
      sumOrders(done(start, end)), sumOrders(done(prevStart, start)),
      dailyOrderValue(start, end, mine), dailyOrderValue(prevStart, start, mine),
      Order.find({ $or: [toPublish, { ...mine, 'link.case.status': 'open' }] })
        .select('site price status dueAt acceptBy createdAt contentSource link.case.status link.case.fixBy')
        .sort({ dueAt: 1, createdAt: 1 }).limit(8).lean(),
      Listing.aggregate([{ $match: { seller: id, isDeleted: { $ne: true } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Review.find({ seller: id }).populate('buyer', 'name').populate('order', 'site.domain').sort({ createdAt: -1 }).limit(3).lean(),
      Review.countDocuments({ seller: id, ...VISIBLE_REVIEWS, 'reply.text': { $in: [null, ''] } }),
      computeSellerStats(id, now),
      getBadgeRules(),
    ]);

    const open = Object.fromEntries(statusRows.map((r) => [r._id, r.n]));
    const sites = Object.fromEntries(listingRows.map((r) => [r._id, r.n]));
    return json({
      days,
      sellerStatus: sellerStatusOf(me),
      sellerStatusReason: me.sellerStatusReason || '',
      vacation: { active: !!vacationOf(me), until: me.vacation?.until || null, message: me.vacation?.message || '' },
      counts: {
        toPublish: (open.writing || 0) + (open.pending_acceptance || 0),
        late: lateCount,
        waitingForBrief: open.awaiting_brief || 0,
        withBuyer: (open.published || 0) + (open.content_review || 0),
        disputed: open.disputed || 0,
        linkCases: caseCount,
        open: Object.values(open).reduce((a, b) => a + b, 0),
      },
      period: {
        orders: { current: ordersNow.n, previous: ordersPrev.n },
        orderValue: { current: ordersNow.total, previous: ordersPrev.total },
        completed: { current: doneNow.n, previous: donePrev.n },
        completedValue: { current: doneNow.total, previous: donePrev.total },
      },
      series: seriesNow.map((p, i) => ({ ...p, previous: seriesPrev[i]?.value || 0 })),
      todo: todo.map((o) => ({ ...o, late: isLate(o, now) })),
      sites: {
        live: sites.approved || 0, pending: sites.pending || 0, changes: sites.changes_requested || 0, rejected: sites.rejected || 0,
      },
      stats,
      minSample: MIN_SAMPLE,
      windowDays: STATS_WINDOW_DAYS,
      badges: badgeProgress(stats, rules),
      reviews: reviews.map(partyReview),
      unanswered,
    });
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/seller/vacation { on, until?: 'YYYY-MM-DD', message? }
// While away, the seller's sites stay visible with the return date but can't
// be ordered. Orders already placed keep their deadlines.
export const setVacation = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const on = bool(body.on, 'on', 'Vacation mode', { required: true });
    const now = new Date();
    let vacation = { on: false };
    if (on) {
      const message = str(body.message, 'message', 'Message', { required: false, max: 200 });
      let until;
      const raw = str(body.until, 'until', 'Return date', { required: false, max: 10 });
      if (raw) {
        until = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00Z`) : null;
        if (!until || Number.isNaN(until.getTime()) || until.toISOString().slice(0, 10) !== raw) {
          throw new ValidationError('Choose a valid return date', 'until');
        }
        if (until <= now) throw new ValidationError('The return date must be in the future', 'until');
        if (until - now > 366 * DAY) throw new ValidationError('The return date can be at most a year away', 'until');
      }
      const before = await User.findById(user.id).select('vacation');
      vacation = { on: true, until, message, startedAt: vacationOf(before) ? before.vacation.startedAt || now : now };
    }
    await User.updateOne({ _id: user.id }, { $set: { vacation } });
    await logActivity(user.id, on ? 'VACATION_ON' : 'VACATION_OFF', user.id, on ? `Away${vacation.until ? ` until ${vacation.until.toISOString().slice(0, 10)}` : ''}` : 'Back from vacation');
    const open = await Order.countDocuments({ seller: user.id, kind: { $ne: 'self' }, status: { $in: ['pending_acceptance', 'awaiting_brief', 'writing'] } });
    return json({
      active: on,
      until: vacation.until || null,
      message: vacation.message || '',
      openOrders: open,
    });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- admin: badge rules ----------

// GET /api/admin/badges: the rules, and how many sellers have each badge.
export const getAdminBadges = async () => {
  try {
    const [rules, rows, sellers] = await Promise.all([
      getBadgeRules(),
      User.aggregate([{ $match: { 'sellerStats.badges.0': { $exists: true } } }, { $unwind: '$sellerStats.badges' }, { $group: { _id: '$sellerStats.badges', n: { $sum: 1 } } }]),
      User.countDocuments({ 'sellerStats.updatedAt': { $exists: true } }),
    ]);
    const holders = Object.fromEntries(rows.map((r) => [r._id, r.n]));
    return json({
      badges: rules.map((b) => ({ ...b, holders: holders[b.key] || 0, defaults: DEFAULT_BADGES.find((d) => d.key === b.key) })),
      fields: RULE_FIELDS,
      sellers,
      minSample: MIN_SAMPLE,
      windowDays: STATS_WINDOW_DAYS,
    });
  } catch (error) {
    return serverError(error);
  }
};

const readRules = (input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ValidationError('Rules are required', 'rules');
  const rules = {};
  RULE_FIELDS.forEach((f) => {
    const value = num(input[f.key], f.key, f.label, { required: false, min: 0, max: f.max, integer: f.integer });
    if (value !== undefined) rules[f.key] = value;
  });
  if (!Object.keys(rules).length) throw new ValidationError('Set at least one rule, or turn the badge off', 'rules');
  return rules;
};

// POST /api/admin/badges/:key/preview { rules }: who would have it.
export const previewBadge = async (request, params) => {
  try {
    oneOf(params.key, 'key', 'Badge', BADGE_KEYS);
    const rules = readRules((await readBody(request)).rules);
    const users = await User.find({ 'sellerStats.updatedAt': { $exists: true } }).select('name sellerStats').lean();
    const winners = users.filter((u) => earnsBadge(rules, u.sellerStats));
    return json({ count: winners.length, of: users.length, names: winners.slice(0, 8).map((u) => u.name) });
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/admin/badges/:key { name, description, enabled, rules }
export const updateBadge = async (request, params, user) => {
  try {
    const key = oneOf(params.key, 'key', 'Badge', BADGE_KEYS);
    const body = await readBody(request);
    const name = str(body.name, 'name', 'Name', { min: 2, max: 40 });
    const description = str(body.description, 'description', 'Description', { required: false, max: 160 }) || '';
    const enabled = bool(body.enabled, 'enabled', 'On', { required: true });
    const rules = readRules(body.rules);
    await BadgeRule.updateOne({ key }, { $set: { name, description, enabled, rules, updatedBy: user.id } }, { upsert: true, runValidators: true });
    const result = await reapplyBadges();
    await logActivity(user.id, 'BADGE_UPDATED', key, `${name}: ${enabled ? 'on' : 'off'}, ${Object.entries(rules).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    return json({ ok: true, ...result });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/badges/refresh: work out every seller's numbers again now.
export const refreshBadges = async (request, params, user) => {
  try {
    const ids = await Listing.find({ isDeleted: { $ne: true } }).distinct('seller');
    let n = 0;
    for (const id of ids) {
      // eslint-disable-next-line no-await-in-loop
      if (await refreshSeller(id)) n += 1;
    }
    await logActivity(user.id, 'BADGES_REFRESHED', null, `${n} sellers`);
    return json({ message: `${n} seller${n === 1 ? '' : 's'} updated.` });
  } catch (error) {
    return serverError(error);
  }
};
