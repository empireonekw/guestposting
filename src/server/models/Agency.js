import mongoose from 'mongoose';
import defineModel from './defineModel';
import { AGENCY_STATUSES, AGENCY_ROLES, INVITE_ROLES } from '@/data/agency';

// An agency or reseller account (Module 9). Someone applies, our team
// approves it, and then the owner can invite a team, keep client projects,
// get volume pricing and send clients reports under their own brand.
// Each person belongs to at most one agency (User.agency mirrors members).

const { ObjectId } = mongoose.Schema.Types;

const memberSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true },
  role: { type: String, enum: AGENCY_ROLES, required: true },
  addedAt: { type: Date, default: Date.now },
}, { _id: false });

// Only a hash of the invite token is kept; the link is shown once.
const inviteSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: INVITE_ROLES, required: true },
  tokenHash: { type: String, required: true },
  invitedBy: { type: ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});

const agencySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    website: { type: String, maxlength: 300 },
    country: { type: String, maxlength: 4 },
    teamSize: String,
    monthlyVolume: String,
    about: { type: String, maxlength: 1500 },
    owner: { type: ObjectId, ref: 'User', required: true },
    members: [memberSchema],
    invites: [inviteSchema],

    status: { type: String, enum: AGENCY_STATUSES, default: 'pending' },
    appliedAt: { type: Date, default: Date.now },
    reviewedAt: Date,
    reviewedBy: { type: ObjectId, ref: 'User' },
    // Why it was not approved or was suspended (shown to the owner).
    statusReason: { type: String, maxlength: 1000 },
    // Our team's private note.
    adminNote: { type: String, maxlength: 2000 },

    // Volume pricing: a fixed percent set by our team instead of the tiers.
    discountOverride: { type: Number, min: 0, max: 100 },

    // White-label reports.
    brand: {
      logo: { fileId: ObjectId, contentType: String, at: Date },
      color: { type: String, maxlength: 7 },
      contactEmail: { type: String, maxlength: 200 },
      footer: { type: String, maxlength: 300 },
    },
  },
  { timestamps: true },
);

agencySchema.index({ status: 1, appliedAt: -1 });
agencySchema.index({ owner: 1 });
agencySchema.index({ 'members.user': 1 });
agencySchema.index({ 'invites.tokenHash': 1 });

export default defineModel('Agency', agencySchema);
