import { compact } from '@/lib/format';

// The 8 numbers buyers look at for a guest post (DR, DA, PA, traffic, RD,
// BL, SS, age), each from the best source we have: a number our team
// checked or the seller typed, otherwise the free automatic data
// (sitedata/). Used by the publisher list, My websites and cards.

const has = (n) => Number.isFinite(n) && n > 0;
const band = (b) => (b >= 1e6 ? '1M' : `${b / 1000}K`);

export const siteMetrics = (l = {}) => {
  const a = l.autoMetrics || {};
  const years = a.domainCreatedAt ? Math.max(0, Math.floor((Date.now() - new Date(a.domainCreatedAt).getTime()) / (365.25 * 864e5))) : null;
  const traffic = has(l.traffic)
    ? { text: compact(l.traffic), note: 'Monthly organic visitors' }
    : l.gsc?.connected && Number.isFinite(l.gsc.clicks)
      ? { text: compact(l.gsc.clicks), note: 'Verified Google clicks, last 28 days (Search Console)', verified: true }
      : a.trafficBand
        ? { text: `Top ${band(a.trafficBand)}`, note: 'Among all websites (Chrome and Tranco lists)', band: true }
        : a.popAt ? { text: '<1M', note: 'Not among the top 1 million websites', band: true } : { text: '–' };
  const ss = Number.isFinite(l.spamScore)
    ? { text: `${l.spamScore}%`, value: l.spamScore, note: 'Moz spam score' }
    : Number.isFinite(a.spamScore)
      ? { text: String(a.spamScore), value: a.spamScore, note: `Our spam score (0–100, lower is better)${a.spamReasons?.length ? `: ${a.spamReasons.join('; ')}` : ''}`, ours: true }
      : { text: '–' };
  const dr = has(l.dr) ? l.dr : Number.isFinite(a.dr) ? Math.round(a.dr) : null;
  return {
    dr: { text: dr ?? '–' },
    da: { text: has(l.da) ? l.da : '–' },
    pa: { text: has(l.pa) ? l.pa : '–' },
    traffic,
    rd: a.rdAt ? { text: a.rd ? compact(a.rd) : '<3', note: 'Referring domains counted by Common Crawl' } : { text: '–' },
    bl: { text: has(l.backlinks) ? compact(l.backlinks) : '–' },
    ss,
    age: { text: years === null ? '–' : years >= 1 ? `${years}y` : `${Math.max(0, Math.floor((Date.now() - new Date(a.domainCreatedAt).getTime()) / (30.44 * 864e5)))}mo`, note: a.domainCreatedAt ? `${a.ageSource === 'wayback' ? 'First seen online (Wayback Machine)' : 'Registered'} ${new Date(a.domainCreatedAt).getFullYear()}` : undefined },
    notIndexable: a.indexable === false,
  };
};

// Spam score colour: green, amber, red.
export const ssTone = (ss) => (!Number.isFinite(ss?.value) ? '' : ss.value >= 40 ? 'text-danger' : ss.value >= 20 ? 'text-amber-700' : 'text-emerald-700');
