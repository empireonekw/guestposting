import { fetchOnce } from '../safeFetch';
import { LANGUAGE_NAMES } from '@/data/languages';
import { readAdsTxt, guessCountry, suggestNiches, readHomeSignals, probeWriteForUs, readRobotsTxt } from './siteSignals';

// Facts we can read about a website ourselves, for free and without limits:
// does it load, over HTTPS, its name, description and language, and how old
// the domain is (from RDAP, the public domain-registration database).

const UA = 'GuestPostingSiteCheck/1.0 (+site details for sellers)';

const decode = (s) => String(s || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/\s+/g, ' ').trim();

const metaContent = (html, name) => {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const n = tag.match(/\b(?:name|property)\s*=\s*["']?([^"'\s>]+)/i)?.[1]?.toLowerCase();
    if (n === name) return decode(tag.match(/\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i)?.slice(1).find(Boolean));
  }
  return '';
};

const sameSite = (host, domain) => host === domain || host === `www.${domain}` || host.endsWith(`.${domain}`);

// The home page, following up to 4 redirects within the same site.
const loadHome = async (domain) => {
  for (const scheme of ['https', 'http']) {
    let url = new URL(`${scheme}://${domain}/`);
    try {
      for (let hop = 0; hop < 5; hop += 1) {
        // eslint-disable-next-line no-await-in-loop
        const res = await fetchOnce(url, { userAgent: UA, timeoutMs: 8000, maxBytes: 300 * 1024 });
        if (res.status >= 300 && res.status < 400 && res.location) {
          const next = new URL(res.location, url);
          if (!sameSite(next.hostname.toLowerCase(), domain)) return { ok: false, finalUrl: next.toString(), status: res.status, error: `redirects to another site (${next.hostname})` };
          url = next;
          continue; // eslint-disable-line no-continue
        }
        // 401/403/429: the site is up but turns automated visitors away (bot
        // protection, e.g. Cloudflare). That still counts as "loads".
        const blocked = [401, 403, 429].includes(res.status);
        return {
          ok: (res.status >= 200 && res.status < 400) || blocked,
          blocked,
          status: res.status,
          finalUrl: url.toString(),
          https: url.protocol === 'https:',
          html: blocked ? '' : res.body || '',
          robotsHeader: String(res.headers?.['x-robots-tag'] || ''),
        };
      }
      return { ok: false, error: 'too many redirects' };
    } catch (error) {
      if (scheme === 'http') return { ok: false, error: error.message === 'blocked address' ? 'not a public website' : error.message };
    }
  }
  return { ok: false, error: 'could not open the site' };
};

// Registration date from RDAP (rdap.org forwards to the right registry).
export const domainAge = async (domain) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { headers: { Accept: 'application/rdap+json', 'User-Agent': UA }, signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const reg = (data.events || []).find((e) => e.eventAction === 'registration')?.eventDate;
    const created = reg ? new Date(reg) : null;
    if (!created || Number.isNaN(created.getTime())) return null;
    return { createdAt: created, years: Math.floor((Date.now() - created.getTime()) / (365.25 * 86400000)) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

// `taxonomy` (optional): our niches and countries, for the niche and
// country suggestions.
// When the registry doesn't publish a registration date (Germany's .de
// and some other country endings don't), the date the Internet Archive's
// Wayback Machine first saved the site is the next best free answer.
export const waybackFirstSeen = async (domain) => {
  try {
    const res = await fetch(`https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(domain)}/*&limit=1&output=json&fl=timestamp`, {
      headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const t = rows?.[1]?.[0];
    if (!/^\d{8}/.test(t || '')) return null;
    const d = new Date(`${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return null;
    return { createdAt: d, years: Math.floor((Date.now() - d.getTime()) / (365.25 * 86400000)), source: 'wayback' };
  } catch {
    return null;
  }
};

export const readSiteInfo = async (domain, { registrable, taxonomy } = {}) => {
  const [home, registryAge, ads, robots] = await Promise.all([loadHome(domain), domainAge(registrable || domain), readAdsTxt(registrable || domain), readRobotsTxt(domain)]);
  const age = registryAge ? { ...registryAge, source: 'registry' } : await waybackFirstSeen(registrable || domain);
  const html = home.html || '';
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]).slice(0, 140) || metaContent(html, 'og:title').slice(0, 140);
  const description = (metaContent(html, 'description') || metaContent(html, 'og:description')).slice(0, 300);
  const langRaw = html.match(/<html\b[^>]*\blang\s*=\s*["']?([a-zA-Z-]+)/i)?.[1]?.toLowerCase() || '';
  const language = LANGUAGE_NAMES[langRaw.split('-')[0]] ? langRaw.split('-')[0] : null;
  const signals = readHomeSignals(html, domain, home.finalUrl);
  const writeForUs = signals.writeForUs || (home.ok && !home.blocked ? await probeWriteForUs(domain) : null);
  const countryCodes = taxonomy?.countries ? new Set(taxonomy.countries.map((c) => c.code)) : null;
  const country = guessCountry(registrable || domain, { langRaw, countryCodes });
  // Indexable: the home page doesn't ask search engines to skip it, and
  // robots.txt doesn't block Google from the whole site.
  const metaNoindex = (html.match(/<meta\b[^>]*>/gi) || []).some((tag) => /\bname\s*=\s*["']?(robots|googlebot)\b/i.test(tag) && /noindex/i.test(tag));
  const noindex = metaNoindex || /noindex/i.test(home.robotsHeader || '');
  const indexable = home.ok && !home.blocked ? !(noindex || robots.blocksGoogle) : null;
  const notIndexableWhy = [noindex && 'a noindex tag', robots.blocksGoogle && 'robots.txt blocks Google'].filter(Boolean).join(' and ') || null;
  const niches = suggestNiches({ title, description, headings: signals.headings, body: signals.body, domain: registrable || domain }, taxonomy?.niches || []);
  return {
    loads: home.ok,
    blocksBots: !!home.blocked,
    status: home.status || null,
    https: home.https ?? false,
    finalUrl: home.finalUrl || null,
    error: home.ok ? null : home.error || `the site answered ${home.status}`,
    title,
    description,
    language,
    domainCreatedAt: age?.createdAt || null,
    domainAgeYears: age?.years ?? null,
    ageSource: age?.source || null,
    // Module "free site data" additions:
    hasAdsTxt: ads.hasAdsTxt,
    adNetworks: ads.networks,
    country: country?.code || null,
    countrySource: country?.source || null,
    niches,
    writeForUs,
    externalLinks: html ? signals.externalLinks : null,
    homeWords: html ? signals.words : null,
    restrictedTopics: signals.restrictedTopics,
    indexable,
    notIndexableWhy,
  };
};
