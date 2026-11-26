import mongoose from 'mongoose';
import defineModel from './defineModel';

// An admin's settings for one seller badge (data/badges.js has the defaults).
const badgeRuleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 40 },
    description: { type: String, maxlength: 160 },
    enabled: { type: Boolean, default: true },
    // { minCompleted: 10, maxDeliveryDays: 2, ... }: only the rules in use.
    rules: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, minimize: false },
);

export default defineModel('BadgeRule', badgeRuleSchema);
