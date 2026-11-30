import mongoose from 'mongoose';
import defineModel from './defineModel';

// Module 12: one person who signed up through someone's referral link.
// The referrer earns the reward once the friend's first paid order is
// completed (so nothing is earned until payments are live, Module 3).

const { ObjectId } = mongoose.Schema.Types;

const referralSchema = new mongoose.Schema(
  {
    referrer: { type: ObjectId, ref: 'User', required: true },
    referred: { type: ObjectId, ref: 'User', required: true, unique: true },
    // signed_up -> earned (first paid order completed) -> paid (credited).
    // void: our team cancelled it (for example the same person twice).
    status: { type: String, enum: ['signed_up', 'earned', 'paid', 'void'], default: 'signed_up' },
    reward: { type: Number, default: 0 },
    order: { type: ObjectId, ref: 'Order' },
    earnedAt: Date,
    paidAt: Date,
    voidReason: { type: String, maxlength: 300 },
  },
  { timestamps: true },
);

referralSchema.index({ referrer: 1, createdAt: -1 });
referralSchema.index({ status: 1, createdAt: -1 });

export default defineModel('Referral', referralSchema);
