import { normalizeDomain } from './ahrefs';

// DA, PA and spam score (Moz's numbers) from DA PA Checker's API
// (dapachecker.org/api-docs), a cheaper reseller of the Moz API.
//
//   POST https://www.dapachecker.org/api/user/dapa-checker
//   Authorization: Bearer DAPA_API_KEY
//   { "urls": ["a.com", "b.com"] }
//   -> { data: [{ domain, site_da, site_pa, site_mr, spam_score }], skipped: [...] }
//
// Each site looked up costs one credit; skipped ones are free. The plan sets
// how many sites go in one request and how many per minute, so both are
// settings (the defaults fit the Basic API plan: 5 per request, 60 a minute,
// 10,000 a month). When the month's credits run out, lookups wait for the
// next month instead of failing over and over.

// DAPA_API_URL only for tests (a stand-in server).
const endpoint = () => process.env.DAPA_API_URL || 'https://www.dapachecker.org/api/user/dapa-checker';
const TIMEOUT_MS = 60000;
const MAX_RETRIES = 3;

const num = (name, fallback) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};
const batchSize = () => num('DAPA_BATCH', 5);
export const perMinuteLimit = () => num('DAPA_PER_MINUTE', 60);
const perMinute = perMinuteLimit;
export const monthlyLimit = () => num('DAPA_MONTHLY_LIMIT', 10000);
// How often a site's DA is looked up again. Moz updates DA about monthly and
// small changes don't matter for guest posts, so this saves credits.
export const DAPA_REFRESH_DAYS = 90;

export const dapaEnabled = () => !!process.env.DAPA_API_KEY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const queue = globalThis.__dapaQueue || (globalThis.__dapaQueue = { tail: Promise.resolve(), lastAt: 0, stats: { requests: 0, domains: 0, failures: 0, lastError: null, lastErrorAt: null, lastOkAt: null } });

// One request at a time, spaced so the per-minute limit is never hit.
const enqueue = (task) => {
  const run = queue.tail.then(async () => {
    const gap = (batchSize() / perMinute()) * 60000;
    const wait = queue.lastAt + gap - Date.now();
    if (wait > 0) await sleep(wait);
    queue.lastAt = Date.now();
    return task();
  });
  queue.tail = run.catch(() => {});
  return run;
};

// An error that means "stop for now" (bad key, plan expired, no credits).
export class DapaStop extends Error {}

const requestBatch = async (domains) => {
  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res;
    let body = null;
    try {
      res = await fetch(endpoint(), {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.DAPA_API_KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ urls: domains }),
        signal: controller.signal,
      });
      body = await res.json().catch(() => null);
    } catch (error) {
      res = { ok: false, status: 0 };
      body = { message: error.name === 'AbortError' ? 'timed out' : 'could not connect' };
    } finally {
      clearTimeout(timer);
    }
    queue.stats.requests += 1;
    // 422 "No valid URL" still answers with a skipped list: nothing to save.
    if (res.ok || (res.status === 422 && Array.isArray(body?.skipped))) {
      queue.stats.domains += body?.data?.length || 0;
      queue.stats.lastOkAt = Date.now();
      return body || {};
    }
    const message = body?.message || body?.error || `answered ${res.status}`;
    const retryable = res.status === 429 || res.status === 0 || res.status >= 500;
    if (!retryable || attempt >= MAX_RETRIES) {
      queue.stats.failures += 1;
      queue.stats.lastError = res.status === 401
        ? `DA PA Checker refused the key: ${message} (check DAPA_API_KEY and that the API plan is active)`
        : `DA PA Checker: ${message}`;
      queue.stats.lastErrorAt = Date.now();
      const Err = res.status === 401 || res.status === 422 ? DapaStop : Error;
      throw new Err(queue.stats.lastError);
    }
    await sleep(15000 * 2 ** attempt);
    queue.lastAt = Date.now();
  }
};

const clamp = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Math.round(Number(v)))) : null);

// DA, PA and spam score for many domains. Resolves to a Map domain ->
// { da, pa, spam }; domains with no data this time are missing (try again
// later). `onBatch(map)` gets each batch's results as they arrive, so they can
// be saved straight away.
export const getDapa = async (rawDomains, { onBatch } = {}) => {
  const result = new Map();
  if (!dapaEnabled()) return result;
  const domains = [...new Set(rawDomains.map(normalizeDomain).filter(Boolean))];
  const size = batchSize();
  for (let i = 0; i < domains.length; i += size) {
    // eslint-disable-next-line no-await-in-loop
    const body = await enqueue(() => requestBatch(domains.slice(i, i + size)));
    const batch = new Map();
    (body.data || []).forEach((row) => {
      const d = normalizeDomain(row.domain);
      const da = clamp(row.site_da);
      if (d && da !== null) batch.set(d, { da, pa: clamp(row.site_pa), spam: clamp(row.spam_score) });
    });
    batch.forEach((v, k) => result.set(k, v));
    if (onBatch) await onBatch(batch); // eslint-disable-line no-await-in-loop
  }
  return result;
};

export const dapaStatus = () => ({ enabled: dapaEnabled(), batchSize: batchSize(), perMinute: perMinute(), monthlyLimit: monthlyLimit(), refreshDays: DAPA_REFRESH_DAYS, ...queue.stats });
