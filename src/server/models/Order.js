import mongoose from 'mongoose';
import defineModel from './defineModel';
import { ORDER_STATUSES } from '@/data/orderStatus';
import { PRODUCTS } from '@/data/products';

// One order for one guest post. The workflow (Module 4) lives in
// server/orderFlow.js; statuses and labels in data/orderStatus.js.

const { ObjectId } = mongoose.Schema.Types;

// A file stored in GridFS (see server/files.js).
const fileSchema = new mongoose.Schema(
  { fileId: ObjectId, name: String, size: Number, type: String },
  { _id: false },
);

// The timeline shown on the order page.
const eventSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: ObjectId, ref: 'User' },
    // buyer | seller | admin | system
    role: String,
    type: String,
    note: { type: String, maxlength: 2000 },
  },
  { _id: false },
);

const evidenceSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: ObjectId, ref: 'User' },
    role: String,
    text: { type: String, maxlength: 5000 },
    file: fileSchema,
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    listing: { type: ObjectId, ref: 'Listing', required: true },
    buyer: { type: ObjectId, ref: 'User', required: true },
    seller: { type: ObjectId, ref: 'User', required: true },
    // The website at the time of ordering, for search and history.
    site: { domain: String, url: String },
    // The listing's price: what the seller earns.
    price: { type: Number, required: true },
    // Module 6: orders placed together share a checkout id. A coupon's
    // discount is split across them; the buyer pays price - discount and the
    // platform covers the difference (the seller's earning is unchanged).
    checkout: String,
    coupon: { code: String, id: { type: ObjectId, ref: 'Coupon' } },
    discount: { type: Number, default: 0 },
    // Set by Module 3 (payments). Until then orders are placed unpaid.
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded', 'partially_refunded'], default: 'unpaid' },
    turnaroundDays: { type: Number, default: 3 },
    // The listing's link promise when ordered (Module 5 checks against it).
    linkType: { type: String, default: 'dofollow' },
    linkValidity: { type: String, default: 'permanent' },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending_acceptance' },
    // 2 = Module 4 workflow. Older orders are converted by a scheduled job.
    // 2 = Module 4 workflow (accept, brief, draft...). 3 = one-form ordering:
    // the brief comes with the order and the seller just publishes. Older
    // orders keep the steps they started with.
    flowVersion: { type: Number, default: 3 },
    // marketplace: a normal order. self: a seller logged a post they
    // published on their own site for an outside client (no buyer, no fee).
    kind: { type: String, enum: ['marketplace', 'self'], default: 'marketplace' },
    // Module 8: a new guest post, or a link added to an existing article
    // (link insertion / niche edit; no article is sent).
    product: { type: String, enum: PRODUCTS, default: 'guest_post' },
    // Link insertion: the article the buyer wants the link in (optional).
    insertPage: String,
    // Placed by our team to deliver a package (see server/services.js).
    serviceOrder: { type: ObjectId, ref: 'ServiceOrder' },
    // The orderer's own client or project, for sellers and agencies ordering
    // for clients. Only the orderer and our team see it.
    clientName: { type: String, maxlength: 120 },
    // Module 9: placed by an agency's team, optionally for one of its client
    // projects. agencyDiscount is the volume-pricing part of `discount`.
    agency: { type: ObjectId, ref: 'Agency' },
    project: { type: ObjectId, ref: 'Project' },
    agencyDiscount: { type: Number, default: 0 },
    // Module 10: a restricted topic the buyer chose (crypto, pharmacy) and
    // the site's extra price for it, already included in `price`.
    topic: String,
    topicExtra: { type: Number, default: 0 },
    // Module 10: the automatic article check (server/contentCheck.js). Only
    // warnings; flagged ones wait in Admin → Content for our team.
    contentCheck: {
      at: Date,
      level: String, // ok | info | warn | high
      flagged: Boolean,
      findings: {
        type: [new mongoose.Schema({ level: String, code: String, title: String, detail: String }, { _id: false })],
        default: undefined,
      },
      topics: { type: [String], default: undefined },
      stats: { words: Number, sentences: Number, links: Number, readingEase: Number, aiScore: Number },
      copies: {
        type: [new mongoose.Schema({ order: ObjectId, domain: String, score: Number, sameBuyer: Boolean }, { _id: false })],
        default: undefined,
      },
      fingerprint: { type: [Number], default: undefined, select: false },
      hasPrint: Boolean,
      review: {
        status: { type: String }, // open | cleared | asked | closed
        note: { type: String, maxlength: 2000 },
        by: { type: ObjectId, ref: 'User' },
        at: Date,
      },
    },

    // Acceptance
    acceptBy: Date,
    acceptedAt: Date,

    // The brief
    contentSource: { type: String, enum: ['buyer', 'seller'] }, // who writes the article
    targetUrl: String,
    anchorText: String,
    articleLink: String, // a Google Doc or similar
    articleHtml: String, // pasted into the article editor (cleaned, see server/articleHtml.js)
    articleWords: Number,
    articleFile: fileSchema,
    contentNotes: String,
    briefAt: Date,
    dueAt: Date, // when the seller should have published
    lateNotifiedAt: Date,

    // Draft review (only when the seller writes)
    draft: {
      link: String,
      text: { type: String, maxlength: 20000 },
      file: fileSchema,
      submittedAt: Date,
    },
    revisionCount: { type: Number, default: 0 },
    draftApprovedAt: Date,

    // Delivery
    liveLink: String,
    deliveredAt: Date,
    // The first delivery, for the seller's on-time record: later fixes change
    // deliveredAt and dueAt, but not this.
    firstDeliveredAt: Date,
    onTime: Boolean,
    reviewBy: Date, // auto-approved after this
    fixCount: { type: Number, default: 0 },

    // The end
    completedAt: Date,
    completedBy: { type: String, enum: ['buyer', 'auto', 'admin', 'self'] },
    sellerEarning: Number, // what the seller is credited on completion
    refundAmount: { type: Number, default: 0 },
    cancelledAt: Date,
    cancelledBy: String, // buyer | seller | admin | system
    cancelReason: { type: String, maxlength: 1000 },

    dispute: {
      openedBy: { type: ObjectId, ref: 'User' },
      openedByRole: String,
      reason: { type: String, maxlength: 2000 },
      openedAt: Date,
      respondBy: Date,
      escalatedAt: Date,
      previousStatus: String,
      evidence: { type: [evidenceSchema], default: undefined },
      resolution: {
        outcome: String,
        amount: Number,
        note: { type: String, maxlength: 2000 },
        by: { type: ObjectId, ref: 'User' },
        at: Date,
      },
    },

    // Module 5: link checks and the link guarantee (see server/linkMonitor.js).
    link: {
      // ok | warning | problem | unverified | lost | ended
      status: String,
      last: {
        at: Date,
        verdict: String,
        problems: [String],
        httpStatus: Number,
        linkFound: Boolean,
        rel: String,
        anchor: String,
        noindex: Boolean,
        error: String,
        source: String, // delivery | monitor | manual
      },
      lastCheckedAt: Date,
      nextCheckAt: Date,
      guaranteeUntil: Date,
      failStreak: { type: Number, default: 0 },
      checkCount: { type: Number, default: 0 },
      lostCount: { type: Number, default: 0 },
      // A lost-link case: the seller gets LEGAL.linkFixDays to restore it,
      // then our team arranges a replacement or a refund.
      case: {
        status: String, // open | awaiting_decision | fixed | replaced | refunded | closed
        openedAt: Date,
        openedBy: String, // system | buyer | admin
        reason: String,
        fixBy: Date,
        escalatedAt: Date,
        resolvedAt: Date,
        resolvedBy: { type: ObjectId, ref: 'User' },
        note: String,
        refundAmount: Number,
      },
    },

    events: { type: [eventSchema], default: [] },
    lastActivityAt: { type: Date, default: Date.now },
  },
  // A save fails if someone else changed the order since it was loaded, so
  // two clicks at once can't both complete (and credit) an order.
  { timestamps: true, optimisticConcurrency: true },
);

// Buyer's orders, seller's sales, and open-order checks on a listing.
orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.index({ seller: 1, createdAt: -1 });
orderSchema.index({ listing: 1, status: 1 });
orderSchema.index({ status: 1, createdAt: -1 });
// Scheduled jobs: unanswered orders, auto-approval, late orders.
orderSchema.index({ status: 1, acceptBy: 1 });
orderSchema.index({ status: 1, reviewBy: 1 });
orderSchema.index({ status: 1, dueAt: 1 });
orderSchema.index({ flowVersion: 1 });
orderSchema.index({ 'site.domain': 1 });
orderSchema.index({ checkout: 1 });
orderSchema.index({ serviceOrder: 1 }, { sparse: true });
orderSchema.index({ agency: 1, createdAt: -1 }, { partialFilterExpression: { agency: { $exists: true } } });
orderSchema.index({ project: 1, createdAt: -1 }, { partialFilterExpression: { project: { $exists: true } } });
// Link monitoring: the hourly job and the admin Links page.
orderSchema.index({ status: 1, 'link.nextCheckAt': 1 });
orderSchema.index({ 'link.status': 1, 'link.guaranteeUntil': 1 });
orderSchema.index({ 'link.case.status': 1 });
// Module 10: the flagged content queue, and the copy search.
orderSchema.index({ 'contentCheck.review.status': 1, createdAt: -1 }, { partialFilterExpression: { 'contentCheck.flagged': true } });
orderSchema.index({ 'contentCheck.hasPrint': 1, createdAt: -1 }, { partialFilterExpression: { 'contentCheck.hasPrint': true } });

export default defineModel('Order', orderSchema);
