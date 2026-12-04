import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Free traffic band: how popular a site is compared with every other site,
// from two free public lists (no API key, no limits):
//   - Chrome's real-visitor ranking (the Chrome UX Report "top lists",
//     published monthly at github.com/zakird/crux-top-lists): the top 1
//     million websites in buckets of top 1K, 5K, 10K, 50K, 100K, 500K, 1M.
//   - Tranco (tranco-list.eu): a research ranking of the top 1 million
//     domains, combined from several traffic sources.
// It is a band ("one of the top 100,000 sites"), not a visitor count: no
// free source gives exact monthly visitors.
//
// The lists are joined into one sorted file on this server's disk and
// searched directly. The refresh-popularity-index job rebuilds it monthly.

const DIR = () => process.env.POPULARITY_INDEX_DIR || path.join(process.cwd(), 'data', 'popularity');
const CRUX_URL = 'https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/global/current.csv.gz';
const TRANCO_ID_URL = 'https://tranco-list.eu/top-1m-id';
const TRANCO_URL = (id) => `https://tranco-list.eu/download/${id}/1000000`;
const UA = 'GuestPostingPopularityIndex/1.0';
const MAX_AGE_DAYS = 30;

export const BANDS = [1000, 5000, 10000, 50000, 100000, 500000, 1000000];
const short = (n) => (n >= 1000000 ? `${n / 1000000}M` : `${n / 1000}K`);
export const bandLabel = (band) => (band ? `Top ${short(band)} websites` : null);
const bandOf = (rank) => BANDS.find((b) => rank <= b) || null;

// ---------- reading ----------

const state = globalThis.__popularityIndex || (globalThis.__popularityIndex = { fd: null, size: 0, mtime: 0, meta: null, checkedAt: 0 });

const open = () => {
  if (Date.now() - state.checkedAt < 60000 && state.fd !== null) return true;
  state.checkedAt = Date.now();
  const file = path.join(DIR(), 'domains.tsv');
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    if (state.fd !== null) fs.closeSync(state.fd);
    state.fd = null;
    state.meta = null;
    return false;
  }
  if (state.fd !== null && stat.mtimeMs === state.mtime) return true;
  if (state.fd !== null) fs.closeSync(state.fd);
  state.fd = fs.openSync(file, 'r');
  state.size = stat.size;
  state.mtime = stat.mtimeMs;
  try { state.meta = JSON.parse(fs.readFileSync(path.join(DIR(), 'meta.json'), 'utf8')); } catch { state.meta = null; }
  return true;
};

const buf = Buffer.alloc(512);
const lineStart = (pos) => {
  if (pos <= 0) return 0;
  const from = Math.max(0, pos - buf.length);
  const n = fs.readSync(state.fd, buf, 0, pos - from, from);
  const i = buf.subarray(0, n).lastIndexOf(10);
  return i === -1 ? from : from + i + 1;
};
const lineAt = (start) => {
  const n = fs.readSync(state.fd, buf, 0, buf.length, start);
  const end = buf.subarray(0, n).indexOf(10);
  const len = end === -1 ? n : end;
  return { text: buf.toString('utf8', 0, len), next: start + len + 1 };
};
const find = (domain) => {
  let lo = 0;
  let hi = state.size;
  while (lo < hi) {
    const s = lineStart((lo + hi) >> 1);
    const { text, next } = lineAt(s);
    const [key, crux, tranco] = text.split('\t');
    if (key === domain) return { crux: Number(crux) || null, tranco: Number(tranco) || null };
    if (key < domain) lo = next;
    else hi = s;
  }
  return null;
};

// { band, label, chromeBand, trancoRank } for a domain (or its parent
// domain), or null when the index isn't built. band null = not in either
// top-1-million list.
export const lookupPopularity = (rawDomain) => {
  if (!open()) return null;
  const labels = String(rawDomain || '').toLowerCase().replace(/^www\./, '').split('.');
  for (let i = 0; i <= labels.length - 2; i += 1) {
    const hit = find(labels.slice(i).join('.'));
    if (hit) {
      const band = Math.min(...[hit.crux, hit.tranco && bandOf(hit.tranco)].filter(Boolean));
      return { band, label: bandLabel(band), chromeBand: hit.crux, trancoRank: hit.tranco, listed: true };
    }
  }
  return { band: null, label: null, chromeBand: null, trancoRank: null, listed: false };
};

export const popularityStatus = () => (open()
  ? { ready: true, ...state.meta, sizeMb: Math.round(state.size / 1048576) }
  : { ready: false, hint: 'Run: npm run build:popularity (the daily job also builds it)' });

// ---------- building ----------

const download = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};
const host = (s) => String(s || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/^www\./, '');

export const buildPopularityIndex = async ({ log = () => {} } = {}) => {
  const dir = DIR();
  fs.mkdirSync(dir, { recursive: true });
  const map = new Map(); // domain -> [cruxBucket, trancoRank]

  log('Downloading the Chrome UX Report top list…');
  const crux = zlib.gunzipSync(await download(CRUX_URL)).toString('utf8').split('\n');
  for (let i = 1; i < crux.length; i += 1) {
    const [origin, rank] = crux[i].split(',');
    const d = host(origin);
    const r = Number(rank);
    if (!d || !r) continue; // eslint-disable-line no-continue
    const cur = map.get(d) || [0, 0];
    if (!cur[0] || r < cur[0]) cur[0] = r;
    map.set(d, cur);
  }
  log(`  ${crux.length - 1} origins`);

  log('Downloading the Tranco top 1 million…');
  const trancoId = (await download(TRANCO_ID_URL)).toString('utf8').trim();
  if (!/^[A-Z0-9]{3,10}$/.test(trancoId)) throw new Error('Tranco list id not found');
  const tranco = (await download(TRANCO_URL(trancoId))).toString('utf8').split('\n');
  for (const line of tranco) {
    const [rank, domain] = line.split(',');
    const d = host(domain);
    const r = Number(rank);
    if (!d || !r) continue; // eslint-disable-line no-continue
    const cur = map.get(d) || [0, 0];
    if (!cur[1] || r < cur[1]) cur[1] = r;
    map.set(d, cur);
  }
  log(`  ${tranco.length} domains`);

  const keys = [...map.keys()].filter((k) => !/[\t\n]/.test(k)).sort();
  const tmp = path.join(dir, `.domains-${process.pid}.tsv`);
  const out = fs.createWriteStream(tmp);
  for (const k of keys) {
    const [c, t] = map.get(k);
    if (!out.write(`${k}\t${c || ''}\t${t || ''}\n`)) await new Promise((r) => out.once('drain', r)); // eslint-disable-line no-await-in-loop
  }
  await new Promise((resolve, reject) => { out.end(resolve); out.on('error', reject); });
  fs.renameSync(tmp, path.join(dir, 'domains.tsv'));
  const meta = { builtAt: new Date().toISOString(), trancoId, domains: keys.length, sources: { chrome: CRUX_URL, tranco: TRANCO_URL(trancoId) } };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  state.checkedAt = 0;
  log(`Built ${keys.length} domains.`);
  return meta;
};

// The monthly job: build when missing or older than 30 days.
export const ensurePopularityIndex = async () => {
  let age = Infinity;
  try { age = (Date.now() - fs.statSync(path.join(DIR(), 'domains.tsv')).mtimeMs) / 864e5; } catch { /* missing */ }
  if (age < MAX_AGE_DAYS) return `Up to date (${Math.floor(age)} days old)`;
  const meta = await buildPopularityIndex();
  return `Rebuilt: ${meta.domains} domains`;
};
