import mongoose from 'mongoose';
import defineModel from './defineModel';

// Site-wide settings our team changes in the admin panel, one document per
// key (Module 11: "security").

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, minimize: false },
);

export default defineModel('Setting', settingSchema);
