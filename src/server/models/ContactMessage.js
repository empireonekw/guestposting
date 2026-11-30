import mongoose from 'mongoose';
import defineModel from './defineModel';

// Module 12: a message from the contact form, kept as a support ticket in
// Admin → Contact inbox. Replies go to the sender by email.

const { ObjectId } = mongoose.Schema.Types;

const replySchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: ObjectId, ref: 'User' },
    text: { type: String, maxlength: 5000 },
    // false: the email couldn't be sent (shown so our team can try again).
    sent: { type: Boolean, default: true },
  },
  { _id: false },
);

const contactMessageSchema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true }, // short ticket number, e.g. "K7Q2MD"
    name: { type: String, maxlength: 80 },
    email: { type: String, maxlength: 254, lowercase: true, trim: true },
    topic: { type: String, maxlength: 40 },
    message: { type: String, maxlength: 5000 },
    user: { type: ObjectId, ref: 'User' }, // when sent while signed in
    status: { type: String, enum: ['new', 'open', 'replied', 'closed'], default: 'new' },
    replies: { type: [replySchema], default: [] },
    note: { type: String, maxlength: 2000 }, // our team's private note
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

contactMessageSchema.index({ status: 1, createdAt: -1 });
contactMessageSchema.index({ email: 1, createdAt: -1 });

export default defineModel('ContactMessage', contactMessageSchema);
