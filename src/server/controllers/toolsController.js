import Listing from '../models/Listing';
import { json, readBody, serverError } from '../http';
import { str, url as urlField } from '../validate';
import { checkLink } from '../linkCheck';
import { rateLimit, clientIp, firstLimited, MINUTE, HOUR } from '../rateLimit';
import { hiddenSellerIds } from '../listingSearch';
import { lookupAuthority, authorityStatus } from '../sitedata/authority';
import { domainAge } from '../sitedata/siteInfo';

// Free tools (Module 6): the bulk domain checker. Anyone can paste a list
// of domains and see which are on the marketplace and from what price.

export const MAX_DOMAINS = 500;

// "https://www.Example.com/blog?x" -> "example.com"; null if it isn't a domain.
export const toDomain = (raw) => {
  let text = String(raw || '').trim().toLowerCase();
  if (!text) return null;
  text = text.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^\/\//, '');
  text = text.split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '');
  if (text.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(text)) return null;
  return text;
};

// POST /api/tools/domain-check { domains: "one per line or comma-separated" }
export const checkDomains = async (request) => {
  try {
    const ip = clientIp(request);
    const limited = firstLimited(
      rateLimit('domain-check', ip, { limit: 20, windowMs: 10 * MINUTE }),
      rateLimit('domain-check-hour', ip, { limit: 60, windowMs: HOUR }),
    );
    if (limited) return limited;
    const body = await readBody(request);
    const text = str(body.domains, 'domains', 'Domains', { max: 60000 });
    const entries = text.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
    if (!entries.length) return json({ message: 'Paste at least one domain', field: 'domains' }, 400);

    const rows = [];
    const seen = new Set();
    for (const input of entries) {
      const domain = toDomain(input);
      const key = domain || `invalid:${input}`;
      if (seen.has(key)) continue; // eslint-disable-line no-continue
      seen.add(key);
      rows.push({ input: input.slice(0, 200), domain });
      if (rows.length > MAX_DOMAINS) break;
    }
    if (rows.length > MAX_DOMAINS) {
      return json({ message: `Check at most ${MAX_DOMAINS} domains at a time`, field: 'domains' }, 400);
    }

    const domains = rows.map((r) => r.domain).filter(Boolean);
    const hidden = await hiddenSellerIds();
    const listings = await Listing.find({
      domain: { $in: domains },
      status: 'approved',
      isDeleted: { $ne: true },
      ...(hidden.length ? { seller: { $nin: hidden } } : {}),
    })
      .select('domain price dr da traffic isVerified googleNews linkType')
      .sort({ isVerified: -1, price: 1 })
      .lean();

    // The cheapest offer per domain (verified sellers first on equal price).
    const best = new Map();
    const offers = new Map();
    listings.forEach((l) => {
      offers.set(l.domain, (offers.get(l.domain) || 0) + 1);
      const cur = best.get(l.domain);
      if (!cur || l.price < cur.price) best.set(l.domain, l);
    });

    const results = rows.map((r) => {
      if (!r.domain) return { input: r.input, domain: null, valid: false, listed: false };
      const l = best.get(r.domain);
      if (!l) return { input: r.input, domain: r.domain, valid: true, listed: false };
      return {
        input: r.input,
        domain: r.domain,
        valid: true,
        listed: true,
        listingId: String(l._id),
        offers: offers.get(r.domain),
        price: l.price,
        dr: l.dr,
        da: l.da,
        traffic: l.traffic,
        verified: !!l.isVerified,
        googleNews: !!l.googleNews,
        linkType: l.linkType,
      };
    });
    return json({
      results,
      counts: {
        checked: results.length,
        listed: results.filter((r) => r.listed).length,
        invalid: results.filter((r) => !r.valid).length,
      },
    });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/tools/authority { domains }: the free website authority checker
// (Module 12). GP Authority is our own 0–100 score from Common Crawl's open
// web graph (not Moz DA or Ahrefs DR), plus the domain's age. Sites listed
// with us also show their checked DR and DA.
export const MAX_AUTHORITY = 20;
export const checkAuthority = async (request) => {
  try {
    const ip = clientIp(request);
    const limited = firstLimited(
      rateLimit('authority-check', ip, { limit: 10, windowMs: 10 * MINUTE }),
      rateLimit('authority-check-hour', ip, { limit: 30, windowMs: HOUR }),
    );
    if (limited) return limited;
    const body = await readBody(request);
    const text = str(body.domains, 'domains', 'Domains', { max: 5000 });
    const domains = [...new Set(text.split(/[\s,;]+/).map(toDomain).filter(Boolean))];
    if (!domains.length) return json({ message: 'Enter at least one domain, like example.com', field: 'domains' }, 400);
    if (domains.length > MAX_AUTHORITY) return json({ message: `Check at most ${MAX_AUTHORITY} domains at a time`, field: 'domains' }, 400);

    const hidden = await hiddenSellerIds();
    const listings = await Listing.find({
      domain: { $in: domains }, status: 'approved', isDeleted: { $ne: true }, ...(hidden.length ? { seller: { $nin: hidden } } : {}),
    }).select('domain price dr da').sort({ price: 1 }).lean();
    const listed = new Map();
    listings.forEach((l) => { if (!listed.has(l.domain)) listed.set(l.domain, l); });

    const ready = authorityStatus().ready;
    const results = await Promise.all(domains.map(async (domain) => {
      const a = ready ? lookupAuthority(domain) : null;
      const age = await domainAge(domain);
      const l = listed.get(domain);
      return {
        domain,
        gpScore: a?.score ?? null,
        ranked: !!a?.ranked,
        rank: a?.rank || null,
        total: a?.total || null,
        ageYears: age?.years ?? null,
        registeredAt: age?.createdAt || null,
        listed: !!l,
        ...(l ? { listingId: String(l._id), price: l.price, dr: l.dr || null, da: l.da || null } : {}),
      };
    }));
    return json({ results, indexReady: ready });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/tools/link-check { pageUrl, targetUrl, anchorText? }: the free
// dofollow link checker (Module 12). Opens the page (public addresses only,
// see safeFetch) and reports whether it links to the target, and how.
export const checkBacklink = async (request) => {
  try {
    const ip = clientIp(request);
    const limited = firstLimited(
      rateLimit('link-check-tool', ip, { limit: 10, windowMs: 10 * MINUTE }),
      rateLimit('link-check-tool-hour', ip, { limit: 30, windowMs: HOUR }),
    );
    if (limited) return limited;
    const body = await readBody(request);
    const pageUrl = urlField(body.pageUrl, 'pageUrl', 'Page address');
    const targetUrl = urlField(body.targetUrl, 'targetUrl', 'Your link');
    const anchorText = str(body.anchorText, 'anchorText', 'Anchor text', { required: false, max: 200 });
    const host = new URL(pageUrl).hostname.toLowerCase().replace(/^www\./, '');
    const r = await checkLink({ liveLink: pageUrl, targetUrl, anchorText, domain: host, expectDofollow: true });
    return json({
      verdict: r.verdict,
      problems: r.problems,
      linkFound: !!r.linkFound,
      dofollow: r.dofollow,
      rel: r.rel || '',
      anchor: r.anchor || '',
      noindex: !!r.noindex,
      httpStatus: r.httpStatus,
      error: r.error,
    });
  } catch (error) {
    return serverError(error);
  }
};
