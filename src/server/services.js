import connectDB from './db';
import Service from './models/Service';
import Listing from './models/Listing';
import { buildListingQuery, toPlain } from './listingSearch';
import { ValidationError, objectId } from './validate';
import { SERVICE_KINDS } from '@/data/services';
import { BLOCKED_NICHES } from '@/data/listingOptions';

// The catalog of services and packages (Module 8): what the public pages
// show and what an order can be placed for.

const idOf = (x) => String(x?._id || x || '');

// The publisher-list filters that match a link package's promise.
export const criteriaParams = (c = {}) => ({
  ...(c.minDR ? { minDR: String(c.minDR) } : {}),
  ...(c.minTraffic ? { minTraffic: String(c.minTraffic) } : {}),
  ...(c.niches?.length ? { niche: c.niches.join(',') } : {}),
  ...(c.countries?.length ? { country: c.countries.join(',') } : {}),
  ...(c.dofollow ? { linkType: 'dofollow' } : {}),
  ...(c.pbn ? { pbn: 'yes' } : {}),
  ...(c.product === 'link_insertion' ? { linkInsertion: 'yes' } : {}),
});

export const matchingQuery = async (criteria) => {
  const query = await buildListingQuery(criteriaParams(criteria));
  // Never a niche our payment provider doesn't allow.
  query.$and = [...(query.$and || []), { niches: { $nin: BLOCKED_NICHES } }];
  return query;
};

// How many different websites match today (one site can have two sellers).
export const countMatching = async (criteria) => (await Listing.distinct('domain', await matchingQuery(criteria))).length;

export const priceFrom = (service) => Math.min(...(service.options || []).map((o) => o.price));

// What buyers may see of a service.
export const publicService = (s) => toPlain({
  _id: s._id,
  kind: s.kind,
  name: s.name,
  slug: s.slug,
  summary: s.summary,
  description: s.description,
  features: s.features || [],
  options: [...(s.options || [])].sort((a, b) => a.price - b.price).map((o) => ({ _id: o._id, name: o.name, quantity: o.quantity, price: o.price, days: o.days })),
  criteria: s.kind === 'link_package' ? s.criteria || {} : undefined,
  countries: s.countries || [],
  featured: !!s.featured,
  priceFrom: priceFrom(s),
});

const LIVE = { active: true, 'options.0': { $exists: true } };
const SORT = { featured: -1, order: 1, createdAt: 1 };

export const listServices = async (kind) => {
  const rows = await Service.find({ ...LIVE, ...(kind ? { kind } : {}) }).sort(SORT).limit(200).lean();
  return rows.map(publicService);
};

export const getService = async (slug) => {
  const row = await Service.findOne({ ...LIVE, slug: String(slug || '').toLowerCase() }).lean();
  return row ? publicService(row) : null;
};

// A live service and one of its options, for ordering and coupon previews.
export const findOption = async (serviceId, optionId) => {
  const id = objectId(serviceId, 'serviceId', 'Package');
  const service = await Service.findOne({ ...LIVE, _id: id });
  if (!service) throw new ValidationError('This package is no longer available.', 'serviceId');
  const option = service.options.find((o) => idOf(o) === String(optionId));
  if (!option) throw new ValidationError('Choose one of the sizes.', 'optionId');
  return { service, option };
};

// For the site menus: which kinds are on sale and the link packages by name.
// Cached for a minute; a database problem just leaves them out.
const cache = globalThis.__serviceMenu || (globalThis.__serviceMenu = { data: null, at: 0 });
export const clearServiceMenu = () => { cache.at = 0; };

export const getServiceMenu = async () => {
  if (cache.data && Date.now() - cache.at < 60 * 1000) return cache.data;
  try {
    await connectDB();
    const rows = await Service.find(LIVE).select('kind name slug criteria.product criteria.niches countries').sort(SORT).limit(200).lean();
    const kinds = Object.fromEntries(SERVICE_KINDS.map((k) => [k, rows.filter((r) => r.kind === k).length]));
    cache.data = {
      kinds,
      packages: rows.filter((r) => r.kind === 'link_package').slice(0, 12).map((r) => ({ name: r.name, href: `/packages/${r.slug}`, niche: !!r.criteria?.niches?.length })),
      countries: [...new Set(rows.filter((r) => r.kind === 'citations').flatMap((r) => r.countries || []))],
    };
    cache.at = Date.now();
    return cache.data;
  } catch (error) {
    console.error('Service menu:', error.message);
    return cache.data || { kinds: {}, packages: [], countries: [] };
  }
};
