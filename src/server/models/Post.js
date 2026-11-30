import mongoose from 'mongoose';
import defineModel from './defineModel';

// Module 12: blog posts (kind 'post', at /blog/<slug>) and simple site pages
// (kind 'page', at /pages/<slug>). Written in Admin → Blog / Pages with the
// same editor as articles; the HTML is cleaned on save (server/articleHtml.js).

const postSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['post', 'page'], default: 'post' },
    title: { type: String, required: true, maxlength: 160 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 120 },
    excerpt: { type: String, maxlength: 400 },
    bodyHtml: { type: String, default: '' },
    words: { type: Number, default: 0 },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    publishedAt: Date,
    // Search results and link previews (fall back to title and excerpt).
    seoTitle: { type: String, maxlength: 70 },
    seoDescription: { type: String, maxlength: 170 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

postSchema.index({ kind: 1, slug: 1 }, { unique: true });
postSchema.index({ kind: 1, status: 1, publishedAt: -1 });

export default defineModel('Post', postSchema);
