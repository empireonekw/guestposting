import mongoose from 'mongoose';
import defineModel from './defineModel';

const reviewSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true 
    },
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
    },
    // Module 7. The seller's public answer.
    reply: {
      text: { type: String, maxlength: 1000 },
      at: Date,
      editedAt: Date,
    },
    // Hidden by our team (abuse, fake, off-topic): not shown publicly and not
    // counted in the rating. The buyer and the seller see why.
    hidden: {
      on: { type: Boolean, default: false },
      reason: { type: String, maxlength: 500 },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      at: Date,
    },
    // The buyer or the seller asked our team to look at it.
    report: {
      status: { type: String, enum: ['open', 'closed'] },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      role: String, // buyer (about the reply) | seller (about the review)
      reason: { type: String, maxlength: 500 },
      at: Date,
      closedAt: Date,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ seller: 1, createdAt: -1 });
// Admin -> Reviews.
reviewSchema.index({ 'report.status': 1, 'report.at': -1 });
reviewSchema.index({ 'hidden.on': 1, createdAt: -1 });

// Reviews the public can see.
export const VISIBLE_REVIEWS = { 'hidden.on': { $ne: true } };

export default defineModel('Review', reviewSchema);