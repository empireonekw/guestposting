import mongoose from 'mongoose';
import defineModel from './defineModel';
import { SERVICE_KINDS, SO_STATUSES, ITEM_STATUSES } from '@/data/services';
import { PRODUCTS } from '@/data/products';

// One order for a service or package (Module 8). Our team delivers it, so
// there is a buyer but no seller. The rules are in server/serviceFlow.js.

const { ObjectId } = mongoose.Schema.Types;

const fileSchema = new mongoose.Schema({ fileId: ObjectId, name: String, size: Number, type: String }, { _id: false });

const eventSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: ObjectId, ref: 'User' },
    role: String, // buyer | team | system
    type: String,
    note: { type: String, maxlength: 2000 },
    // Only our team sees it (assignments, costs).
    internal: Boolean,
  },
  { _id: false },
);

// One delivered piece. A link package item can be a marketplace order our
// team placed (`order`): its state then comes from that order.
const itemSchema = new mongoose.Schema({
  label: { type: String, maxlength: 200 },
  url: { type: String, maxlength: 2048 },
  status: { type: String, enum: ITEM_STATUSES, default: 'planned' },
  note: { type: String, maxlength: 500 },
  order: { type: ObjectId, ref: 'Order' },
  listing: { type: ObjectId, ref: 'Listing' },
  // Link packages: what the link should be.
  targetUrl: { type: String, maxlength: 2048 },
  anchorText: { type: String, maxlength: 200 },
  // The last look at the page (see checkItem in serviceFlow.js).
  check: { at: Date, verdict: String, problems: [String], error: String, failStreak: Number },
  addedAt: { type: Date, default: Date.now },
  liveAt: Date,
});

const messageSchema = new mongoose.Schema({
  at: { type: Date, default: Date.now },
  by: { type: ObjectId, ref: 'User' },
  fromTeam: Boolean,
  text: { type: String, maxlength: 5000 },
  file: fileSchema,
});

const serviceOrderSchema = new mongoose.Schema(
  {
    service: { type: ObjectId, ref: 'Service', required: true },
    buyer: { type: ObjectId, ref: 'User', required: true },
    // What was bought, as it was when ordered.
    kind: { type: String, enum: SERVICE_KINDS, required: true },
    name: { type: String, required: true },
    option: { id: ObjectId, name: String, quantity: Number, days: Number },
    criteria: {
      product: { type: String, enum: PRODUCTS },
      minDR: Number,
      minTraffic: Number,
      niches: { type: [String], default: undefined },
      countries: { type: [String], default: undefined },
      dofollow: Boolean,
      articleIncluded: Boolean,
    },
    country: String,
    price: { type: Number, required: true },
    checkout: String,
    coupon: { code: String, id: { type: ObjectId, ref: 'Coupon' } },
    discount: { type: Number, default: 0 },
    // Set by Module 3 (payments). Until then orders are placed unpaid.
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded', 'partially_refunded'], default: 'unpaid' },
    clientName: { type: String, maxlength: 120 },
    // Module 9: see Order.agency / project / agencyDiscount.
    agency: { type: ObjectId, ref: 'Agency' },
    project: { type: ObjectId, ref: 'Project' },
    agencyDiscount: { type: Number, default: 0 },

    status: { type: String, enum: SO_STATUSES, default: 'new' },
    // The buyer's answers (see BRIEF_FIELDS) and, for link packages, where
    // the links should point.
    brief: { type: mongoose.Schema.Types.Mixed, default: {} },
    targets: {
      type: [new mongoose.Schema({ url: { type: String, maxlength: 2048 }, anchor: { type: String, maxlength: 200 } }, { _id: false })],
      default: undefined,
    },
    infoRequest: { type: String, maxlength: 2000 },

    // Our side. Never sent to the buyer.
    assignee: { user: { type: ObjectId, ref: 'User' }, partner: { type: ObjectId, ref: 'Partner' }, at: Date },
    partnerCost: { type: Number, min: 0 },
    partnerEmailedAt: Date,
    internalNotes: {
      type: [new mongoose.Schema({ at: { type: Date, default: Date.now }, by: { type: ObjectId, ref: 'User' }, text: { type: String, maxlength: 2000 } }, { _id: false })],
      default: [],
    },

    startedAt: Date,
    dueAt: Date,
    lateNotifiedAt: Date,
    items: { type: [itemSchema], default: [] },
    report: fileSchema,
    deliveryNote: { type: String, maxlength: 3000 },
    deliveredAt: Date,
    reviewBy: Date,
    fixCount: { type: Number, default: 0 },
    completedAt: Date,
    completedBy: String, // buyer | auto | team
    cancelledAt: Date,
    cancelledBy: String, // buyer | team
    cancelReason: { type: String, maxlength: 1000 },
    nextCheckAt: Date,
    guaranteeUntil: Date,

    messages: { type: [messageSchema], default: [] },
    // Who still has to read the last message.
    unread: { buyer: { type: Boolean, default: false }, team: { type: Boolean, default: false } },
    events: { type: [eventSchema], default: [] },
    lastActivityAt: { type: Date, default: Date.now },
  },
  // A save fails if someone else changed the order since it was loaded.
  { timestamps: true, optimisticConcurrency: true },
);

serviceOrderSchema.index({ buyer: 1, createdAt: -1 });
serviceOrderSchema.index({ agency: 1, createdAt: -1 }, { partialFilterExpression: { agency: { $exists: true } } });
serviceOrderSchema.index({ project: 1, createdAt: -1 }, { partialFilterExpression: { project: { $exists: true } } });
serviceOrderSchema.index({ status: 1, createdAt: -1 });
serviceOrderSchema.index({ status: 1, dueAt: 1 });
serviceOrderSchema.index({ status: 1, reviewBy: 1 });
serviceOrderSchema.index({ status: 1, nextCheckAt: 1 });
serviceOrderSchema.index({ checkout: 1 });
serviceOrderSchema.index({ service: 1, createdAt: -1 });
serviceOrderSchema.index({ 'assignee.user': 1, status: 1 });
serviceOrderSchema.index({ 'assignee.partner': 1, status: 1 });

export default defineModel('ServiceOrder', serviceOrderSchema);
