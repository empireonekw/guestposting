import mongoose from 'mongoose';
import defineModel from './defineModel';

// An agency's client project (Module 9). Orders and package orders can be
// filed under one, and its report shows that client's links. A share link
// (shareTokenHash) lets the client open the report without an account.

const { ObjectId } = mongoose.Schema.Types;

const projectSchema = new mongoose.Schema(
  {
    agency: { type: ObjectId, ref: 'Agency', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    clientName: { type: String, trim: true, maxlength: 120 },
    website: { type: String, maxlength: 300 },
    notes: { type: String, maxlength: 2000 },
    archived: { type: Boolean, default: false },
    createdBy: { type: ObjectId, ref: 'User' },
    share: {
      tokenHash: String,
      // Prices are never on a shared report; this is the report title.
      title: { type: String, maxlength: 120 },
      createdAt: Date,
      views: { type: Number, default: 0 },
      lastViewedAt: Date,
    },
  },
  { timestamps: true },
);

projectSchema.index({ agency: 1, archived: 1, updatedAt: -1 });
projectSchema.index({ 'share.tokenHash': 1 }, { partialFilterExpression: { 'share.tokenHash': { $type: 'string' } } });

export default defineModel('Project', projectSchema);
