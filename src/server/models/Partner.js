import mongoose from 'mongoose';
import defineModel from './defineModel';
import { SERVICE_KINDS } from '@/data/services';

// Someone outside our team who delivers services for us (Module 8): a
// citation builder, a press release wire… They have no login; our team sends
// them the brief and records what they deliver.

const partnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    contactName: { type: String, maxlength: 100 },
    email: { type: String, maxlength: 254 },
    kinds: { type: [{ type: String, enum: SERVICE_KINDS }], default: [] },
    notes: { type: String, maxlength: 2000 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

partnerSchema.index({ active: 1, name: 1 });

export default defineModel('Partner', partnerSchema);
