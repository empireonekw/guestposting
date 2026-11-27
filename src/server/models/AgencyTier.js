import mongoose from 'mongoose';
import defineModel from './defineModel';

// Volume pricing for approved agencies (Module 9). Our team sets the tiers
// in Admin → Agencies. An agency gets the best tier whose minimum it spent
// in the last SPEND_WINDOW_DAYS days; the discount comes off its orders and
// the platform covers it (publishers still earn the full price).

const agencyTierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    minSpend: { type: Number, required: true, min: 0 },
    percent: { type: Number, required: true, min: 0, max: 100 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

agencyTierSchema.index({ minSpend: 1 });

export default defineModel('AgencyTier', agencyTierSchema);
