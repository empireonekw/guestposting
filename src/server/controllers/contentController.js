import Order from '../models/Order';
import Listing from '../models/Listing';
import { json, readBody, serverError, queryParams, getPaging, pageInfo } from '../http';
import { str, objectId, oneOf } from '../validate';
import { attachContentCheck, publicCheck } from '../contentCheck';
import { cancelOrder, notify, addEvent, site } from '../orderFlow';
import logActivity from '../logger';
import { REVIEW_STATUSES } from '@/data/contentRules';

// Admin → Content (Module 10): articles the automatic check flagged. Our
// team reads them and decides: looks fine, ask the buyer to fix it, or
// cancel the order. Nothing is rejected without a person deciding.

const FINAL = ['completed', 'cancelled'];

const row = (o) => ({
  _id: o._id,
  site: o.site,
  status: o.status,
  product: o.product,
  createdAt: o.createdAt,
  buyer: o.buyer,
  seller: o.seller,
  price: o.price,
  topic: o.topic,
  check: publicCheck(o.contentCheck, 'admin'),
});

// GET /api/admin/content?status=open|cleared|asked|closed|all&page=
export const getContentQueue = async (request) => {
  try {
    const q = queryParams(request);
    const status = q.status === 'all' ? 'all' : (REVIEW_STATUSES.includes(q.status) ? q.status : 'open');
    const query = { 'contentCheck.flagged': true, ...(status === 'all' ? {} : { 'contentCheck.review.status': status }) };
    const paging = getPaging(request, { defaultLimit: 20 });
    const [orders, total, counts] = await Promise.all([
      Order.find(query).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
        .select('site status product createdAt buyer seller price topic contentCheck')
        .populate('buyer', 'name email').populate('seller', 'name email').lean(),
      Order.countDocuments(query),
      Order.aggregate([
        { $match: { 'contentCheck.flagged': true } },
        { $group: { _id: '$contentCheck.review.status', n: { $sum: 1 } } },
      ]),
    ]);
    return json({
      orders: orders.map(row),
      counts: Object.fromEntries(REVIEW_STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.n || 0])),
      ...pageInfo(total, paging),
    });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/content/:id { action: clear | ask | cancel | recheck, note }
export const reviewContent = async (request, params, user) => {
  try {
    const id = objectId(params.id, 'id', 'Order');
    const body = await readBody(request);
    const action = oneOf(body.action, 'action', 'Action', ['clear', 'ask', 'cancel', 'recheck']);
    const order = await Order.findById(id);
    if (!order) return json({ message: 'Order not found' }, 404);
    if (!order.contentCheck?.at) return json({ message: 'This order has no content check.' }, 400);
    const now = new Date();
    const by = user._id;
    const review = (status, note) => {
      order.contentCheck.review = { status, note: note || undefined, by, at: now };
      order.markModified('contentCheck');
    };

    if (action === 'recheck') {
      const listing = await Listing.findById(order.listing).select('domain allowed topicPrices linksPerPost').lean();
      // A plain copy: the check below replaces the whole contentCheck.
      const before = order.toObject().contentCheck?.review;
      await attachContentCheck(order, listing || {});
      // A decision already made stays; a newly flagged article waits again.
      if (before?.status && before.status !== 'open') order.set('contentCheck.review', before);
      await order.save();
      return json({ message: order.contentCheck.flagged ? 'Checked again: still flagged.' : 'Checked again: nothing serious now.', order: row(order.toObject()) });
    }

    if (action === 'clear') {
      review('cleared', str(body.note, 'note', 'Note', { required: false, max: 2000 }));
      await order.save();
      await logActivity(by, 'CONTENT_CLEARED', order._id, `Content check cleared for ${site(order)}`);
      return json({ message: 'Marked as fine.', order: row(order.toObject()) });
    }

    if (action === 'ask') {
      const note = str(body.note, 'note', 'What should the buyer fix?', { min: 10, max: 2000 });
      review('asked', note);
      addEvent(order, { by, role: 'admin', type: 'content_fix', note });
      await order.save();
      await notify(order, ['buyer', 'seller'], `Our team looked at the article for ${site(order)}: ${note}`, { from: by, emailSubject: `About the article for ${site(order)}` });
      await logActivity(by, 'CONTENT_ASKED', order._id, `Asked the buyer to fix the article for ${site(order)}`);
      return json({ message: 'The buyer and the publisher have been told.', order: row(order.toObject()) });
    }

    // cancel
    if (FINAL.includes(order.status)) return json({ message: 'This order is already finished, so it can’t be cancelled here.' }, 400);
    if (order.deliveredAt) return json({ message: 'The post is already live. Use the order page to sort it out.' }, 400);
    const reason = str(body.note, 'note', 'Reason', { min: 10, max: 1000 });
    review('closed', reason);
    await cancelOrder(order, { by, role: 'admin', reason: `Cancelled after a content review: ${reason}` });
    await notify(order, ['buyer', 'seller'], `The order for ${site(order)} was cancelled after our team reviewed the article: ${reason}`, { from: by, emailSubject: `Order cancelled: ${site(order)}` });
    await logActivity(by, 'CONTENT_CANCELLED', order._id, `Cancelled ${site(order)} after a content review`);
    return json({ message: 'Order cancelled.', order: row(order.toObject()) });
  } catch (error) {
    return serverError(error);
  }
};
