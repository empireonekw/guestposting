import Listing from '../models/Listing';
import { getDomainRatings, getDomainRating, ahrefsEnabled, ahrefsStatus, normalizeDomain, ATTRIBUTION } from './ahrefs';
import { lookupAuthority, authorityStatus } from './authority';
import { readSiteInfo } from './siteInfo';
import { lookupPopularity, popularityStatus, bandLabel } from './popularity';
import { lookupRefDomains, refDomainsStatus } from './refdomains';
import { getDapa, dapaEnabled, dapaStatus, monthlyLimit, perMinuteLimit, DAPA_REFRESH_DAYS, DapaStop } from './dapa';
import { getTaxonomy } from '../taxonomy';
import { ALL_RESTRICTED_TOPICS } from '@/data/listingOptions';

export { bandLabel };

// Free, automatic site data: DR (Ahrefs' free endpoint), GP Authority (our
// own score from Common Crawl), and what we can read from the site and the
// domain registry. Used by the seller form's URL auto-fill, new listings,
// and a refresh job. Also raises "this looks fake" flags for the admin.

export { normalizeDomain, ATTRIBUTION };

const REFRESH_DAYS = 7; // DR and GP Authority
const INFO_DAYS = 30; // home page and domain age
const DAY = 86400000;

// ---- Fake-number alarm ---------------------------------------------------

// Highest believable monthly organic traffic for a site's DR. Real sites can
// beat these, which is why this only raises a flag for a person to look at.
const TRAFFIC_CAP_BY_DR = [[10, 20000], [20, 100000], [30, 300000], [40, 1000000]];
const AUTO_FLAG_TYPES = ['suspicious'];

export const autoFlags = (listing, at = new Date()) => {
  const a = listing.autoMetrics || {};
  const s = listing.sellerReported || {};
  const claimed = (k) => (Number.isFinite(s[k]) ? s[k] : listing.metrics?.source !== 'checked' ? listing[k] : undefined);
  const out = [];
  const add = (message) => out.push({ type: 'suspicious', message, at });

  if (Number.isFinite(a.dr)) {
    const dr = claimed('dr');
    if (Number.isFinite(dr) && Math.abs(dr - a.dr) >= 10) add(`Seller said DR ${dr}; Ahrefs says DR ${Math.round(a.dr)}.`);
    const traffic = claimed('traffic');
    const cap = TRAFFIC_CAP_BY_DR.find(([limit]) => a.dr < limit)?.[1];
    if (cap && Number.isFinite(traffic) && traffic > cap) {
      add(`Claims ${traffic.toLocaleString()} monthly visitors, which is very high for a DR ${Math.round(a.dr)} site (usually under ${cap.toLocaleString()}).`);
    }
    const da = claimed('da');
    if (Number.isFinite(da) && da > a.dr + 30) add(`Claims DA ${da}, far above its Ahrefs DR of ${Math.round(a.dr)}.`);
  }
  if (a.gpAt && !Number.isFinite(a.gpScore)) {
    const dr = claimed('dr');
    const traffic = claimed('traffic');
    if ((Number.isFinite(dr) && dr >= 40) || (Number.isFinite(traffic) && traffic >= 100000)) {
      add('Not among the top 10 million sites on the web (Common Crawl), yet claims high authority or traffic.');
    }
  }
  // Free traffic band: claims of high traffic from a site that isn't among
  // the top 1 million websites in Chrome's or Tranco's lists.
  if (a.popAt && !a.trafficBand) {
    const traffic = claimed('traffic');
    if (Number.isFinite(traffic) && traffic >= 200000) add(`Claims ${traffic.toLocaleString()} monthly visitors but isn’t among the top 1 million websites (Chrome and Tranco lists).`);
  }
  if (Number.isFinite(a.externalLinks) && a.externalLinks > 80) add(`The home page links to ${a.externalLinks} other websites, which often means a link farm.`);
  if (a.restrictedTopics?.length) {
    const names = a.restrictedTopics.map((k) => ALL_RESTRICTED_TOPICS.find((t) => t.key === k)?.label || k).join(', ');
    add(`The home page talks about ${names.toLowerCase()}, which can’t be sold here.`);
  }
  if (a.indexable === false) add(`Google is told not to index the site (${a.notIndexableWhy || 'noindex'}). Links there are worth little.`);
  if (a.infoAt && a.loads === false) add(`The site did not load when we checked${a.lastError ? `: ${a.lastError}` : ''}.`);
  if (a.domainCreatedAt) {
    const months = (at - new Date(a.domainCreatedAt)) / (30.4 * DAY);
    const dr = claimed('dr');
    const traffic = claimed('traffic');
    if (months < 6 && ((Number.isFinite(dr) && dr >= 40) || (Number.isFinite(traffic) && traffic >= 50000))) {
      add(`The domain was registered only ${Math.max(1, Math.round(months))} month(s) ago, but claims high authority or traffic.`);
    }
  }
  return out;
};

// ---- Our own spam score ---------------------------------------------------

// 0–100, lower is better, from the free signals only. Each reason adds
// points; a person reads the reasons, so they are written for people.
export const ourSpamScore = (listing, at = new Date()) => {
  const a = listing.autoMetrics || {};
  const s = listing.sellerReported || {};
  const claimed = (k) => (Number.isFinite(s[k]) ? s[k] : listing[k]);
  const reasons = [];
  let score = 0;
  const add = (points, why) => { score += points; reasons.push(why); };
  if (a.indexable === false) add(30, `Google is told not to index the site (${a.notIndexableWhy || 'noindex'})`);
  if (a.infoAt && a.loads === false) add(20, 'The site didn’t load when we checked');
  else if (a.infoAt && a.https === false) add(5, 'No HTTPS');
  if (a.domainCreatedAt) {
    const months = (at - new Date(a.domainCreatedAt)) / (30.4 * DAY);
    const what = a.ageSource === 'wayback' ? 'First seen online' : 'Domain registered';
    if (months < 6) add(25, `${what} less than 6 months ago`);
    else if (months < 12) add(12, `${what} less than a year ago`);
  }
  if (a.restrictedTopics?.length) add(25, 'Home page talks about gambling, betting or CBD');
  if (Number.isFinite(a.externalLinks)) {
    if (a.externalLinks > 80) add(20, `Home page links to ${a.externalLinks} other websites`);
    else if (a.externalLinks > 40) add(8, `Home page links to ${a.externalLinks} other websites`);
  }
  if (a.rdAt) {
    if (!a.rd) add(20, 'Fewer than 3 websites link to it (Common Crawl)');
    else if (a.rd < 10) add(10, `Only ${a.rd} websites link to it (Common Crawl)`);
  }
  if (a.popAt && !a.trafficBand) {
    add(10, 'Not among the top 1 million websites');
    const t = claimed('traffic');
    if (Number.isFinite(t) && t >= 50000) add(10, `Claims ${t.toLocaleString()} monthly visitors but isn’t in the top 1 million`);
  }
  if (Number.isFinite(a.homeWords) && a.homeWords < 200 && a.loads && !a.lastError) add(8, 'Very little text on the home page');
  const da = claimed('da');
  if (Number.isFinite(da) && da >= 30 && ((a.rdAt && (a.rd || 0) < 10) || (Number.isFinite(a.dr) && a.dr < 5))) add(10, `Claims DA ${da}, but few sites link to it`);
  return { score: Math.min(100, score), reasons };
};

// Re-check the fake-number alarm after a seller changes their numbers.
export const refreshAutoFlags = (listing, at = new Date()) => {
  listing.flags = [...(listing.flags || []).filter((f) => !AUTO_FLAG_TYPES.includes(f.type)), ...autoFlags(listing, at)];
};

// The numbers that come automatically for this listing, which nobody types
// over: DR (Ahrefs) and DA, PA and spam score (DA PA Checker).
export const autoMetricKeys = (listing) => [
  ...(Number.isFinite(listing?.autoMetrics?.dr) ? ['dr'] : []),
  ...(Number.isFinite(listing?.autoMetrics?.da) ? ['da', 'pa', 'spamScore'] : []),
];

// Put fresh automatic data on a listing document (the caller saves it).
export const applySiteData = (listing, { dr, dapa, authority, info, popularity, refDomains, error }, at = new Date()) => {
  // Sites from Admin → Sheet import keep the sheet's DR, DA and spam score.
  const fromSheet = !!listing.sheet?.importedAt;
  if (dapa && !fromSheet) {
    // First DA PA Checker value: keep what the seller typed for comparison.
    ['da', 'pa'].forEach((k) => {
      if (!Number.isFinite(listing.sellerReported?.[k]) && listing[k] > 0 && listing.metrics?.source !== 'checked') {
        listing.set(`sellerReported.${k}`, listing[k]);
        if (!listing.sellerReported?.at) listing.set('sellerReported.at', at);
      }
    });
    listing.set('autoMetrics.da', dapa.da);
    listing.set('autoMetrics.pa', dapa.pa);
    listing.set('autoMetrics.mozSpam', dapa.spam);
    listing.set('autoMetrics.dapaAt', at);
    // Moz's numbers (via DA PA Checker) are the public DA, PA and spam score.
    listing.da = dapa.da;
    if (dapa.pa !== null) listing.pa = dapa.pa;
    if (dapa.spam !== null) listing.spamScore = dapa.spam;
  }
  if (dr !== undefined && dr !== null && !fromSheet) {
    // First Ahrefs value: keep what the seller typed for the comparison.
    if (!Number.isFinite(listing.sellerReported?.dr) && Number.isFinite(listing.dr) && listing.metrics?.source !== 'checked') {
      listing.set('sellerReported.dr', listing.dr);
      if (!listing.sellerReported?.at) listing.set('sellerReported.at', at);
    }
    listing.set('autoMetrics.dr', dr);
    listing.set('autoMetrics.drAt', at);
    // Ahrefs' DR is the public DR from now on.
    listing.dr = Math.round(dr);
  }
  if (authority) {
    listing.set('autoMetrics.gpScore', authority.ranked ? authority.score : null);
    listing.set('autoMetrics.gpRank', authority.ranked ? authority.rank : null);
    listing.set('autoMetrics.gpTotal', authority.total ?? null);
    listing.set('autoMetrics.gpRelease', authority.release ?? null);
    listing.set('autoMetrics.gpAt', at);
  }
  if (info) {
    listing.set('autoMetrics.loads', info.loads);
    listing.set('autoMetrics.https', info.https);
    listing.set('autoMetrics.siteTitle', info.title || null);
    listing.set('autoMetrics.siteLanguage', info.language || null);
    // Keep a known age if this check couldn't find one.
    if (info.domainCreatedAt || !listing.autoMetrics?.domainCreatedAt) {
      listing.set('autoMetrics.domainCreatedAt', info.domainCreatedAt || null);
      listing.set('autoMetrics.ageSource', info.ageSource || 'none');
    }
    listing.set('autoMetrics.infoAt', at);
    listing.set('autoMetrics.lastError', info.loads ? null : info.error || null);
    // Only replaced when the home page could be read this time.
    if (info.loads && !info.blocksBots) {
      listing.set('autoMetrics.siteDescription', info.description || null);
      listing.set('autoMetrics.countryGuess', info.country || null);
      listing.set('autoMetrics.nicheGuess', info.niches?.length ? info.niches : undefined);
      listing.set('autoMetrics.externalLinks', info.externalLinks ?? null);
      listing.set('autoMetrics.homeWords', info.homeWords ?? null);
      listing.set('autoMetrics.restrictedTopics', info.restrictedTopics?.length ? info.restrictedTopics : undefined);
      if (info.writeForUs || !listing.autoMetrics?.writeForUs) listing.set('autoMetrics.writeForUs', info.writeForUs || null);
      if (info.indexable !== null && info.indexable !== undefined) {
        listing.set('autoMetrics.indexable', info.indexable);
        listing.set('autoMetrics.notIndexableWhy', info.notIndexableWhy || null);
      }
    }
    if (info.hasAdsTxt !== undefined) {
      listing.set('autoMetrics.hasAdsTxt', !!info.hasAdsTxt);
      listing.set('autoMetrics.adNetworks', info.adNetworks?.length ? info.adNetworks : undefined);
    }
    // Fill what the seller left empty (they can still change it).
    if (!listing.niches?.length && info.niches?.length) listing.niches = info.niches.slice(0, 3);
    if (!listing.language && info.language) listing.language = info.language;
    if (!listing.country && info.country) listing.country = info.country;
    if (!listing.description && info.description) listing.description = info.description.slice(0, 1000);
  }
  if (refDomains) {
    listing.set('autoMetrics.rd', refDomains.rd ?? null);
    listing.set('autoMetrics.rdRelease', refDomains.release || null);
    listing.set('autoMetrics.rdAt', at);
  }
  if (popularity) {
    listing.set('autoMetrics.trafficBand', popularity.band || null);
    listing.set('autoMetrics.chromeBand', popularity.chromeBand || null);
    listing.set('autoMetrics.trancoRank', popularity.trancoRank || null);
    listing.set('autoMetrics.popAt', at);
  }
  if (error) listing.set('autoMetrics.lastError', String(error).slice(0, 300));
  listing.set('autoMetrics.checkedAt', at);
  const spam = ourSpamScore(listing, at);
  listing.set('autoMetrics.spamScore', spam.score);
  listing.set('autoMetrics.spamReasons', spam.reasons.length ? spam.reasons : undefined);
  listing.set('autoMetrics.spamAt', at);
  listing.flags = [...(listing.flags || []).filter((f) => !AUTO_FLAG_TYPES.includes(f.type)), ...autoFlags(listing, at)];
};

// Everything we know about one site, for the seller form's auto-fill.
export const lookupSite = async (rawUrl) => {
  const domain = normalizeDomain(rawUrl);
  if (!domain) return null;
  const authority = lookupAuthority(domain);
  const registrable = authority?.domain || domain;
  const taxonomy = await getTaxonomy().catch(() => null);
  const popularity = lookupPopularity(registrable);
  const [info, drResult] = await Promise.all([
    readSiteInfo(domain, { registrable, taxonomy }),
    ahrefsEnabled()
      ? getDomainRating(domain).then((value) => ({ value }), (error) => ({ error: error.message }))
      : Promise.resolve({ disabled: true }),
  ]);
  return {
    domain,
    dr: drResult.value ?? null,
    drError: drResult.error || null,
    drAvailable: ahrefsEnabled(),
    attribution: ATTRIBUTION,
    authority: authority ? { score: authority.score, rank: authority.rank ?? null, total: authority.total ?? null, ranked: authority.ranked } : null,
    popularity: popularity ? { band: popularity.band, label: popularity.label, chromeBand: popularity.chromeBand, trancoRank: popularity.trancoRank } : null,
    refDomains: lookupRefDomains(registrable),
    info,
  };
};

// Put fetched data on a listing and save it. The site may have been edited
// while its data was being fetched (a seller's change, a team check): then
// load the newest copy, put the data on it again and save that, so neither
// is lost. False when the listing is gone.
const saveWithData = async (listing, apply) => {
  apply(listing);
  let doc = listing;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await doc.save(); // eslint-disable-line no-await-in-loop
      return true;
    } catch (error) {
      if (attempt >= 2 || !['VersionError', 'DocumentNotFoundError'].includes(error.name)) throw error;
      doc = await Listing.findById(listing._id); // eslint-disable-line no-await-in-loop
      if (!doc) return false;
      apply(doc);
    }
  }
};

// Refresh a set of listings: DR for all of them in batches of 1000 (5 s
// apart, see ahrefs.js), GP Authority from the local index, and the home
// page / domain age for those whose details are older than INFO_DAYS.
export const refreshSiteData = async (listings, { infoLimit = 100 } = {}) => {
  if (!listings.length) return { refreshed: 0 };
  const at = new Date();
  let drMap = new Map();
  let drError = null;
  if (ahrefsEnabled()) {
    try {
      drMap = await getDomainRatings(listings.map((l) => l.domain || l.url));
    } catch (error) {
      drError = error.message;
    }
  }
  const needInfo = listings
    .filter((l) => !l.autoMetrics?.infoAt || at - new Date(l.autoMetrics.infoAt) > INFO_DAYS * DAY
      // Checked before ads.txt, niche and country were added: read again.
      || l.autoMetrics?.hasAdsTxt === undefined || l.autoMetrics?.indexable === undefined
      || l.autoMetrics?.ageSource === undefined)
    .slice(0, infoLimit);
  const infos = new Map();
  const taxonomy = await getTaxonomy().catch(() => null);
  // Five home pages at a time.
  for (let i = 0; i < needInfo.length; i += 5) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.all(needInfo.slice(i, i + 5).map(async (l) => {
      const d = normalizeDomain(l.domain || l.url);
      const auth = lookupAuthority(d);
      infos.set(String(l._id), await readSiteInfo(d, { registrable: auth?.domain || d, taxonomy }).catch(() => null));
    }));
  }
  let refreshed = 0;
  for (const l of listings) {
    const d = normalizeDomain(l.domain || l.url);
    if (!d) continue; // eslint-disable-line no-continue
    const auth = lookupAuthority(d);
    const data = {
      dr: drMap.get(d), authority: auth, popularity: lookupPopularity(auth?.domain || d), refDomains: lookupRefDomains(auth?.domain || d), info: infos.get(String(l._id)), error: drError,
    };
    const apply = (doc) => {
      const hadNiches = !!doc.niches?.length;
      applySiteData(doc, data, at);
      // A suggested niche also names the old single category.
      if (!hadNiches && doc.niches?.length && !doc.category && taxonomy) {
        const all = taxonomy.niches.flatMap((n) => [n, ...n.children]);
        doc.category = all.find((n) => n.slug === doc.niches[0])?.name;
      }
    };
    // eslint-disable-next-line no-await-in-loop
    if (await saveWithData(l, apply)) refreshed += 1;
  }
  return { refreshed, withDr: drMap.size, withInfo: infos.size, drError };
};

// ---- DA, PA and spam score (DA PA Checker, paid per site) -----------------

const startOfMonth = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };
const dapaDue = () => ({ $or: [{ 'autoMetrics.dapaAt': { $exists: false } }, { 'autoMetrics.dapaAt': null }, { 'autoMetrics.dapaAt': { $lt: new Date(Date.now() - DAPA_REFRESH_DAYS * DAY) } }] });

// Credits left this month: each site looked up this month used one.
export const dapaCreditsLeft = async () => {
  const used = await Listing.countDocuments({ 'autoMetrics.dapaAt': { $gte: startOfMonth() } });
  return { used, left: Math.max(0, monthlyLimit() - used), limit: monthlyLimit() };
};

// Looks up DA, PA and spam score for the given listings that need it (never
// looked up, or longer ago than DAPA_REFRESH_DAYS), within this month's
// credits, saving each batch as it arrives. `max` caps how many.
export const refreshDapa = async (listings, { max = Infinity } = {}) => {
  if (!dapaEnabled() || !listings.length) return { looked: 0, saved: 0 };
  const cutoff = Date.now() - DAPA_REFRESH_DAYS * DAY;
  const due = listings.filter((l) => !l.sheet?.importedAt).filter((l) => !l.autoMetrics?.dapaAt || new Date(l.autoMetrics.dapaAt).getTime() < cutoff);
  const { left } = await dapaCreditsLeft();
  const take = due.slice(0, Math.min(left, max));
  if (!take.length) return { looked: 0, saved: 0, noCredits: due.length > 0 && left === 0 };
  const byDomain = new Map();
  take.forEach((l) => {
    const d = normalizeDomain(l.domain || l.url);
    if (d) byDomain.set(d, [...(byDomain.get(d) || []), l]);
  });
  let saved = 0;
  let error = null;
  try {
    await getDapa([...byDomain.keys()], {
      onBatch: async (batch) => {
        const at = new Date();
        for (const [d, dapa] of batch) {
          for (const l of byDomain.get(d) || []) {
            // eslint-disable-next-line no-await-in-loop
            if (await saveWithData(l, (doc) => applySiteData(doc, { dapa }, at))) saved += 1;
          }
        }
      },
    });
  } catch (e) {
    error = e.message;
    if (!(e instanceof DapaStop)) console.error('[sitedata] DA PA Checker:', e.message);
  }
  return { looked: take.length, saved, error };
};

// The scheduled job for DA, PA and spam score. Short runs (about 20 minutes
// of lookups at the plan's per-minute speed) so other jobs aren't held up.
export const refreshDueDapa = async () => {
  if (!dapaEnabled()) return 'off (add DAPA_API_KEY to .env)';
  const max = perMinuteLimit() * 20;
  const due = await Listing.find({
    isDeleted: { $ne: true },
    status: { $in: ['approved', 'pending', 'changes_requested'] },
    'sheet.importedAt': { $exists: false },
    ...dapaDue(),
  }).sort({ 'autoMetrics.dapaAt': 1, createdAt: 1 }).limit(max);
  const r = await refreshDapa(due, { max });
  const credits = await dapaCreditsLeft();
  return `${r.saved} site(s) got DA/PA/spam score · ${credits.left.toLocaleString()} of ${credits.limit.toLocaleString()} credits left this month${r.noCredits ? ' · out of credits, waiting for next month' : ''}${r.error ? ` · ${r.error}` : ''}`;
};

// The scheduled job: listings whose automatic data is oldest, up to 5000 per
// run (= at most 5 Ahrefs requests, sent 5 seconds apart).
export const refreshDueSiteData = async ({ batch = 5000 } = {}) => {
  const cutoff = new Date(Date.now() - REFRESH_DAYS * DAY);
  const due = await Listing.find({
    isDeleted: { $ne: true },
    status: { $in: ['approved', 'pending', 'changes_requested'] },
    $or: [{ 'autoMetrics.checkedAt': { $exists: false } }, { 'autoMetrics.checkedAt': null }, { 'autoMetrics.checkedAt': { $lt: cutoff } }, { 'autoMetrics.popAt': { $exists: false } }, { 'autoMetrics.spamAt': { $exists: false } }, { 'autoMetrics.ageSource': { $exists: false } }],
  }).sort({ 'autoMetrics.checkedAt': 1 }).limit(batch);
  const r = await refreshSiteData(due);
  return `${r.refreshed} listing(s) refreshed · DR for ${r.withDr || 0} · site details for ${r.withInfo || 0}${r.drError ? ` · Ahrefs error: ${r.drError}` : ''}`;
};

// After a seller adds sites, fetch their data without making them wait.
export const refreshInBackground = (ids) => {
  const list = Array.isArray(ids) ? ids : [ids];
  Listing.find({ _id: { $in: list } })
    .then((docs) => refreshSiteData(docs, { infoLimit: 1000 }))
    // DA, PA and spam score after the free data, on the newest copies.
    .then(() => (dapaEnabled() ? Listing.find({ _id: { $in: list } }).then((docs) => refreshDapa(docs)) : null))
    .catch((error) => console.error('[sitedata] refresh failed:', error.message));
};

export const siteDataStatus = async () => ({ dapa: { ...dapaStatus(), ...(dapaEnabled() ? await dapaCreditsLeft() : {}) }, ahrefs: ahrefsStatus(), authority: authorityStatus(), popularity: popularityStatus(), refDomains: refDomainsStatus() });
