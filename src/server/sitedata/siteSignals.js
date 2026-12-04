import { fetchOnce } from '../safeFetch';
import { NICHE_KEYWORDS } from '@/data/nicheKeywords';
import { TOPIC_WORDS } from '@/data/contentRules';
import { BLOCKED_TOPICS } from '@/data/listingOptions';

// More free facts read from a site itself (no API, no limits):
//   - which ad networks it earns with (its public ads.txt file)
//   - a suggested country (domain ending, page language region)
//   - suggested niches (home page words matched to our niche list)
//   - whether it has a "write for us" / guest post page
//   - spam signals: how many other websites the home page links to, and
//     gambling or CBD words
// Everything here is a suggestion or a signal for people to check.

const UA = 'GuestPostingSiteCheck/1.0 (+site details for sellers)';

const decode = (s) => String(s || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/\s+/g, ' ').trim();

const strip = (html) => decode(String(html || '')
  .replace(/<(script|style|noscript|svg|template)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' '));

const hostOf = (href, base) => {
  try { return new URL(href, base).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
};
const sameSite = (host, domain) => host === domain || host.endsWith(`.${domain}`) || domain.endsWith(`.${host}`);

// ---------- ads.txt ----------

// The ad system domain in ads.txt -> the network people know.
const AD_SYSTEMS = [
  [/^google\.com$/, 'Google AdSense / Ad Manager'],
  [/(^|\.)ezoic\.(ai|com)$/, 'Ezoic'],
  [/(^|\.)mediavine\.com$/, 'Mediavine'],
  [/(^|\.)(adthrive|raptive)\.com$/, 'Raptive (AdThrive)'],
  [/(^|\.)monumetric\.com$/, 'Monumetric'],
  [/(^|\.)journeymv\.com$/, 'Journey by Mediavine'],
  [/(^|\.)media\.net$/, 'Media.net'],
  [/(^|\.)amazon-adsystem\.com$/, 'Amazon Publisher Services'],
  [/(^|\.)taboola\.com$/, 'Taboola'],
  [/(^|\.)outbrain\.com$/, 'Outbrain'],
  [/(^|\.)sovrn\.com$/, 'Sovrn'],
  [/(^|\.)freestar\.(com|io)$/, 'Freestar'],
  [/(^|\.)setupad\.com$/, 'Setupad'],
  [/(^|\.)adsterra\.com$/, 'Adsterra'],
  [/(^|\.)propellerads\.com$/, 'PropellerAds'],
  [/(^|\.)infolinks\.com$/, 'Infolinks'],
];

export const readAdsTxt = async (domain) => {
  for (const host of [domain, `www.${domain}`]) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const res = await fetchOnce(new URL(`https://${host}/ads.txt`), { userAgent: UA, timeoutMs: 6000, maxBytes: 200 * 1024, accept: 'text/plain' });
      if (res.status !== 200) continue; // eslint-disable-line no-continue
      const body = String(res.body || '');
      if (/<html|<!doctype/i.test(body.slice(0, 500))) continue; // a web page, not an ads.txt file // eslint-disable-line no-continue
      const systems = body.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter((l) => l.includes(','))
        .map((l) => l.split(',')[0].trim().toLowerCase());
      if (!systems.length) return { hasAdsTxt: false, networks: [], sellers: 0 };
      const networks = [];
      AD_SYSTEMS.forEach(([re, name]) => { if (systems.some((s) => re.test(s)) && !networks.includes(name)) networks.push(name); });
      return { hasAdsTxt: true, networks, sellers: systems.length };
    } catch { /* try the next host */ }
  }
  return { hasAdsTxt: false, networks: [], sellers: 0 };
};

// ---------- robots.txt ----------

// Does robots.txt block Google from the whole site ("Disallow: /" for
// Googlebot or for every robot)? A missing file blocks nothing.
export const readRobotsTxt = async (domain) => {
  try {
    const res = await fetchOnce(new URL(`https://${domain}/robots.txt`), { userAgent: UA, timeoutMs: 6000, maxBytes: 200 * 1024, accept: 'text/plain' });
    if (res.status !== 200 || /<html|<!doctype/i.test(String(res.body || '').slice(0, 300))) return { blocksGoogle: false };
    return parseRobots(res.body);
  } catch {
    return { blocksGoogle: false };
  }
};

export const parseRobots = (text) => {
  {
    const groups = [];
    let cur = null;
    let lastWasAgent = false;
    String(text || '').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean).forEach((line) => {
      const [k, ...v] = line.split(':');
      const key = k.trim().toLowerCase();
      const val = v.join(':').trim();
      if (key === 'user-agent') {
        if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
        cur.agents.push(val.toLowerCase());
        lastWasAgent = true;
      } else {
        lastWasAgent = false;
        if (cur && (key === 'disallow' || key === 'allow')) cur.rules.push({ key, val });
      }
    });
    const pick = groups.find((g) => g.agents.some((a) => a === 'googlebot')) || groups.find((g) => g.agents.includes('*'));
    if (!pick) return { blocksGoogle: false };
    const blocksAll = pick.rules.some((r) => r.key === 'disallow' && r.val === '/');
    const allowsRoot = pick.rules.some((r) => r.key === 'allow' && (r.val === '/' || r.val === '/$'));
    return { blocksGoogle: blocksAll && !allowsRoot };
  }
};

// ---------- country ----------

// Country-code endings used worldwide as generic names (.io, .co, .ai…).
const GENERIC_CC = new Set(['io', 'co', 'ai', 'me', 'tv', 'cc', 'ly', 'gg', 'fm', 'ws', 'to', 'sh', 'ac', 'so', 'st', 'vc', 'la', 'am', 'im', 'nu', 'cx', 'gl', 'pw', 'tk', 'ml', 'ga', 'cf', 'gq', 'su', 'eu']);

export const guessCountry = (domain, { langRaw, countryCodes }) => {
  const valid = (c) => !countryCodes || countryCodes.has(c);
  const tld = domain.split('.').pop();
  if (tld.length === 2 && !GENERIC_CC.has(tld)) {
    const code = tld === 'uk' ? 'gb' : tld;
    if (valid(code)) return { code, source: `the .${tld} domain ending` };
  }
  const region = String(langRaw || '').toLowerCase().split('-')[1];
  if (region && /^[a-z]{2}$/.test(region)) {
    const code = region === 'uk' ? 'gb' : region;
    if (valid(code)) return { code, source: `the page language (${langRaw})` };
  }
  return null;
};

// ---------- niches ----------

const reCache = new Map();
const countWord = (text, word) => {
  if (!reCache.has(word)) reCache.set(word, new RegExp(`(?:^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s-]+')}(?=$|[^a-z0-9])`, 'g'));
  const re = reCache.get(word);
  re.lastIndex = 0;
  return (text.match(re) || []).length;
};

// Up to 3 niche slugs, best first. `niches`: the taxonomy's top-level
// niches with children ({ slug, name, children }).
export const suggestNiches = ({ title, description, headings, body, domain }, niches = []) => {
  // Words hidden in the domain name ("allrecipes" -> recipes) count too, so
  // sites that turn automated visitors away still get a suggestion.
  const label = String(domain || '').toLowerCase().split('.').slice(0, -1).join('').replace(/[^a-z]/g, '');
  const parts = [[title, 5], [description, 3], [headings, 2], [body, 1]].map(([t, w]) => [` ${String(t || '').toLowerCase()} `, w]);
  const all = niches.flatMap((n) => [n, ...(n.children || []).map((c) => ({ ...c, parent: n.slug }))]);
  const scores = all.map((n) => {
    const own = n.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !['and', 'the'].includes(w));
    const words = [...new Set([...(NICHE_KEYWORDS[n.slug] || []), ...own])];
    let score = 0;
    parts.forEach(([text, weight]) => {
      words.forEach((w) => { score += Math.min(countWord(text, w), 8) * weight; });
    });
    words.forEach((w) => { if (w.length >= 4 && !w.includes(' ') && label.includes(w)) score += 6; });
    return { slug: n.slug, parent: n.parent, score };
  }).filter((s) => s.score >= 6 && !['general', 'casino-gambling', 'cbd-cannabis', 'betting-fantasy-sports'].includes(s.slug));
  scores.sort((a, b) => b.score - a.score);
  // A sub-niche brings its parent along, so the seller sees both.
  const out = [];
  scores.forEach((s) => {
    if (out.length >= 3) return;
    if (s.parent && !out.includes(s.parent) && out.length < 2) out.push(s.parent);
    if (!out.includes(s.slug)) out.push(s.slug);
  });
  return out.slice(0, 3);
};

// ---------- home page signals ----------

const WFU_TEXT = /write\s*for\s*us|guest\s*post|contribute|submit\s+(a|an|your)\s+(post|article|guest)|become\s+a\s+(contributor|writer)|sponsored\s+post|advertise/i;
const WFU_PATHS = ['/write-for-us/', '/guest-post/', '/contribute/', '/advertise/'];

export const readHomeSignals = (html, domain, finalUrl) => {
  const base = finalUrl || `https://${domain}/`;
  const links = [...String(html || '').matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({
    href: m[1].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1] || '',
    text: decode(m[2].replace(/<[^>]+>/g, ' ')),
  })).filter((l) => l.href && !/^(#|javascript:|mailto:|tel:)/i.test(l.href));
  const external = new Set();
  links.forEach((l) => {
    const h = hostOf(l.href, base);
    if (h && !sameSite(h, domain)) external.add(h);
  });
  const wfu = links.find((l) => WFU_TEXT.test(l.text) || /write-for-us|guest-post|contribut|advertis/i.test(l.href));
  let writeForUs = null;
  if (wfu) {
    try {
      const u = new URL(wfu.href, base);
      if (sameSite(u.hostname.toLowerCase().replace(/^www\./, ''), domain)) writeForUs = u.toString();
    } catch { /* ignore */ }
  }
  const headings = [...String(html || '').matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => strip(m[1])).join(' ').slice(0, 3000);
  const body = strip(html).slice(0, 20000);
  const lower = ` ${body.toLowerCase()} `;
  const restricted = BLOCKED_TOPICS.filter((key) => {
    const t = TOPIC_WORDS[key];
    if (!t) return false;
    const hits = t.words.filter((w) => countWord(lower, w)).length + t.strong.filter((w) => countWord(lower, w)).length;
    return hits >= 3;
  });
  return {
    externalLinks: external.size,
    writeForUs,
    headings,
    body,
    words: body ? body.split(' ').length : 0,
    restrictedTopics: restricted,
  };
};

// Looks for a guest post page at the usual addresses when the home page
// doesn't link to one. A page counts when it loads and talks about guest
// posts or advertising.
export const probeWriteForUs = async (domain) => {
  for (const p of WFU_PATHS) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const res = await fetchOnce(new URL(`https://${domain}${p}`), { userAgent: UA, timeoutMs: 6000, maxBytes: 200 * 1024 });
      if (res.status === 200 && WFU_TEXT.test(strip(res.body).slice(0, 20000))) return `https://${domain}${p}`;
    } catch { /* next */ }
  }
  return null;
};
