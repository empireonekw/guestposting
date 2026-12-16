import mongoose from 'mongoose';
import defineModel from './defineModel';
import { SERVICE_KINDS } from '@/data/services';
import { PRODUCTS } from '@/data/products';

// A service or package our team sells (Module 8), edited in
// Admin → Services & packages. Buyers pick one option (size) of it.

const optionSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 60 },
  // Links, publications or directory listings.
  quantity: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 1 },
  days: { type: Number, required: true, min: 1 },
});

const serviceSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: SERVICE_KINDS, required: true },
    name: { type: String, required: true, maxlength: 100 },
    slug: { type: String, required: true, maxlength: 80 },
    summary: { type: String, required: true, maxlength: 240 },
    description: { type: String, maxlength: 5000 },
    features: { type: [String], default: [] },
    options: { type: [optionSchema], default: [] },
    // Link packages: which websites count.
    criteria: {
      product: { type: String, enum: PRODUCTS },
      minDR: Number,
      minTraffic: Number,
      niches: { type: [String], default: undefined },
      countries: { type: [String], default: undefined },
      dofollow: Boolean,
      // Only sites marked as part of a private blog network.
      pbn: Boolean,
      articleIncluded: Boolean,
    },
    // Citations (and press releases): the countries a buyer can choose.
    countries: { type: [String], default: [] },
    active: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

serviceSchema.index({ slug: 1 }, { unique: true });
serviceSchema.index({ active: 1, kind: 1, order: 1 });

export default defineModel('Service', serviceSchema);
