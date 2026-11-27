import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Readable } from 'node:stream';
import Agency from './models/Agency';
import Project from './models/Project';
import AgencyTier from './models/AgencyTier';
import Order from './models/Order';
import ServiceOrder from './models/ServiceOrder';
import { ValidationError } from './validate';
import { SPEND_WINDOW_DAYS, MAX_LOGO_BYTES } from '@/data/agency';

// Module 9: agencies. Membership, volume pricing, invite tokens and logos.
// Kept free of the checkout code (buying.js imports this file).

const DAY = 24 * 60 * 60 * 1000;
const idOf = (x) => String(x?._id || x || '');
const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Invite and share links carry a random token; only its hash is stored.
export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// { agency (document), role } for a signed-in user, or null.
export const membershipOf = async (user) => {
  if (!user?.agency) return null;
  const agency = await Agency.findById(user.agency);
  const member = agency?.members.find((m) => idOf(m.user) === idOf(user));
  return member ? { agency, role: member.role } : null;
};

// What the agency paid in the last `days` days for orders that weren't
// cancelled (marketplace orders and packages/services).
export const spendOf = async (agencyId, days = SPEND_WINDOW_DAYS) => {
  const match = {
    agency: new mongoose.Types.ObjectId(idOf(agencyId)),
    createdAt: { $gte: new Date(Date.now() - days * DAY) },
    status: { $ne: 'cancelled' },
  };
  const paid = { $group: { _id: null, total: { $sum: { $subtract: ['$price', { $ifNull: ['$discount', 0] }] } } } };
  const [[a], [b]] = await Promise.all([
    Order.aggregate([{ $match: { ...match, kind: { $ne: 'self' } } }, paid]),
    ServiceOrder.aggregate([{ $match: match }, paid]),
  ]);
  return cents((a?.total || 0) + (b?.total || 0));
};

export const activeTiers = () => AgencyTier.find({ active: true }).sort({ minSpend: 1 }).lean();

// The best tier reached with this spend (the highest percent), or null.
export const tierFor = (spend, tiers) => tiers
  .filter((t) => spend >= t.minSpend)
  .reduce((best, t) => (!best || t.percent > best.percent ? t : best), null);

const tierView = (t) => t && { _id: t._id, name: t.name, minSpend: t.minSpend, percent: t.percent };

// The agency's volume pricing right now: its spend, tier, the next tier and
// the percent its orders get. Only approved agencies get a discount.
export const pricingOf = async (agency) => {
  const [spend, tiers] = await Promise.all([spendOf(agency._id), activeTiers()]);
  const tier = tierFor(spend, tiers);
  const override = typeof agency.discountOverride === 'number';
  const percent = agency.status !== 'approved' ? 0 : override ? agency.discountOverride : tier?.percent || 0;
  const next = tiers.find((t) => t.minSpend > spend && t.percent > (override ? agency.discountOverride : tier?.percent || 0));
  return {
    spend,
    windowDays: SPEND_WINDOW_DAYS,
    percent,
    override,
    tier: tierView(tier),
    next: next ? { ...tierView(next), needed: cents(next.minSpend - spend) } : null,
    tiers: tiers.map(tierView),
  };
};

// Money off `amount` at `percent`, to the cent.
export const agencyDiscountOf = (amount, percent) => (percent > 0 && amount > 0 ? cents((amount * percent) / 100) : 0);

// For a checkout: the agency and project the orders go under and the volume
// discount. Null when the buyer isn't on an approved agency's team.
export const checkoutContext = async (user, projectId) => {
  const m = await membershipOf(user);
  if (!m || m.agency.status !== 'approved') {
    if (projectId) throw new ValidationError('Projects are for approved agency teams.', 'projectId');
    return null;
  }
  let project = null;
  if (projectId) {
    if (!mongoose.isValidObjectId(projectId)) throw new ValidationError('Choose a project from the list.', 'projectId');
    project = await Project.findOne({ _id: projectId, agency: m.agency._id, archived: false }).select('name clientName').lean();
    if (!project) throw new ValidationError('That project doesn’t exist any more or is archived.', 'projectId');
  }
  const pricing = await pricingOf(m.agency);
  return {
    agency: m.agency._id,
    project,
    percent: pricing.percent,
    label: pricing.override ? 'Agency rate' : pricing.tier ? `${pricing.tier.name} tier` : 'Agency rate',
  };
};

// The order fields an agency checkout adds, and the client name to use
// when the buyer left it empty.
export const agencyFields = (ctx, discount) => (ctx ? {
  agency: ctx.agency,
  ...(ctx.project ? { project: ctx.project._id } : {}),
  agencyDiscount: discount,
} : {});
export const projectClientName = (ctx) => (ctx?.project ? ctx.project.clientName || ctx.project.name : undefined);

// ---------- logos (white-label reports) ----------

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'agencyLogos' });

// The image type from the file's first bytes (never trust the name).
const sniff = (buf) => {
  if (buf.length > 8 && buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
};

export const saveLogo = async (file, agencyId) => {
  if (!file || typeof file === 'string') throw new ValidationError('Choose an image to upload', 'logo');
  if (!file.size) throw new ValidationError('The image is empty', 'logo');
  if (file.size > MAX_LOGO_BYTES) throw new ValidationError('The logo can be at most 1 MB', 'logo');
  const buffer = Buffer.from(await file.arrayBuffer());
  const contentType = sniff(buffer);
  if (!contentType) throw new ValidationError('Use a PNG, JPG or WebP image', 'logo');
  const upload = bucket().openUploadStream(`agency-${agencyId}`, { metadata: { agency: new mongoose.Types.ObjectId(idOf(agencyId)), contentType } });
  await new Promise((resolve, reject) => {
    Readable.from(buffer).pipe(upload).on('finish', resolve).on('error', reject);
  });
  return { fileId: upload.id, contentType };
};

export const deleteLogo = (fileId) => (fileId ? bucket().delete(new mongoose.Types.ObjectId(idOf(fileId))).catch(() => {}) : Promise.resolve());
export const openLogo = (fileId) => bucket().openDownloadStream(new mongoose.Types.ObjectId(idOf(fileId)));

// Where the logo is served (the version busts caches after a change).
export const logoUrl = (agency) => (agency?.brand?.logo?.fileId
  ? `/api/agencies/${agency._id}/logo?v=${new Date(agency.brand.logo.at || 0).getTime()}`
  : null);
