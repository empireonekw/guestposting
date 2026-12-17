import Listing from './models/Listing';
import Setting from './models/Setting';
import logActivity from './logger';
import { getTaxonomy } from './taxonomy';
import { buildNicheMatcher } from './sheetNiches';
import { normalizeDomain, refreshInBackground } from './sitedata';
import { ValidationError } from './validate';
import { kindOfTabName } from '@/data/linkKinds';
import { BLOCKED_NICHES } from '@/data/listingOptions';

// Admin → Sheet import: the owner keeps a Google spreadsheet of our own
// websites, one tab per group (".COM", "Germany .DE", "UK .CO.UK"…), each
// with Domain, Domain Niche Categories, DR, DA and Spam Score, and adds rows
// daily. The admin picks the tabs and presses "Import now", which:
//  - adds new domains as live listings owned by the admin who imports,
//  - updates DR, DA, spam score, niches (and price, if asked) of sites it
//    added before,
//  - skips domains a seller already lists.
// Casino, betting and CBD sites are imported too, marked as accepting that
// topic.
// The sheet's DR, DA and spam score are the public numbers for these sites:
// the automatic Ahrefs / DA PA Checker lookups leave them alone. Other
// columns (Google / SEMrush / AI indexing, Majestic TF) are ignored.
// A whole spreadsheet is ~40 tabs and 10,000+ sites, so it runs in the
// background and the page asks how far it got.

const KEY = 'sheetImport';
const DEFAULT_URL = 'https://docs.google.com/spreadsheets/d/1vXpp9nKTt-zGM1z1hvxDOmFvqeKFVkXXhtlc2T6KniI/edit';
// Topics a site accepts, read from its categories, domain and tab name.
const TOPIC_WORDS = {
  casino: /\b(casino|casinos|gambling|slots?|poker|igaming|roulette|jackpot)\b|\.casino$|\.poker$/i,
  sports: /\b(betting|bookmakers?|sportsbook|bet)\b|\.bet$/i,
  cbd: /\b(cbd|cannabis|marijuana|hemp|dispensary|thc|vape|vaping)\b/i,
};
const topicsOf = (...texts) => Object.keys(TOPIC_WORDS).filter((k) => texts.some((t) => TOPIC_WORDS[k].test(t)));
// Background refresh of free site details right away only for small imports;
// the scheduled job picks up the rest.
const REFRESH_NOW_MAX = 1000;
const DAY = 86400000;

const job = globalThis.__lrSheetImport || (globalThis.__lrSheetImport = { running: false });

export const sheetIdOf = (link) => {
  let u;
  try {
    u = new URL(String(link || '').trim());
  } catch {
    throw new ValidationError('Paste the Google Sheet link', 'url');
  }
  const id = u.hostname === 'docs.google.com' && u.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/)?.[1];
  if (!id) throw new ValidationError('That isn’t a Google Sheets link (docs.google.com/spreadsheets/…)', 'url');
  return id;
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
  const s = String(v ?? '').replace(/[%,$\s]/g, '');
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.round(n)) : undefined;
};

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Google answers too many quick downloads with an HTML page: wait and retry.
const fetchText = async (url, { csv = false } = {}) => {
  let last = '';
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt) await sleep(2000 * attempt); // eslint-disable-line no-await-in-loop
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30_000) }); // eslint-disable-line no-await-in-loop
      const type = res.headers.get('content-type') || '';
      if (res.ok && (!csv || type.includes('text/csv'))) {
        const text = await res.text(); // eslint-disable-line no-await-in-loop
        if (text.length > 20_000_000) throw new ValidationError('A sheet tab is too big', 'url');
        return text;
      }
      last = `HTTP ${res.status}`;
      if (res.status === 404) break;
    } catch (error) {
      if (error instanceof ValidationError) throw error;
      last = error.message;
    }
  }
  throw new ValidationError(`Couldn’t read the sheet (${last}). In Google Sheets, Share → General access → “Anyone with the link” (Viewer).`, 'url');
};

const unescapeJs = (s) => s
  .replace(/\\x([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/\\u([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/\\(.)/g, '$1');

// Profile, forum, Web 2.0 and comment tabs hold manual link building sites.
const kindOf = (name) => (kindOfTabName(name) ? 'manual' : 'sites');

// Every tab of the spreadsheet: [{ gid, name, kind }].
export const listTabs = async (link) => {
  const id = sheetIdOf(link);
  const html = await fetchText(`https://docs.google.com/spreadsheets/d/${id}/htmlview`);
  const tabs = [];
  const seen = new Set();
  for (const m of html.matchAll(/\{name: "((?:[^"\\]|\\.)*)", pageUrl: "[^"]*?gid=(\d+)/g)) {
    if (!seen.has(m[2])) {
      seen.add(m[2]);
      const name = unescapeJs(m[1]).trim();
      tabs.push({ gid: m[2], name, kind: kindOf(name), linkKind: kindOfTabName(name) || 'guest_post' });
    }
  }
  if (!tabs.length) {
    // Couldn't read the tab list: fall back to the tab in the link.
    const gid = String(link).match(/gid=(\d+)/)?.[1] || '0';
    tabs.push({ gid, name: 'Sheet', kind: 'sites', linkKind: 'guest_post' });
  }
  return tabs;
};

// Which column holds what. Headers first; a blank "Domain" header is found
// by its values looking like domains.
const findColumns = (rows) => {
  const h = rows[0].map((x) => String(x).trim().toLowerCase());
  const col = (test) => h.findIndex(test);
  const c = {
    // "Domain" first: a "Site #" column holds row numbers, not sites.
    domain: [/^domain( name)?$/, /^(website|url|site url)$/, /^domain\b(?!.*(niche|categor))/].map((re) => col((x) => re.test(x))).find((i) => i >= 0) ?? -1,
    niches: col((x) => /niche|categor/.test(x)),
    dr: col((x) => /\bdr\b|domain rating/.test(x)),
    da: col((x) => /\bda\b|domain authority/.test(x)),
    spam: col((x) => /spam/.test(x)),
    price: col((x) => /price|cost/.test(x)),
  };
  if (c.domain < 0) {
    const sample = rows.slice(1, 60);
    let best = { i: -1, hits: 0 };
    for (let i = 0; i < h.length; i += 1) {
      const hits = sample.filter((r) => /\.[a-z]{2,}$/i.test(String(r[i] || '').trim()) && normalizeDomain(r[i])).length;
      if (hits > best.hits) best = { i, hits };
    }
    if (best.hits >= Math.max(1, sample.filter((r) => r.some((x) => String(x).trim())).length / 2)) c.domain = best.i;
  }
  return c;
};

// ".de" -> "de", ".co.uk" -> "gb", when it's a country we list.
// Country endings used worldwide as generic names say nothing about the site.
const GENERIC_CCTLD = new Set(['co', 'io', 'ai', 'me', 'tv', 'cc', 'ws', 'fm', 'gg', 'ly', 'to', 'la', 'nu', 'sh', 'ac', 'vc', 'gd', 'am', 'im', 'so', 'st', 'tk', 'ml', 'ga', 'cf', 'gq', 'pw', 'cx']);
const countryOf = (domain, codes) => {
  let tld = domain.split('.').pop();
  if (tld === 'uk') tld = 'gb';
  return tld.length === 2 && !GENERIC_CCTLD.has(tld) && codes.has(tld) ? tld : undefined;
};

export const getSheetSettings = async () => {
  const doc = await Setting.findOne({ key: KEY }).lean();
  const v = doc?.value || {};
  const total = await Listing.countDocuments({ 'sheet.importedAt': { $exists: true }, isDeleted: { $ne: true } });
  return {
    url: v.url || DEFAULT_URL,
    price: v.price ?? null,
    manualPrice: v.manualPrice ?? null,
    priceAll: !!v.priceAll,
    tabs: Array.isArray(v.tabs) ? v.tabs : null,
    lastRun: v.lastRun || null,
    total,
    job: jobState(),
  };
};

const sameList = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i]);

const readPrice = (price, field = 'price') => {
  if (price === '' || price === null || price === undefined) return undefined;
  const p = Number(price);
  if (!(p > 0 && p <= 100000)) throw new ValidationError('Price must be a number above 0', field);
  return p;
};

// Read the chosen tabs and work out what changes. With `apply`, save them.
export const runSheetImport = async ({ url, tabs: chosen, price, manualPrice, priceAll = false, apply = false, user, onProgress = () => {} }) => {
  const link = String(url || DEFAULT_URL).trim();
  const id = sheetIdOf(link);
  const guestPrice = readPrice(price);
  // Manual links (profile, forum…) are sold per link, usually far cheaper.
  const linkPrice = readPrice(manualPrice, 'manualPrice') ?? guestPrice;
  const priceFor = (kind) => (kind === 'guest_post' ? guestPrice : linkPrice);
  const defaultPrice = guestPrice;
  if (apply && priceAll && !defaultPrice) throw new ValidationError('Enter the price to set on all sites', 'price');

  const allTabs = await listTabs(link);
  const wanted = Array.isArray(chosen) && chosen.length ? new Set(chosen.map(String)) : null;
  const tabs = allTabs.filter((t) => (wanted ? wanted.has(t.gid) : true));
  if (!tabs.length) throw new ValidationError('Choose at least one tab', 'tabs');

  const taxonomy = await getTaxonomy();
  const matcher = buildNicheMatcher(taxonomy, BLOCKED_NICHES);
  const codes = new Set((taxonomy.countries || []).map((c) => c.code));

  const sites = [];
  const skipped = [];
  const seen = new Map(); // "kind:domain" -> tab name (one site can be a guest post and a forum link)
  const perTab = [];
  let rowCount = 0;
  let duplicates = 0;
  for (let t = 0; t < tabs.length; t += 1) {
    const tab = tabs[t];
    onProgress({ step: 'read', tab: tab.name, done: t, total: tabs.length });
    // eslint-disable-next-line no-await-in-loop
    const rows = parseCsv(await fetchText(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${tab.gid}`, { csv: true }));
    const stats = { gid: tab.gid, name: tab.name, rows: 0, sites: 0, skipped: 0, duplicates: 0 };
    perTab.push(stats);
    const cols = rows.length > 1 ? findColumns(rows) : { domain: -1 };
    if (cols.domain < 0) { stats.note = 'No Domain column: not a site list'; continue; } // eslint-disable-line no-continue
    rows.slice(1).forEach((r, i) => {
      const raw = String(r[cols.domain] || '').trim();
      if (!raw) return;
      rowCount += 1;
      stats.rows += 1;
      const line = i + 2;
      const skip = (domain, why) => { skipped.push({ tab: tab.name, line, domain, why }); stats.skipped += 1; };
      const domain = normalizeDomain(raw);
      if (!domain) { skip(raw, 'Not a valid domain'); return; }
      const key = `${tab.linkKind}:${domain}`;
      if (seen.has(key)) { duplicates += 1; stats.duplicates += 1; return; }
      seen.set(key, tab.name);
      const cell = cols.niches >= 0 ? r[cols.niches] : '';
      const m = matcher.match(cell);
      stats.sites += 1;
      sites.push({
        tab: tab.name,
        line,
        domain,
        linkKind: tab.linkKind,
        niches: m.niches,
        categories: m.categories.slice(0, 10),
        unmatched: m.unmatched,
        country: countryOf(domain, codes),
        topics: topicsOf(cell, domain, tab.name),
        dr: cols.dr >= 0 ? num(r[cols.dr], 100) : undefined,
        da: cols.da >= 0 ? num(r[cols.da], 100) : undefined,
        spamScore: cols.spam >= 0 ? num(r[cols.spam], 100) : undefined,
        price: cols.price >= 0 ? num(r[cols.price], 100000) : undefined,
      });
    });
    if (t < tabs.length - 1) await sleep(600); // eslint-disable-line no-await-in-loop
  }

  onProgress({ step: 'compare', done: tabs.length, total: tabs.length });
  const byDomain = new Map();
  for (let i = 0; i < sites.length; i += 2000) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await Listing.find({ domain: { $in: sites.slice(i, i + 2000).map((s) => s.domain) }, isDeleted: { $ne: true } })
      .select('domain seller sheet dr da spamScore niches status price country allowed linkKind isPbn')
      .lean();
    existing.forEach((l) => {
      // Our sheet copy wins over a seller's listing of the same domain.
      const key = `${l.linkKind || 'guest_post'}:${l.domain}`;
      if (!byDomain.has(key) || l.sheet?.importedAt) byDomain.set(key, l);
    });
  }

  const now = new Date();
  const toAdd = [];
  const toUpdate = [];
  let unchanged = 0;
  sites.forEach((s) => {
    const l = byDomain.get(`${s.linkKind}:${s.domain}`);
    if (l && !l.sheet?.importedAt) {
      skipped.push({ tab: s.tab, line: s.line, domain: s.domain, why: 'A seller already lists this website' });
      return;
    }
    if (l) {
      const set = {};
      ['dr', 'da', 'spamScore'].forEach((k) => { if (s[k] !== undefined && s[k] !== l[k]) set[k] = s[k]; });
      // A Price column always counts; the price box only with "all sites".
      const newPrice = s.price || (priceAll ? priceFor(s.linkKind) : undefined);
      if (newPrice && newPrice !== l.price) set.price = newPrice;
      if (s.country && !l.country) set.country = s.country;
      s.topics.forEach((k) => { if (!l.allowed?.[k]) set[`allowed.${k}`] = true; });
      if (s.linkKind === 'guest_post' && !l.isPbn) set.isPbn = true;
      if (!sameList(s.niches, l.niches || [])) {
        set.niches = s.niches;
        set.category = matcher.nameOf(s.niches[0]);
      }
      if (Object.keys(set).length) toUpdate.push({ s, l, set });
      else unchanged += 1;
      return;
    }
    toAdd.push({ s, price: s.price || priceFor(s.linkKind) || null });
  });

  const inSheet = sites.map((s) => s.domain);
  const notInSheet = await Listing.countDocuments({ 'sheet.importedAt': { $exists: true }, isDeleted: { $ne: true }, domain: { $nin: inSheet } });
  const unmatched = new Map();
  sites.forEach((s) => s.unmatched.forEach((c) => unmatched.set(c, (unmatched.get(c) || 0) + 1)));

  const summary = {
    at: now,
    tabs: tabs.length,
    rows: rowCount,
    added: toAdd.length,
    updated: toUpdate.length,
    unchanged,
    skipped: skipped.length,
    duplicates,
    notInSheet,
    applied: apply,
    needPrice: toAdd.filter((a) => !a.price).length,
  };
  const result = {
    summary,
    perTab,
    newSites: toAdd.slice(0, 300).map(({ s, price: p }) => ({ tab: s.tab, domain: s.domain, linkKind: s.linkKind, niches: s.niches.map(matcher.nameOf), categories: s.categories, country: s.country, dr: s.dr, da: s.da, spamScore: s.spamScore, price: p })),
    changes: toUpdate.slice(0, 300).map(({ s, set }) => ({ domain: s.domain, fields: Object.keys(set).filter((k) => k !== 'category') })),
    skipped: skipped.slice(0, 300),
    unmatched: [...unmatched].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, n]) => ({ name, sites: n })),
  };
  if (!apply) return result;
  if (summary.needPrice) throw new ValidationError(`${summary.needPrice.toLocaleString()} new site(s) have no price. Enter a price first.`, 'price');

  let insertedIds = [];
  for (let i = 0; i < toAdd.length; i += 500) {
    onProgress({ step: 'add', done: i, total: toAdd.length });
    const docs = toAdd.slice(i, i + 500).map(({ s, price: p }) => ({
      seller: user.id,
      url: `https://${s.domain}`,
      domain: s.domain,
      linkKind: s.linkKind,
      // The sheet is the owner's own network: its guest post sites are PBN sites.
      isPbn: s.linkKind === 'guest_post',
      niches: s.niches,
      category: matcher.nameOf(s.niches[0]),
      ...(s.country ? { country: s.country } : {}),
      price: p,
      dr: s.dr ?? 0,
      da: s.da ?? 0,
      ...(s.spamScore !== undefined ? { spamScore: s.spamScore } : {}),
      ...(s.topics.length ? { allowed: Object.fromEntries(s.topics.map((k) => [k, true])) } : {}),
      status: 'approved',
      approvedAt: now,
      metrics: { source: 'checked', updatedAt: now, checkedBy: user.id },
      sheet: { importedAt: now, syncedAt: now, categories: s.categories },
    }));
    // eslint-disable-next-line no-await-in-loop
    const inserted = await Listing.insertMany(docs, { ordered: false });
    insertedIds = insertedIds.concat(inserted.map((d) => d._id));
  }
  for (let i = 0; i < toUpdate.length; i += 1000) {
    onProgress({ step: 'update', done: i, total: toUpdate.length });
    // eslint-disable-next-line no-await-in-loop
    await Listing.bulkWrite(toUpdate.slice(i, i + 1000).map(({ s, l, set }) => ({
      updateOne: {
        filter: { _id: l._id },
        update: { $set: { ...set, 'sheet.syncedAt': now, 'sheet.categories': s.categories, 'metrics.updatedAt': now } },
      },
    })));
  }
  // Free site details (age, indexable, language…) in the background; the
  // scheduled site-data job reaches the rest of a big import.
  if (insertedIds.length && insertedIds.length <= REFRESH_NOW_MAX) refreshInBackground(insertedIds);
  await Setting.updateOne(
    { key: KEY },
    {
      $set: {
        'value.url': link,
        ...(defaultPrice ? { 'value.price': defaultPrice } : {}),
        ...(readPrice(manualPrice, 'manualPrice') ? { 'value.manualPrice': readPrice(manualPrice, 'manualPrice') } : {}),
        'value.priceAll': !!priceAll,
        ...(wanted ? { 'value.tabs': [...wanted] } : {}),
        'value.lastRun': summary,
        updatedBy: user.id,
      },
    },
    { upsert: true },
  );
  await logActivity(user.id, 'SHEET_IMPORT', null, `Sheet import (${summary.tabs} tabs): ${summary.added} added, ${summary.updated} updated, ${summary.skipped} skipped`);
  return result;
};

// ---- Background job ---------------------------------------------------------

function jobState() {
  return {
    running: job.running,
    action: job.action || null,
    startedAt: job.startedAt || null,
    finishedAt: job.finishedAt || null,
    progress: job.progress || null,
    error: job.error || null,
    errorField: job.errorField || null,
    result: job.result || null,
  };
}

// Start a check or an import; the page asks GET for how it's going.
export const startSheetJob = ({ action, ...opts }) => {
  if (job.running && Date.now() - job.startedAt < DAY) throw new ValidationError('An import is already running. Wait for it to finish.', 'url');
  sheetIdOf(opts.url || DEFAULT_URL);
  readPrice(opts.price);
  readPrice(opts.manualPrice, 'manualPrice');
  Object.assign(job, {
    running: true, action, startedAt: Date.now(), finishedAt: null, progress: null, error: null, errorField: null, result: null,
  });
  runSheetImport({ ...opts, apply: action === 'import', onProgress: (p) => { job.progress = p; } })
    .then((result) => { job.result = result; })
    .catch((error) => {
      if (!(error instanceof ValidationError)) console.error('[sheet import]', error);
      job.error = error instanceof ValidationError ? error.message : 'The import failed. Check the server log.';
      job.errorField = error.field || null;
    })
    .finally(() => { job.running = false; job.finishedAt = Date.now(); });
  return jobState();
};

// Save the link, price and tabs without importing.
export const saveSheetSettings = async ({ url, price, manualPrice, priceAll, tabs, user }) => {
  sheetIdOf(url);
  const p = readPrice(price) ?? null;
  await Setting.updateOne(
    { key: KEY },
    {
      $set: {
        'value.url': String(url).trim(),
        'value.price': p,
        'value.manualPrice': readPrice(manualPrice, 'manualPrice') ?? null,
        'value.priceAll': !!priceAll,
        ...(Array.isArray(tabs) ? { 'value.tabs': tabs.map(String).slice(0, 200) } : {}),
        updatedBy: user.id,
      },
    },
    { upsert: true },
  );
};
