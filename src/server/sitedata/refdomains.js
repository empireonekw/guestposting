import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import https from 'node:https';
import { Readable } from 'node:stream';
import { spawnSync } from 'node:child_process';

// Free referring domains: how many different websites link to a site,
// counted from Common Crawl's free web graph (commoncrawl.org, published
// every ~3 months). Its domain graph lists one link per pair of websites, so
// the number of links pointing at a domain = its referring domains.
// Common Crawl sees less of the web than Moz or Ahrefs, so the counts are
// lower than theirs; they are labelled "Common Crawl" wherever shown.
//
// Building it streams the ~10.5 GB link file once and counts in memory
// (about 300 MB), then writes the domains with at least MIN_RD referring
// domains to a sorted file on disk that lookups binary-search.
//
//   npm run build:refdomains                       (the full build, ~30–60 min)
//   npm run build:refdomains -- --max-mb 200       (a quick partial test)

const DIR = () => process.env.REFDOMAINS_INDEX_DIR || path.join(process.cwd(), 'data', 'refdomains');
const MIN_RD = 3;
const MAX_IDS = 160_000_000; // Common Crawl has ~118 million domains
const UA = 'GuestPostingRefDomains/1.0';

// "blog.example.com" -> "com.example.blog" (Common Crawl's order)
const reverse = (d) => d.split('.').reverse().join('.');

// ---------- reading ----------

const state = globalThis.__refDomainsIndex || (globalThis.__refDomainsIndex = { fd: null, size: 0, mtime: 0, meta: null, checkedAt: 0 });

const open = () => {
  if (Date.now() - state.checkedAt < 60000 && state.fd !== null) return true;
  state.checkedAt = Date.now();
  const file = path.join(DIR(), 'domains.tsv');
  let stat;
  try { stat = fs.statSync(file); } catch {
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
const find = (key) => {
  let lo = 0;
  let hi = state.size;
  while (lo < hi) {
    const s = lineStart((lo + hi) >> 1);
    const { text, next } = lineAt(s);
    const tab = text.indexOf('\t');
    const k = text.slice(0, tab);
    if (k === key) return Number(text.slice(tab + 1));
    if (k < key) lo = next;
    else hi = s;
  }
  return null;
};

// { rd, release } for a domain (or its parent domain); rd is null when
// fewer than MIN_RD sites link to it. null when the index isn't built.
export const lookupRefDomains = (rawDomain) => {
  if (!open()) return null;
  const labels = String(rawDomain || '').toLowerCase().replace(/^www\./, '').split('.');
  for (let i = 0; i <= labels.length - 2; i += 1) {
    const rd = find(reverse(labels.slice(i).join('.')));
    if (rd !== null) return { rd, release: state.meta?.release || null, capped: rd >= 65535 };
  }
  return { rd: null, release: state.meta?.release || null };
};

export const refDomainsStatus = () => (open()
  ? { ready: true, ...state.meta, sizeMb: Math.round(state.size / 1048576) }
  : { ready: false, hint: 'Run: npm run build:refdomains on the server (about 30–60 minutes, every 3 months)' });

// ---------- building ----------

const get = (url, from = 0) => new Promise((resolve, reject) => {
  const headers = { 'User-Agent': UA, ...(from ? { Range: `bytes=${from}-` } : {}) };
  const req = https.get(url, { headers }, (res) => {
    const okStatus = from ? res.statusCode === 206 : res.statusCode === 200;
    if (!okStatus) { res.resume(); reject(new Error(`${url} answered ${res.statusCode}`)); return; }
    resolve(res);
  });
  req.on('error', reject);
  // No data for a minute: treat it as a dropped connection and resume.
  req.setTimeout(60000, () => req.destroy(Object.assign(new Error('no data for 60 s'), { code: 'STALLED' })));
});

// The file's bytes, picking up where it stopped when the connection drops
// (Common Crawl's 10 GB files often do): up to 50 tries, waiting a little
// longer each time. `stopAfter` ends early (partial test builds).
async function* download(url, { stopAfter = Infinity, log = () => {} } = {}) {
  let at = 0;
  let tries = 0;
  while (at < stopAfter) {
    let res;
    try {
      res = await get(url, at); // eslint-disable-line no-await-in-loop
      for await (const chunk of res) { // eslint-disable-line no-restricted-syntax
        at += chunk.length;
        tries = 0;
        yield chunk;
        if (at >= stopAfter) { res.destroy(); return; }
      }
      return; // the whole file arrived
    } catch (error) {
      res?.destroy();
      tries += 1;
      if (tries > 50) throw error;
      const wait = Math.min(60, 2 * tries);
      log(`  connection dropped at ${(at / 1073741824).toFixed(2)} GB (${error.code || error.message}); resuming in ${wait} s…`);
      await new Promise((r) => setTimeout(r, wait * 1000)); // eslint-disable-line no-await-in-loop
    }
  }
}

const releaseName = () => {
  if (process.env.CC_RELEASE) return process.env.CC_RELEASE;
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'authority', 'meta.json'), 'utf8')).release;
  } catch { return 'cc-main-2026-may-jun-jul'; }
};

export const buildRefDomainsIndex = async ({ maxMb = 0, log = () => {} } = {}) => {
  const release = releaseName();
  const base = `https://data.commoncrawl.org/projects/hyperlinkgraph/${release}/domain/${release}`;
  const dir = DIR();
  fs.mkdirSync(dir, { recursive: true });
  const counts = new Uint16Array(MAX_IDS); // saturates at 65,535

  // 1. Count links per target domain: lines "fromId<TAB>toId".
  log(`Counting links in ${release} (about 10.5 GB to download)…`);
  const limit = maxMb ? maxMb * 1048576 : Infinity;
  const stopped = Number.isFinite(limit);
  const gunzip = zlib.createGunzip();
  let read = 0;
  let lines = 0;
  let inTo = false;
  let num = 0;
  const counting = new Promise((resolve, reject) => {
    gunzip.on('data', (chunk) => {
      for (let i = 0; i < chunk.length; i += 1) {
        const b = chunk[i];
        if (b === 9) { inTo = true; num = 0; } else if (b === 10) {
          if (inTo && num < MAX_IDS && counts[num] < 65535) counts[num] += 1;
          inTo = false; num = 0; lines += 1;
          if (lines % 200_000_000 === 0) log(`  ${(lines / 1e9).toFixed(1)} billion links, ${(read / 1073741824).toFixed(1)} GB read`);
        } else if (inTo && b >= 48 && b <= 57) num = num * 10 + (b - 48);
      }
    });
    gunzip.on('end', resolve);
    // A partial test stops mid-file, so the gzip stream ends unfinished.
    gunzip.on('error', (e) => (stopped ? resolve() : reject(e)));
  });
  for await (const chunk of download(`${base}-domain-edges.txt.gz`, { stopAfter: limit, log })) { // eslint-disable-line no-restricted-syntax
    read += chunk.length;
    if (!gunzip.write(chunk)) await new Promise((r) => gunzip.once('drain', r)); // eslint-disable-line no-await-in-loop
  }
  gunzip.end();
  await counting;
  log(`  ${lines.toLocaleString()} links counted${stopped ? ' (partial test)' : ''}`);

  // 2. Write "reversed.domain<TAB>count" for domains with enough links.
  log('Matching domain names (about 0.9 GB to download)…');

  const tmp = path.join(dir, `.domains-${process.pid}.tsv`);
  const out = fs.createWriteStream(tmp);
  let written = 0;
  let prev = '';
  let sorted = true;
  let rest = '';
  const handle = async (line) => {
    const t1 = line.indexOf('\t');
    if (t1 < 1) return;
    const t2 = line.indexOf('\t', t1 + 1);
    const id = Number(line.slice(0, t1));
    const c = id < MAX_IDS ? counts[id] : 0;
    if (c < MIN_RD) return;
    const key = line.slice(t1 + 1, t2 === -1 ? undefined : t2);
    if (key < prev) sorted = false;
    prev = key;
    written += 1;
    if (!out.write(`${key}\t${c}\n`)) await new Promise((r) => out.once('drain', r));
  };
  const vz = Readable.from(download(`${base}-domain-vertices.txt.gz`, { log })).pipe(zlib.createGunzip());
  for await (const chunk of vz) {
    const text = rest + chunk.toString('utf8');
    const parts = text.split('\n');
    rest = parts.pop();
    for (const line of parts) await handle(line); // eslint-disable-line no-await-in-loop
  }
  if (rest) await handle(rest);
  await new Promise((resolve, reject) => { out.end(resolve); out.on('error', reject); });

  // Lookups need byte order; sort if Common Crawl's order differs.
  if (!sorted) {
    log('Sorting…');
    const r = spawnSync('sort', ['-o', tmp, tmp], { env: { ...process.env, LC_ALL: 'C' }, stdio: 'inherit' });
    if (r.status !== 0) throw new Error('sort failed');
  }
  fs.renameSync(tmp, path.join(dir, 'domains.tsv'));
  const meta = { release, builtAt: new Date().toISOString(), domains: written, minReferringDomains: MIN_RD, linksCounted: lines, partial: stopped };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  state.checkedAt = 0;
  log(`Built: ${written.toLocaleString()} domains with ${MIN_RD}+ referring domains.`);
  return meta;
};
