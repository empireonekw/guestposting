import Listing from './models/Listing';
import Setting from './models/Setting';
import logActivity from './logger';
import { getTaxonomy } from './taxonomy';
import { buildNicheMatcher } from './sheetNiches';
import { normalizeDomain, refreshInBackground } from './sitedata';
import { ValidationError } from './validate';
import { BLOCKED_NICHES } from '@/data/listingOptions';

// Admin → Sheet import: the owner keeps a Google Sheet of our own websites
// (domain, niche categories, DR, DA, spam score) and adds rows daily. The
// "Import from sheet" button reads it and:
//  - adds new domains as live listings owned by the admin who imports,
//  - updates DR, DA, spam score and niches of sites it added before,
//  - skips domains a seller already lists, and CBD / gambling sites.
// The sheet's DR, DA and spam score are the public numbers for these sites:
// the automatic Ahrefs / DA PA Checker lookups leave them alone. Other sheet
// columns (Google / SEMrush / AI indexing) are ignored.

const KEY = 'sheetImport';
const DEFAULT_URL = 'https://docs.google.com/spreadsheets/d/1vXpp9nKTt-zGM1z1hvxDOmFvqeKFVkXXhtlc2T6KniI/edit?gid=2078031557#gid=2078031557';
const RESTRICTED = /\b(cbd|cannabis|marijuana|weed|casino|gambling|betting|poker)\b/i;

const state = globalThis.__lrSheetImport || (globalThis.__lrSheetImport = { running: false });

// A Google Sheets link -> its CSV download address (that tab only).
export const csvUrlOf = (link) => {
  let u;
  try {
    u = new URL(String(link || '').trim());
  } catch {
    throw new ValidationError('Paste the Google Sheet link', 'url');
  }
  const id = u.hostname === 'docs.google.com' && u.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/)?.[1];
  if (!id) throw new ValidationError('That isn’t a Google Sheets link (docs.google.com/spreadsheets/…)', 'url');
  const gid = (u.hash.match(/gid=(\d+)/) || u.search.match(/gid=(\d+)/))?.[1];
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
};

// RFC 4180 CSV (quoted fields, "" escapes, line breaks inside quotes).
export const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
};

const num = (v, max) => {
  const n = Number(String(v ?? '').replace(/[%,$\s]/g, ''));
  return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.round(n)) : undefined;
};

// Which column holds what, by header name.
const findColumns = (header) => {
  const h = header.map((x) => String(x).trim().toLowerCase());
  const col = (test) => h.findIndex(test);
  const c = {
    // "Domain" first: a "Site #" column holds row numbers, not sites.
    domain: [/^domain( name)?$/, /^(website|url|site url)$/, /^domain\b/].map((re) => col((x) => re.test(x))).find((i) => i >= 0) ?? -1,
    niches: col((x) => /niche|categor/.test(x)),
    dr: col((x) => /\bdr\b|domain rating/.test(x)),
    da: col((x) => /\bda\b|domain authority/.test(x)),
    spam: col((x) => /spam/.test(x)),
    price: col((x) => /price|cost/.test(x)),
  };
  if (c.domain < 0) throw new ValidationError('The sheet needs a "Domain" column', 'url');
  return c;
};

const fetchSheet = async (link) => {
  const res = await fetch(csvUrlOf(link), { redirect: 'follow', signal: AbortSignal.timeout(30_000) });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !type.includes('text/csv')) {
    throw new ValidationError('Couldn’t read the sheet. In Google Sheets, Share → General access → “Anyone with the link” (Viewer).', 'url');
  }
  const text = await res.text();
  if (text.length > 20_000_000) throw new ValidationError('The sheet is too big', 'url');
  return parseCsv(text);
};

export const getSheetSettings = async () => {
  const doc = await Setting.findOne({ key: KEY }).lean();
  const v = doc?.value || {};
  const total = await Listing.countDocuments({ 'sheet.importedAt': { $exists: true }, isDeleted: { $ne: true } });
  return { url: v.url || DEFAULT_URL, price: v.price ?? null, priceAll: !!v.priceAll, lastRun: v.lastRun || null, total, running: state.running };
};

const sameList = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i]);

// Read the sheet and work out what changes. With `apply`, save them.
export const runSheetImport = async ({ url, price, priceAll = false, apply = false, user }) => {
  const link = String(url || DEFAULT_URL).trim();
  const defaultPrice = price === '' || price === null || price === undefined ? undefined : Number(price);
  if (defaultPrice !== undefined && !(defaultPrice > 0 && defaultPrice <= 100000)) {
    throw new ValidationError('Price must be a number above 0', 'price');
  }
  if (apply && state.running) throw new ValidationError('An import is already running. Try again in a minute.', 'url');

  const rows = await fetchSheet(link);
  if (rows.length < 2) throw new ValidationError('The sheet is empty', 'url');
  const cols = findColumns(rows[0]);
  const taxonomy = await getTaxonomy();
  const matcher = buildNicheMatcher(taxonomy, BLOCKED_NICHES);

  const sites = [];
  const skipped = [];
  const seen = new Set();
  let rowCount = 0;
  rows.slice(1).forEach((r, i) => {
    const raw = String(r[cols.domain] || '').trim();
    if (!raw) return;
    rowCount += 1;
    const line = i + 2;
    const domain = normalizeDomain(raw);
    if (!domain) { skipped.push({ line, domain: raw, why: 'Not a valid domain' }); return; }
    if (seen.has(domain)) { skipped.push({ line, domain, why: 'Listed twice in the sheet' }); return; }
    seen.add(domain);
    const cell = cols.niches >= 0 ? r[cols.niches] : '';
    if (RESTRICTED.test(cell) || RESTRICTED.test(domain.replace(/[.-]/g, ' '))) {
      skipped.push({ line, domain, why: 'CBD, cannabis or gambling sites can’t be sold here' });
      return;
    }
    const m = matcher.match(cell);
    sites.push({
      line,
      domain,
      niches: m.niches,
      categories: m.categories.slice(0, 10),
      unmatched: m.unmatched,
      dr: cols.dr >= 0 ? num(r[cols.dr], 100) : undefined,
      da: cols.da >= 0 ? num(r[cols.da], 100) : undefined,
      spamScore: cols.spam >= 0 ? num(r[cols.spam], 100) : undefined,
      price: cols.price >= 0 ? num(r[cols.price], 100000) : undefined,
    });
  });

  const existing = await Listing.find({ domain: { $in: sites.map((s) => s.domain) }, isDeleted: { $ne: true } })
    .select('domain seller sheet dr da spamScore niches status price')
    .lean();
  const byDomain = new Map();
  existing.forEach((l) => {
    // Our sheet copy wins over a seller's listing of the same domain.
    if (!byDomain.has(l.domain) || l.sheet?.importedAt) byDomain.set(l.domain, l);
  });

  const now = new Date();
  const toAdd = [];
  const toUpdate = [];
  let unchanged = 0;
  sites.forEach((s) => {
    const l = byDomain.get(s.domain);
    if (l && !l.sheet?.importedAt) {
      skipped.push({ line: s.line, domain: s.domain, why: 'A seller already lists this website' });
      return;
    }
    if (l) {
      const set = {};
      ['dr', 'da', 'spamScore'].forEach((k) => { if (s[k] !== undefined && s[k] !== l[k]) set[k] = s[k]; });
      // A Price column always counts; the price box only with "all sites".
      const newPrice = s.price || (priceAll ? defaultPrice : undefined);
      if (newPrice && newPrice !== l.price) set.price = newPrice;
      if (!sameList(s.niches, l.niches || [])) {
        set.niches = s.niches;
        set.category = matcher.nameOf(s.niches[0]);
      }
      if (Object.keys(set).length) toUpdate.push({ s, l, set });
      else unchanged += 1;
      return;
    }
    toAdd.push({ s, price: s.price || defaultPrice || null });
  });

  const inSheet = new Set(sites.map((s) => s.domain));
  const notInSheet = await Listing.countDocuments({ 'sheet.importedAt': { $exists: true }, isDeleted: { $ne: true }, domain: { $nin: [...inSheet] } });
  const unmatched = new Map();
  sites.forEach((s) => s.unmatched.forEach((c) => unmatched.set(c, (unmatched.get(c) || 0) + 1)));

  const summary = {
    at: now,
    rows: rowCount,
    added: toAdd.length,
    updated: toUpdate.length,
    unchanged,
    skipped: skipped.length,
    notInSheet,
    applied: apply,
    needPrice: toAdd.filter((a) => !a.price).length,
  };
  const preview = {
    summary,
    newSites: toAdd.slice(0, 300).map(({ s, price: p }) => ({ domain: s.domain, niches: s.niches.map(matcher.nameOf), categories: s.categories, dr: s.dr, da: s.da, spamScore: s.spamScore, price: p })),
    changes: toUpdate.slice(0, 300).map(({ s, set }) => ({ domain: s.domain, fields: Object.keys(set).filter((k) => k !== 'category') })),
    skipped: skipped.slice(0, 300),
    unmatched: [...unmatched].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, sites]) => ({ name, sites })),
  };
  if (!apply) return preview;
  if (summary.needPrice) throw new ValidationError(`${summary.needPrice} new site(s) have no price. Enter a price first.`, 'price');
  if (priceAll && !defaultPrice) throw new ValidationError('Enter the price to set on all sites', 'price');

  state.running = true;
  try {
    let insertedIds = [];
    if (toAdd.length) {
      const docs = toAdd.map(({ s, price: p }) => ({
        seller: user.id,
        url: `https://${s.domain}`,
        domain: s.domain,
        niches: s.niches,
        category: matcher.nameOf(s.niches[0]),
        price: p,
        dr: s.dr ?? 0,
        da: s.da ?? 0,
        ...(s.spamScore !== undefined ? { spamScore: s.spamScore } : {}),
        status: 'approved',
        approvedAt: now,
        metrics: { source: 'checked', updatedAt: now, checkedBy: user.id },
        sheet: { importedAt: now, syncedAt: now, categories: s.categories },
      }));
      for (let i = 0; i < docs.length; i += 500) {
        // eslint-disable-next-line no-await-in-loop
        const inserted = await Listing.insertMany(docs.slice(i, i + 500), { ordered: false });
        insertedIds = insertedIds.concat(inserted.map((d) => d._id));
      }
    }
    if (toUpdate.length) {
      await Listing.bulkWrite(toUpdate.map(({ s, l, set }) => ({
        updateOne: {
          filter: { _id: l._id },
          update: { $set: { ...set, 'sheet.syncedAt': now, 'sheet.categories': s.categories, 'metrics.updatedAt': now } },
        },
      })));
    }
    // Free site details (age, indexable, language…) in the background.
    if (insertedIds.length) refreshInBackground(insertedIds);
    await Setting.updateOne(
      { key: KEY },
      { $set: { 'value.url': link, ...(defaultPrice ? { 'value.price': defaultPrice } : {}), 'value.priceAll': !!priceAll, 'value.lastRun': summary, updatedBy: user.id } },
      { upsert: true },
    );
    await logActivity(user.id, 'SHEET_IMPORT', null, `Sheet import: ${summary.added} added, ${summary.updated} updated, ${summary.skipped} skipped`);
    return preview;
  } finally {
    state.running = false;
  }
};

// Save the link and default price without importing.
export const saveSheetSettings = async ({ url, price, priceAll, user }) => {
  csvUrlOf(url);
  const p = price === '' || price === null || price === undefined ? null : Number(price);
  if (p !== null && !(p > 0 && p <= 100000)) throw new ValidationError('Price must be a number above 0', 'price');
  await Setting.updateOne({ key: KEY }, { $set: { 'value.url': String(url).trim(), 'value.price': p, 'value.priceAll': !!priceAll, updatedBy: user.id } }, { upsert: true });
};
