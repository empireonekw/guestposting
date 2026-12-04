import jwt from 'jsonwebtoken';
import Listing from './models/Listing';
import { sealSecret, openSecret } from './twoFactor';

// Google Search Console (free): a seller connects the site they own, and we
// read its real Google search clicks for the last 28 days, plus the top
// countries. This is verified traffic straight from Google, so buyers can
// trust it. It needs a free Google Cloud project: GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET in .env, with this redirect address allowed:
//   <FRONTEND_URL>/api/gsc/callback
// We only ask for read-only access, and the seller can disconnect any time.

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/webmasters/v3';

export const gscConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const site = () => (process.env.FRONTEND_URL || '').replace(/\/$/, '');
export const redirectUri = () => `${site()}/api/gsc/callback`;

// Search Console uses 3-letter country codes; we use 2-letter ones.
const ISO3 = {
  usa: 'us', gbr: 'gb', can: 'ca', aus: 'au', ind: 'in', pak: 'pk', deu: 'de', fra: 'fr', esp: 'es', ita: 'it', nld: 'nl', bra: 'br', mex: 'mx',
  are: 'ae', sau: 'sa', zaf: 'za', nga: 'ng', ken: 'ke', egy: 'eg', tur: 'tr', rus: 'ru', ukr: 'ua', pol: 'pl', swe: 'se', nor: 'no', dnk: 'dk',
  fin: 'fi', irl: 'ie', che: 'ch', aut: 'at', bel: 'be', prt: 'pt', grc: 'gr', rou: 'ro', cze: 'cz', hun: 'hu', isr: 'il', jpn: 'jp', kor: 'kr',
  chn: 'cn', hkg: 'hk', twn: 'tw', sgp: 'sg', mys: 'my', idn: 'id', phl: 'ph', tha: 'th', vnm: 'vn', bgd: 'bd', lka: 'lk', npl: 'np',
  nzl: 'nz', arg: 'ar', chl: 'cl', col: 'co', per: 'pe', ven: 've', mar: 'ma', dza: 'dz', tun: 'tn', qat: 'qa', kwt: 'kw', omn: 'om', bhr: 'bh',
  jor: 'jo', lbn: 'lb', irn: 'ir', irq: 'iq', afg: 'af', kaz: 'kz', uzb: 'uz', gha: 'gh', eth: 'et', tza: 'tz', uga: 'ug',
};

// ---------- connecting ----------

// The Google sign-in address for one listing. `state` is a short signed
// ticket, because Google sends the person back without our session.
export const connectUrl = (user, listing) => {
  const state = jwt.sign({ uid: String(user._id || user.id), lid: String(listing._id), purpose: 'gsc' }, process.env.JWT_SECRET, { expiresIn: '15m' });
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${AUTH_URL}?${q}`;
};

export const readState = (state) => {
  try {
    const d = jwt.verify(String(state || ''), process.env.JWT_SECRET);
    return d.purpose === 'gsc' ? d : null;
  } catch {
    return null;
  }
};

const tokenRequest = async (params) => {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, ...params }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.error || `Google answered ${res.status}`);
  return data;
};

const gapi = async (accessToken, path, body) => {
  const res = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Search Console answered ${res.status}`);
  return data;
};

// The Search Console property for this domain that the person owns or has
// full access to: the whole domain ("sc-domain:example.com") or the site's
// address ("https://www.example.com/").
const findProperty = (sites, domain) => {
  const ok = (s) => ['siteOwner', 'siteFullUser'].includes(s.permissionLevel);
  const list = (sites.siteEntry || []).filter(ok);
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
  return list.find((s) => s.siteUrl === `sc-domain:${domain}`)?.siteUrl
    || list.find((s) => host(s.siteUrl) === domain)?.siteUrl
    || null;
};

const day = (d) => d.toISOString().slice(0, 10);

// Clicks and impressions over the last 28 days (Google's data lags ~3
// days), with the top 3 countries' share of clicks.
const readTraffic = async (accessToken, property) => {
  const end = new Date(Date.now() - 3 * 864e5);
  const start = new Date(end.getTime() - 27 * 864e5);
  const data = await gapi(accessToken, `/sites/${encodeURIComponent(property)}/searchAnalytics/query`, {
    startDate: day(start), endDate: day(end), dimensions: ['country'], rowLimit: 250,
  });
  const rows = data.rows || [];
  const clicks = rows.reduce((a, r) => a + (r.clicks || 0), 0);
  const impressions = rows.reduce((a, r) => a + (r.impressions || 0), 0);
  const top = rows.filter((r) => ISO3[String(r.keys?.[0] || '').toLowerCase()]).sort((a, b) => b.clicks - a.clicks).slice(0, 3)
    .map((r) => ({ code: ISO3[r.keys[0].toLowerCase()], share: clicks ? Math.round((r.clicks / clicks) * 100) : 0 }));
  return { clicks: Math.round(clicks), impressions: Math.round(impressions), topCountries: top, from: start, to: end };
};

const saveTraffic = (listing, t, at = new Date()) => {
  listing.set('gsc.clicks', t.clicks);
  listing.set('gsc.impressions', t.impressions);
  listing.set('gsc.topCountries', t.topCountries);
  listing.set('gsc.periodFrom', t.from);
  listing.set('gsc.periodTo', t.to);
  listing.set('gsc.fetchedAt', at);
  listing.set('gsc.error', null);
};

// After Google sends the seller back: swap the code for a refresh token,
// find their property for this site, read the traffic and save it all.
export const finishConnect = async ({ code, state }) => {
  const s = readState(state);
  if (!s) throw new Error('The link has expired. Start again from My websites.');
  const listing = await Listing.findOne({ _id: s.lid, seller: s.uid, isDeleted: { $ne: true } }).select('+gsc.refreshToken');
  if (!listing) throw new Error('This website isn’t yours, or it was removed.');
  const tokens = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri() });
  if (!tokens.refresh_token) throw new Error('Google didn’t give us lasting access. Try again and tick the Search Console box.');
  const property = findProperty(await gapi(tokens.access_token, '/sites'), listing.domain);
  if (!property) {
    throw new Error(`Your Google account doesn’t own ${listing.domain} in Search Console. Add and verify it there first, or sign in with the account that owns it.`);
  }
  const traffic = await readTraffic(tokens.access_token, property);
  listing.set('gsc.connected', true);
  listing.set('gsc.property', property);
  listing.set('gsc.refreshToken', sealSecret(tokens.refresh_token));
  listing.set('gsc.connectedAt', new Date());
  saveTraffic(listing, traffic);
  await listing.save();
  return { listing, traffic };
};

// Weekly refresh for one connected listing (the caller saves).
export const refreshGsc = async (listing) => {
  const refresh = openSecret(listing.gsc?.refreshToken);
  if (!refresh) throw new Error('No saved access');
  try {
    const { access_token: token } = await tokenRequest({ refresh_token: refresh, grant_type: 'refresh_token' });
    saveTraffic(listing, await readTraffic(token, listing.gsc.property));
  } catch (error) {
    listing.set('gsc.error', String(error.message).slice(0, 300));
    // Access was removed on Google's side: stop trying.
    if (/invalid_grant|revoked|expired/i.test(error.message)) listing.set('gsc.connected', false);
  }
};

export const disconnectGsc = async (listing) => {
  const refresh = openSecret(listing.gsc?.refreshToken);
  if (refresh) fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refresh)}`, { method: 'POST' }).catch(() => {});
  listing.set('gsc', { connected: false });
};

// The scheduled job: every connected site, once a week.
export const refreshAllGsc = async () => {
  if (!gscConfigured()) return 'Search Console not set up (no Google keys)';
  const due = await Listing.find({ 'gsc.connected': true, $or: [{ 'gsc.fetchedAt': { $lt: new Date(Date.now() - 7 * 864e5) } }, { 'gsc.fetchedAt': null }] })
    .select('+gsc.refreshToken').limit(500);
  let ok = 0;
  for (const l of due) {
    await refreshGsc(l); // eslint-disable-line no-await-in-loop
    await l.save(); // eslint-disable-line no-await-in-loop
    if (!l.gsc.error) ok += 1;
  }
  return `${ok} of ${due.length} connected site(s) refreshed`;
};
