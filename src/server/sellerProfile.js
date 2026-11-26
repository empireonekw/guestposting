import mongoose from 'mongoose';
import User, { sellerStatusOf } from './models/User';
import Listing from './models/Listing';
import { PUBLIC_FIELDS, toPlain } from './listingSearch';
import { getBadgeRules, publicSeller } from './reputation';
import { sellerReviewPage } from './controllers/reviewController';

// The public page of a seller (/seller/<id>): only what buyers may see.
// Null when there is no such seller, or they can't sell right now.
export const loadSellerProfile = async (id, { page = 1 } = {}) => {
  if (!mongoose.isValidObjectId(id)) return null;
  const user = await User.findById(id).select('name role isSuspended sellerStatus createdAt sellerStats vacation').lean();
  if (!user || user.isSuspended || !['seller', 'admin'].includes(user.role)) return null;
  if (['pending', 'blocked'].includes(sellerStatusOf(user))) return null;
  const live = { seller: user._id, status: 'approved', isDeleted: { $ne: true } };
  const [rules, listings, total, reviews] = await Promise.all([
    getBadgeRules(),
    Listing.find(live).select(PUBLIC_FIELDS).sort({ isFeatured: -1, dr: -1, traffic: -1 }).limit(100).lean(),
    Listing.countDocuments(live),
    sellerReviewPage(user._id, { page, limit: 10 }),
  ]);
  // Our own team's accounts only have a page when they sell sites.
  if (user.role === 'admin' && !total) return null;
  const s = user.sellerStats || {};
  return toPlain({
    seller: { ...publicSeller(user, rules), memberSince: user.createdAt },
    stats: {
      rating: s.rating ?? null,
      reviews: s.reviews || 0,
      completed: s.completed || 0,
      deliveries: s.deliveries || 0,
      onTimePct: s.onTimePct ?? null,
      deliveryDays: s.deliveryDays ?? null,
      responseHours: s.responseHours ?? null,
      linksTracked: s.linksTracked || 0,
      linksLivePct: s.linksLivePct ?? null,
    },
    listings: listings.map((l) => ({ ...l, seller: publicSeller(user, rules) })),
    totalListings: total,
    ...reviews,
  });
};
