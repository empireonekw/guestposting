import mongoose from 'mongoose';
import Review, { VISIBLE_REVIEWS } from '../models/Review';
import Order from '../models/Order';
import User from '../models/User';
import Notification from '../models/Notification';
import logActivity from '../logger';
import { json, readBody, serverError, queryParams, getPaging, pageInfo, escapeRegex } from '../http';
import { str, num, objectId, oneOf, ValidationError } from '../validate';
import { rateLimit, MINUTE } from '../rateLimit';
import { refreshSellerSoon } from '../reputation';

// Reviews (Modules 4 and 7): buyers rate completed orders, sellers answer in
// public, both can report, and our team can hide what breaks the rules.

const DAY = 24 * 60 * 60 * 1000;
const tell = (recipient, sender, message, link) => Notification.create({ recipient, sender, type: 'review', message: message.slice(0, 500), link })
  .catch((err) => console.error('Review notification failed:', err.message));
const stars = (n) => `${n} star${n === 1 ? '' : 's'}`;

// What anyone may see of a review.
export const publicReview = (r) => ({
  _id: r._id,
  rating: r.rating,
  comment: r.comment,
  createdAt: r.createdAt,
  buyer: { name: r.buyer?.name || 'Buyer' },
  site: r.order?.site?.domain,
  reply: r.reply?.text ? { text: r.reply.text, at: r.reply.at, editedAt: r.reply.editedAt } : null,
});

// What the buyer and the seller of a review see: also whether it is hidden
// (and why) and whether a report is open.
export const partyReview = (r) => ({
  ...publicReview(r),
  order: r.order?._id || r.order,
  hidden: r.hidden?.on ? { reason: r.hidden.reason, at: r.hidden.at } : null,
  report: r.report?.status === 'open' ? { role: r.report.role, at: r.report.at } : null,
});

export const createReview = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const orderId = objectId(body.orderId, 'orderId', 'Order');
    const rating = num(body.rating, 'rating', 'Rating', { min: 1, max: 5, integer: true });
    const comment = str(body.comment, 'comment', 'Review', { min: 2, max: 2000 });

    const order = await Order.findById(orderId);
    if (!order) return json({ message: 'Order not found' }, 404);

    if (order.kind === 'self') return json({ message: 'Posts on your own site can’t be reviewed' }, 400);
    if (order.status !== 'completed') {
      return json({ message: 'You can only review completed orders' }, 400);
    }
    if (order.buyer.toString() !== user.id) {
      return json({ message: 'Only the buyer can leave a review' }, 403);
    }
    if (await Review.exists({ order: orderId })) {
      return json({ message: 'You have already reviewed this order' }, 400);
    }

    const review = await Review.create({
      order: orderId,
      buyer: user.id,
      seller: order.seller,
      rating,
      comment,
    });
    refreshSellerSoon(order.seller);
    await tell(order.seller, user.id, `${user.name} left a ${rating}-star review for ${order.site?.domain || 'your site'}. You can reply to it.`, '/reviews');

    return json(review, 201);
  } catch (error) {
    return serverError(error);
  }
};

// Visible reviews of a seller, newest first, with how many of each rating.
export const sellerReviewPage = async (sellerId, { page = 1, limit = 10 } = {}) => {
  const seller = new mongoose.Types.ObjectId(String(sellerId));
  const query = { seller, ...VISIBLE_REVIEWS };
  const [rows, counts] = await Promise.all([
    Review.find(query).populate('buyer', 'name').populate('order', 'site.domain')
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Review.aggregate([{ $match: query }, { $group: { _id: '$rating', n: { $sum: 1 } } }]),
  ]);
  const byRating = [5, 4, 3, 2, 1].map((rating) => ({ rating, count: counts.find((c) => c._id === rating)?.n || 0 }));
  const total = byRating.reduce((sum, r) => sum + r.count, 0);
  return { reviews: rows.map(publicReview), byRating, ...pageInfo(total, { page, limit }) };
};

// GET /api/reviews/seller/:id?page=
export const getSellerReviews = async (request, params) => {
  try {
    const sellerId = objectId(params.id, 'id', 'Seller');
    const paging = getPaging(request, { defaultLimit: 10, maxLimit: 50 });
    return json(await sellerReviewPage(sellerId, paging));
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/reviews/mine?filter=all|unanswered&page=: reviews of my own sites.
export const getMyReviews = async (request, params, user) => {
  try {
    const q = queryParams(request);
    const filter = oneOf(q.filter, 'filter', 'Filter', ['all', 'unanswered'], { required: false }) || 'all';
    const paging = getPaging(request, { defaultLimit: 10, maxLimit: 50 });
    const base = { seller: user.id };
    const unanswered = { ...base, ...VISIBLE_REVIEWS, 'reply.text': { $in: [null, ''] } };
    const query = filter === 'unanswered' ? unanswered : base;
    const [rows, total, unansweredCount] = await Promise.all([
      Review.find(query).populate('buyer', 'name').populate('order', 'site.domain')
        .sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Review.countDocuments(query),
      Review.countDocuments(unanswered),
    ]);
    return json({ reviews: rows.map(partyReview), unanswered: unansweredCount, ...pageInfo(total, paging) });
  } catch (error) {
    return serverError(error);
  }
};

const loadReview = (id) => Review.findById(objectId(id, 'id', 'Review')).populate('buyer', 'name').populate('order', 'site.domain');
const isSeller = (review, user) => String(review.seller) === user.id;
const isBuyer = (review, user) => String(review.buyer?._id || review.buyer) === user.id;

// PUT /api/reviews/:id/reply { text }: the seller's public answer (or edit).
export const saveReply = async (request, params, user) => {
  try {
    const limited = rateLimit('review-reply', user.id, { limit: 30, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const text = str((await readBody(request)).text, 'text', 'Your reply', { min: 2, max: 1000 });
    const review = await loadReview(params.id);
    if (!review || !isSeller(review, user)) return json({ message: 'Review not found' }, 404);
    if (review.hidden?.on) return json({ message: 'This review was hidden by our team, so it can’t be answered.' }, 400);
    const first = !review.reply?.text;
    review.set('reply.text', text);
    if (first) review.set('reply.at', new Date());
    else review.set('reply.editedAt', new Date());
    await review.save();
    if (first) {
      await tell(review.buyer._id, user.id, `${user.name} replied to your review of ${review.order?.site?.domain || 'their site'}.`, `/orders/${review.order?._id || review.order}`);
    }
    return json(partyReview(review));
  } catch (error) {
    return serverError(error);
  }
};

// DELETE /api/reviews/:id/reply
export const deleteReply = async (request, params, user) => {
  try {
    const review = await loadReview(params.id);
    if (!review || !isSeller(review, user)) return json({ message: 'Review not found' }, 404);
    review.set('reply', undefined);
    await review.save();
    return json(partyReview(review));
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/reviews/:id/report { reason }: the seller reports the review, or
// the buyer reports the seller's reply. Our team looks at it.
export const reportReview = async (request, params, user) => {
  try {
    const limited = rateLimit('review-report', user.id, { limit: 10, windowMs: 60 * MINUTE });
    if (limited) return limited;
    const reason = str((await readBody(request)).reason, 'reason', 'What is wrong', { min: 10, max: 500 });
    const review = await loadReview(params.id);
    if (!review || !(isSeller(review, user) || isBuyer(review, user))) return json({ message: 'Review not found' }, 404);
    if (review.hidden?.on) return json({ message: 'Our team already hid this review.' }, 400);
    if (review.report?.status === 'open') return json({ message: 'Our team is already looking at this.' }, 400);
    const role = isSeller(review, user) ? 'seller' : 'buyer';
    if (role === 'buyer' && !review.reply?.text) return json({ message: 'There is no reply to report.' }, 400);
    review.set('report', { status: 'open', by: user.id, role, reason, at: new Date() });
    await review.save();
    const admins = await User.find({ role: 'admin', isSuspended: { $ne: true } }).distinct('_id');
    if (admins.length) {
      await Notification.insertMany(admins.map((id) => ({
        recipient: id, sender: user.id, type: 'review', message: `Review reported by the ${role}: ${reason}`.slice(0, 500), link: '/admin/reviews',
      })));
    }
    return json(partyReview(review));
  } catch (error) {
    return serverError(error);
  }
};

// ---------- admin ----------

const VIEWS = ['reported', 'all', 'low', 'hidden'];
const viewQuery = (view) => {
  if (view === 'reported') return { 'report.status': 'open' };
  if (view === 'hidden') return { 'hidden.on': true };
  if (view === 'low') return { rating: { $lte: 2 }, ...VISIBLE_REVIEWS };
  return {};
};

// Signs that a review may not be genuine. Only hints for a person to look at.
const signalsFor = (r, pair, sellerTotal) => {
  const out = [];
  const age = (new Date(r.createdAt) - new Date(r.buyer?.createdAt || r.createdAt)) / DAY;
  if (r.buyer?.createdAt && age < 7) out.push(`The buyer’s account was ${Math.max(0, Math.floor(age))} day${Math.floor(age) === 1 ? '' : 's'} old`);
  if (pair >= 3 && pair / (sellerTotal || 1) >= 0.5) out.push(`${pair} of this seller’s ${sellerTotal} reviews are from this buyer`);
  if (r.order?.completedAt && r.order?.createdAt) {
    const minutes = (new Date(r.order.completedAt) - new Date(r.order.createdAt)) / 60000;
    if (minutes < 60) out.push(`The order was finished ${Math.max(1, Math.round(minutes))} minute${Math.round(minutes) === 1 ? '' : 's'} after it was placed`);
  }
  return out;
};

// GET /api/admin/reviews?view=reported|all|low|hidden&search=&page=
export const getAdminReviews = async (request) => {
  try {
    const q = queryParams(request);
    const paging = getPaging(request, { defaultLimit: 25, maxLimit: 100 });
    const view = oneOf(q.view, 'view', 'View', VIEWS, { required: false }) || 'reported';
    const search = str(q.search, 'search', 'Search', { required: false, max: 100 });
    const base = {};
    if (search) {
      const re = { $regex: escapeRegex(search), $options: 'i' };
      const [people, orders] = await Promise.all([
        User.find({ $or: [{ name: re }, { email: re }] }).limit(200).distinct('_id'),
        Order.find({ 'site.domain': re }).limit(500).distinct('_id'),
      ]);
      base.$or = [{ comment: re }, { 'reply.text': re }, { buyer: { $in: people } }, { seller: { $in: people } }, { order: { $in: orders } }];
    }
    const query = { ...base, ...viewQuery(view) };
    const [rows, total, ...counts] = await Promise.all([
      Review.find(query)
        .populate('buyer', 'name email createdAt')
        .populate('seller', 'name email')
        .populate('order', 'site.domain createdAt completedAt')
        .sort(view === 'reported' ? { 'report.at': 1 } : { createdAt: -1 })
        .skip(paging.skip)
        .limit(paging.limit)
        .lean(),
      Review.countDocuments(query),
      ...VIEWS.map((v) => Review.countDocuments({ ...base, ...viewQuery(v) })),
    ]);
    // How many of each seller's reviews come from the same buyer.
    const sellers = [...new Set(rows.map((r) => String(r.seller?._id)))].map((id) => new mongoose.Types.ObjectId(id));
    const pairs = await Review.aggregate([
      { $match: { seller: { $in: sellers } } },
      { $group: { _id: { seller: '$seller', buyer: '$buyer' }, n: { $sum: 1 } } },
    ]);
    const pairOf = new Map(pairs.map((p) => [`${p._id.seller}:${p._id.buyer}`, p.n]));
    const totalOf = new Map();
    pairs.forEach((p) => totalOf.set(String(p._id.seller), (totalOf.get(String(p._id.seller)) || 0) + p.n));
    return json({
      reviews: rows.map((r) => ({
        ...publicReview(r),
        order: r.order?._id,
        buyer: { _id: r.buyer?._id, name: r.buyer?.name || 'Deleted user', email: r.buyer?.email },
        seller: { _id: r.seller?._id, name: r.seller?.name || 'Deleted user', email: r.seller?.email },
        hidden: r.hidden?.on ? { reason: r.hidden.reason, at: r.hidden.at } : null,
        report: r.report?.status === 'open' ? { role: r.report.role, reason: r.report.reason, at: r.report.at } : null,
        signals: signalsFor(r, pairOf.get(`${r.seller?._id}:${r.buyer?._id}`) || 0, totalOf.get(String(r.seller?._id)) || 0),
      })),
      counts: Object.fromEntries(VIEWS.map((v, i) => [v, counts[i]])),
      ...pageInfo(total, paging),
    });
  } catch (error) {
    return serverError(error);
  }
};

// PATCH /api/admin/reviews/:id { action, reason? }
//   hide          take the review (and its reply) off the site; reason needed
//   show          put it back
//   remove_reply  delete the seller's reply; reason needed
//   dismiss       close the report, nothing else changes
export const moderateReview = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const action = oneOf(body.action, 'action', 'Action', ['hide', 'show', 'remove_reply', 'dismiss']);
    const reason = str(body.reason, 'reason', 'Reason', { required: ['hide', 'remove_reply'].includes(action), min: 5, max: 500 });
    const review = await loadReview(params.id);
    if (!review) return json({ message: 'Review not found' }, 404);
    const domain = review.order?.site?.domain || 'your order';
    const orderLink = `/orders/${review.order?._id || review.order}`;
    const buyerId = review.buyer?._id;
    const open = review.report?.status === 'open' ? review.report : null;

    if (action === 'hide') {
      if (review.hidden?.on) throw new ValidationError('This review is already hidden', 'action');
      review.set('hidden', { on: true, reason, by: user.id, at: new Date() });
    } else if (action === 'show') {
      if (!review.hidden?.on) throw new ValidationError('This review isn’t hidden', 'action');
      review.set('hidden', { on: false });
    } else if (action === 'remove_reply') {
      if (!review.reply?.text) throw new ValidationError('There is no reply to remove', 'action');
      review.set('reply', undefined);
    } else if (!open) {
      throw new ValidationError('There is no open report', 'action');
    }
    if (open && action !== 'show') {
      review.set('report.status', 'closed');
      review.set('report.closedAt', new Date());
    }
    await review.save();
    if (action === 'hide' || action === 'show') refreshSellerSoon(review.seller);

    const note = reason ? `: ${reason}` : '';
    await logActivity(user.id, `REVIEW_${action.toUpperCase()}`, review._id, `${action} ${stars(review.rating)} review for ${domain}${note}`);
    if (action === 'hide') {
      if (buyerId) await tell(buyerId, user.id, `Our team hid your review of ${domain}${note}`, orderLink);
      await tell(review.seller, user.id, `Our team hid a review of ${domain}${note}`, '/reviews');
    }
    if (action === 'show' && buyerId) await tell(buyerId, user.id, `Your review of ${domain} is visible again.`, orderLink);
    if (action === 'remove_reply') await tell(review.seller, user.id, `Our team removed your reply to a review of ${domain}${note}`, '/reviews');
    if (action === 'dismiss' && open) {
      await tell(open.by, user.id, `We looked at the review you reported for ${domain} and it stays as it is.`, open.role === 'seller' ? '/reviews' : orderLink);
    }
    return json({ ok: true });
  } catch (error) {
    return serverError(error);
  }
};
