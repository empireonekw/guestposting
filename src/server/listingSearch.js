import { MANUAL_KIND_KEYS } from '@/data/linkKinds';
import Listing from './models/Listing';
import { getBadgeRules, publicSeller, SELLER_FIELDS } from './reputation';
import User from './models/User';
import { escapeRegex } from './http';
import { num, str } from './validate';
import { getTaxonomy, nicheIndex } from './taxonomy';
import { LINK_TYPES, LINK_VALIDITY, RESTRICTED_TOPICS } from '@/data/listingOptions';

// Turns the publisher-list URL parameters into a MongoDB query. The same
// parameters drive /api/listings, the CSV export and the server-rendered
// /sites pages, so a shared or bookmarked URL always shows the same results.

export const PAGE_SIZES = [25, 50, 100];

// sort=<key>_<asc|desc>
const SORT_FIELDS = {
  price: 'price',
  da: 'da',
  dr: 'dr',
  as: 'authorityScore',
  traffic: 'traffic',
  keywords: 'keywords',
  semrush: 'semrushTraffic',
  tat: 'turnaroundDays',
  pa: 'pa',
  bl: 'backlinks',
  rd: 'autoMetrics.rd',
  ss: 'autoMetrics.spamScore',
  // Older domains first for "age: high to low" (the date runs the other way).
  age: 'autoMetrics.domainCreatedAt',
};

export const parseSort = (value) => {
  if (!value || value === 'default') return { isFeatured: -1, createdAt: -1 };
  if (value === 'newest') return { createdAt: -1, _id: -1 };
  const [key, dir] = String(value).split('_');
  const field = SORT_FIELDS[key];
  if (!field) return { isFeatured: -1, createdAt: -1 };
  const up = dir === 'asc' ? 1 : -1;
  return { [field]: key === 'age' ? -up : up, _id: 1 };
};

// Numeric range filters: URL name -> listing field.
const RANGES = [
  ['DA', 'da', true],
  ['DR', 'dr', true],
  ['AS', 'authorityScore', true],
  ['Traffic', 'traffic', true],
  ['Keywords', 'keywords', true],
  ['Semrush', 'semrushTraffic', true],
  ['Price', 'price', false],
];

const range = (q, label, integer) => {
  const lo = num(q[`min${label}`], `min${label}`, `Minimum ${label}`, { required: false, min: 0, integer });
  const hi = num(q[`max${label}`], `max${label}`, `Maximum ${label}`, { required: false, min: 0, integer });
  if (lo === undefined && hi === undefined) return undefined;
  const r = {};
  if (lo !== undefined) r.$gte = lo;
  if (hi !== undefined) r.$lte = hi;
  return r;
};

const list = (value, max = 30) =>
  String(value || '')
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, max);

const yes = (value) => value === 'yes' || value === '1' || value === 'true';
const no = (value) => value === 'no' || value === '0' || value === 'false';

// Sellers whose listings buyers must not see.
// Read on almost every public page, so kept for 30 seconds: a newly
// suspended seller's sites disappear within half a minute.
const memo = globalThis.__lrSearchMemo || (globalThis.__lrSearchMemo = {});
const remember = (key, ms, load) => {
  const hit = memo[key];
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = Promise.resolve().then(load);
  memo[key] = { at: Date.now(), value };
  // A failed lookup isn't kept.
  value.catch(() => { if (memo[key]?.value === value) delete memo[key]; });
  return value;
};

// .exec() makes it a real promise: a Mongoose query can only run once, so
// a cached query object would fail for every later visitor.
export const hiddenSellerIds = () => remember('hidden', 30_000, () => User.find({
  $or: [{ isSuspended: true }, { role: 'seller', sellerStatus: { $in: ['pending', 'blocked'] } }],
}).distinct('_id').exec());

export const buildListingQuery = async (q) => {
  const taxonomy = await getTaxonomy();
  const niches = nicheIndex(taxonomy);
  const query = { status: 'approved', isDeleted: { $ne: true } };
  const and = [];

  // Listings of suspended, blocked or not-yet-approved sellers are hidden.
  const hidden = await hiddenSellerIds();
  if (hidden.length) query.seller = { $nin: hidden };

  // Free text: a domain, or a niche name.
  const search = str(q.q ?? q.search, 'q', 'Search', { required: false, max: 100 });
  if (search) {
    const re = { $regex: escapeRegex(search), $options: 'i' };
    const lower = search.toLowerCase();
    const nicheHits = [...niches.values()].filter((n) => n.name.toLowerCase().includes(lower)).map((n) => n.slug);
    const or = [{ domain: re }, { url: re }];
    if (nicheHits.length) or.push({ niches: { $in: nicheHits } });
    and.push({ $or: or });
  }

  // Niches: a top-level niche also matches its sub-niches.
  const nicheSlugs = list(q.niche).filter((s) => niches.has(s));
  if (nicheSlugs.length) {
    const expanded = new Set();
    nicheSlugs.forEach((s) => {
      expanded.add(s);
      niches.get(s).children.forEach((c) => expanded.add(c.slug));
    });
    query.niches = { $in: [...expanded] };
  }

  // The old single category, still used by older links.
  const category = str(q.category, 'category', 'Category', { required: false, max: 60 });
  if (category && category !== 'All') query.category = category;

  // Country: the main country or one of the top-3 traffic countries.
  const countries = list(q.country).filter((c) => /^[a-z]{2}$/.test(c));
  if (countries.length) {
    and.push({ $or: [{ country: { $in: countries } }, { 'topCountries.code': { $in: countries } }] });
  }

  const languages = list(q.lang).filter((c) => /^[a-z]{2,3}$/.test(c));
  if (languages.length) query.language = { $in: languages };

  RANGES.forEach(([label, field, integer]) => {
    const r = range(q, label, integer);
    if (r) query[field] = r;
  });

  const maxTat = num(q.maxTat, 'maxTat', 'Turnaround', { required: false, min: 0, max: 365, integer: true });
  if (maxTat !== undefined) query.turnaroundDays = { $lte: maxTat };

  const minLinks = num(q.links, 'links', 'Links per post', { required: false, min: 1, max: 10, integer: true });
  if (minLinks !== undefined) query.linksPerPost = { $gte: minLinks };

  if (LINK_TYPES.some((t) => t.value === q.linkType)) query.linkType = q.linkType;

  const validity = list(q.validity).filter((v) => LINK_VALIDITY.some((o) => o.value === v));
  if (validity.length) query.linkValidity = { $in: validity };

  if (yes(q.gnews)) query.googleNews = true;
  else if (no(q.gnews)) query.googleNews = { $ne: true };

  // Manual links (profile, forum, Web 2.0, comment) only on their own
  // pages; everywhere else lists guest posts.
  query.linkKind = MANUAL_KIND_KEYS.includes(q.kind) ? q.kind : { $nin: MANUAL_KIND_KEYS };

  // PBN: sites marked as PBN, and every guest post site imported from the
  // owner's Google Sheet (those are our own network).
  const SHEET = { 'sheet.importedAt': { $exists: true } };
  if (yes(q.pbn)) and.push({ $or: [{ isPbn: true }, SHEET] });
  else if (no(q.pbn)) and.push({ isPbn: { $ne: true } }, { 'sheet.importedAt': { $exists: false } });

  if (yes(q.sponsored)) query.markedSponsored = true;
  else if (no(q.sponsored)) query.markedSponsored = { $ne: true };

  if (yes(q.sitewide)) query.acceptsSitewide = true;
  if (yes(q.foreign)) query.acceptsForeignLanguage = true;
  if (yes(q.verified)) query.isVerified = true;
  if (yes(q.linkInsertion)) query.linkInsertionPrice = { $gt: 0 };

  RESTRICTED_TOPICS.forEach(({ key }) => {
    if (yes(q[key])) query[`allowed.${key}`] = true;
  });

  if (and.length) query.$and = and;
  return query;
};

// The fields buyers may see. Seller emails and internal flags stay private.
export const PUBLIC_FIELDS = [
  'url', 'domain', 'category', 'niches', 'description',
  'price', 'linkInsertionPrice', 'da', 'pa', 'backlinks', 'dr', 'authorityScore', 'traffic', 'semrushTraffic', 'keywords',
  'trafficHistory', 'language', 'country', 'topCountries',
  'linkType', 'linkValidity', 'linksPerPost', 'googleNews', 'isPbn', 'linkKind', 'markedSponsored', 'acceptsSitewide',
  'acceptsForeignLanguage', 'allowed', 'topicPrices', 'turnaroundDays', 'sampleUrls', 'contentRules',
  'isVerified', 'isFeatured', 'seller', 'createdAt', 'updatedAt',
  'spamScore', 'metrics.source', 'metrics.updatedAt',
  'autoMetrics.dr', 'autoMetrics.drAt', 'autoMetrics.da', 'autoMetrics.pa', 'autoMetrics.dapaAt', 'autoMetrics.gpScore', 'autoMetrics.gpRank', 'autoMetrics.gpTotal',
  'autoMetrics.domainCreatedAt', 'autoMetrics.ageSource', 'autoMetrics.https', 'autoMetrics.trafficBand', 'autoMetrics.popAt', 'autoMetrics.adNetworks', 'autoMetrics.rd', 'autoMetrics.rdRelease', 'autoMetrics.rdAt', 'autoMetrics.spamScore', 'autoMetrics.spamAt', 'autoMetrics.indexable', 'gsc.connected', 'gsc.clicks', 'gsc.impressions', 'gsc.fetchedAt', 'gsc.periodTo',
  'verification.verifiedAt',
].join(' ');

// Plain JSON for the browser (ObjectIds and dates become strings).
export const toPlain = (value) => JSON.parse(JSON.stringify(value));

// Replaces each row's populated seller (SELLER_FIELDS) with what buyers may
// see: name, rating, badges and whether they are away.
export const withPublicSellers = async (rows) => {
  const rules = await getBadgeRules();
  return rows.map((l) => ({ ...l, seller: publicSeller(l.seller, rules) }));
};

export const searchListings = async (q, { page = 1, limit = 25 } = {}) => {
  const query = await buildListingQuery(q);
  const sort = parseSort(q.sort);
  const skip = (page - 1) * limit;
  const [rows, total] = await Promise.all([
    Listing.find(query).select(PUBLIC_FIELDS).populate('seller', SELLER_FIELDS).sort(sort).skip(skip).limit(limit).lean(),
    Listing.countDocuments(query),
  ]);
  return {
    listings: toPlain(await withPublicSellers(rows)),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
};

// How many live listings each niche and each country has, for the
// browse-by-niche and browse-by-country pages. A country counts a listing
// whose main country or top-3 traffic countries include it.
export const countByNicheAndCountry = () => remember('nicheCountry', 60_000, countByNicheAndCountryNow);

const countByNicheAndCountryNow = async () => {
  const live = { status: 'approved', isDeleted: { $ne: true }, linkKind: { $nin: MANUAL_KIND_KEYS } };
  const [nicheRows, countryRows] = await Promise.all([
    Listing.aggregate([{ $match: live }, { $unwind: '$niches' }, { $group: { _id: '$niches', n: { $sum: 1 } } }]),
    Listing.aggregate([
      { $match: live },
      {
        $project: {
          codes: {
            $setUnion: [
              { $cond: [{ $ifNull: ['$country', false] }, ['$country'], []] },
              { $ifNull: ['$topCountries.code', []] },
            ],
          },
        },
      },
      { $unwind: '$codes' },
      { $group: { _id: '$codes', n: { $sum: 1 } } },
    ]),
  ]);
  return {
    niches: Object.fromEntries(nicheRows.map((r) => [r._id, r.n])),
    countries: Object.fromEntries(countryRows.map((r) => [r._id, r.n])),
  };
};

// How many live listings of a list (e.g. PBN sites) each country has, by
// the site's own country. [{ code, n }], most first.
export const countByCountry = async (q) => {
  const query = await buildListingQuery(q);
  const rows = await Listing.aggregate([
    { $match: { ...query, country: { $nin: [null, ''] } } },
    { $group: { _id: '$country', n: { $sum: 1 } } },
    { $sort: { n: -1, _id: 1 } },
  ]);
  return rows.map((r) => ({ code: r._id, n: r.n }));
};

// page / limit from a plain params object (limit is one of PAGE_SIZES).
export const pagingFrom = (q) => {
  const page = Math.min(10000, Math.max(1, parseInt(q.page, 10) || 1));
  const asked = parseInt(q.limit, 10);
  const limit = PAGE_SIZES.includes(asked) ? asked : 25;
  return { page, limit };
};
