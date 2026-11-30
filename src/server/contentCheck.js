import Order from './models/Order';
import { plainText } from './articleHtml';
import {
  TOPIC_WORDS, FORBIDDEN_WORDS, FORBIDDEN_LABEL, AI_PHRASES, STOP_WORDS, LEVELS,
} from '@/data/contentRules';
import { ALL_RESTRICTED_TOPICS, BLOCKED_TOPICS } from '@/data/listingOptions';

// Module 10: the automatic article check. Free and local: no outside
// service sees the article. It looks at length, links, keyword stuffing,
// repeated text, restricted and forbidden topics, machine-written style, and
// copies of articles already sent through the marketplace. Every result is a
// warning for people to read, never an automatic rejection.

const MIN_WORDS = 300;
const COPY_SIMILARITY = 0.6; // share of matching MinHash slots
const HASHES = 64;
const SHINGLE = 5; // words per shingle

const topicLabel = (key) => ALL_RESTRICTED_TOPICS.find((t) => t.key === key)?.label || key;
const money = (n) => `$${Math.round(n * 100) / 100}`;

// ---------- text helpers ----------

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]+');
const phraseRe = new Map();
const reFor = (phrase) => {
  if (!phraseRe.has(phrase)) phraseRe.set(phrase, new RegExp(`(?:^|[^a-z0-9])${escapeRe(phrase)}(?=$|[^a-z0-9])`, 'g'));
  return phraseRe.get(phrase);
};
const countPhrase = (text, phrase) => {
  const re = reFor(phrase);
  re.lastIndex = 0;
  return (text.match(re) || []).length;
};

const wordsOf = (text) => text.toLowerCase().replace(/[’']/g, '\'').match(/[a-z0-9][a-z0-9'-]*/g) || [];
const sentencesOf = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).map((s) => s.trim()).filter((s) => s.split(' ').length >= 3);

const syllables = (word) => {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
};

// Flesch reading ease: 60–70 is plain English, below 30 is hard going.
const readingEase = (words, sentences) => {
  if (!words.length || !sentences) return null;
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return Math.round(206.835 - 1.015 * (words.length / sentences) - 84.6 * (syl / words.length));
};

const bareUrl = (u) => String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[#?].*$/, '').replace(/\/+$/, '');
const hostOf = (u) => bareUrl(u).split('/')[0];

// ---------- copies (MinHash) ----------

// 32-bit hashes: FNV-1a for the shingle, then a murmur-style mix per slot.
const fnv = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};
const mix = (h, seed) => {
  let x = (h ^ Math.imul(seed + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
};

// A short signature of the article: two articles with most of their text
// in common get mostly the same numbers.
export const fingerprint = (words) => {
  if (words.length < SHINGLE * 4) return [];
  const min = new Array(HASHES).fill(0xffffffff);
  for (let i = 0; i + SHINGLE <= words.length; i += 1) {
    const h = fnv(words.slice(i, i + SHINGLE).join(' '));
    for (let k = 0; k < HASHES; k += 1) {
      const v = mix(h, k);
      if (v < min[k]) min[k] = v;
    }
  }
  return min;
};

export const similarity = (a, b) => {
  if (!a?.length || a.length !== b?.length) return 0;
  let same = 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] === b[i]) same += 1;
  return same / a.length;
};

// Earlier orders (last 12 months) whose article is mostly the same text.
export const findCopies = async (print, { excludeId } = {}) => {
  if (!print?.length) return [];
  const since = new Date(Date.now() - 365 * 864e5);
  const others = await Order.find({
    'contentCheck.hasPrint': true,
    createdAt: { $gte: since },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  })
    .select('+contentCheck.fingerprint buyer site.domain createdAt')
    .sort({ createdAt: -1 })
    .limit(5000)
    .lean();
  return others
    .map((o) => ({ order: o._id, buyer: o.buyer, domain: o.site?.domain, at: o.createdAt, score: similarity(print, o.contentCheck?.fingerprint) }))
    .filter((o) => o.score >= COPY_SIMILARITY)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
};

// ---------- the check ----------

const finding = (level, code, title, detail) => ({ level, code, title, ...(detail ? { detail } : {}) });

// Everything that can be worked out from the article alone (no database).
// `listing`: allowed, topicPrices, linksPerPost, domain. `topic`: the
// restricted topic the buyer said the article is about (or none).
export const analyzeArticle = ({ html, anchorText, targetUrl, listing = {}, topic } = {}) => {
  const text = plainText(html);
  const lower = ` ${text.toLowerCase().replace(/[’']/g, '\'')} `;
  const words = wordsOf(text);
  const sentences = sentencesOf(text);
  const out = [];

  // Length and structure
  if (words.length < MIN_WORDS) {
    out.push(finding('warn', 'short', `Short article (${words.length} words)`, `Most publishers expect at least ${MIN_WORDS} words, and many 600 or more.`));
  }
  if (words.length > 800 && !/<h[2-4][\s>]/i.test(html || '')) {
    out.push(finding('info', 'no_headings', 'No subheadings', 'Long articles read better with a few subheadings.'));
  }
  const ease = readingEase(words, sentences.length || 1);
  if (ease !== null && words.length >= 150 && ease < 25) {
    out.push(finding('info', 'hard_to_read', 'Hard to read', 'The sentences and words are long. Shorter sentences read better.'));
  }

  // Links
  const hrefs = [...String(html || '').matchAll(/<a\s[^>]*href="([^"]+)"/gi)].map((m) => m[1]);
  const site = String(listing.domain || '').toLowerCase();
  const outbound = hrefs.filter((h) => /^https?:/i.test(h) && hostOf(h) && hostOf(h) !== site && !hostOf(h).endsWith(`.${site}`));
  const allowedLinks = listing.linksPerPost || 1;
  if (outbound.length > allowedLinks) {
    out.push(finding('warn', 'too_many_links', `${outbound.length} links to other websites`, `This site allows ${allowedLinks} link${allowedLinks === 1 ? '' : 's'} per post. The publisher may remove the extra ones.`));
  }
  if (targetUrl && hrefs.length && !hrefs.some((h) => bareUrl(h) === bareUrl(targetUrl))) {
    out.push(finding('info', 'target_missing', 'Your target URL isn’t linked in the text', 'The publisher adds it using the target URL and anchor text in the order.'));
  }

  // Keyword stuffing: the anchor repeated, or one word used far too often.
  const anchor = String(anchorText || '').trim().toLowerCase();
  if (anchor.length >= 3) {
    const n = countPhrase(lower, anchor);
    if (n >= 4) out.push(finding('warn', 'anchor_repeated', `The anchor text appears ${n} times`, 'Repeating the anchor looks like keyword stuffing. Once or twice is enough.'));
  }
  const counts = new Map();
  words.forEach((w) => { if (w.length > 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w)) counts.set(w, (counts.get(w) || 0) + 1); });
  const [topWord, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  if (topWord && words.length >= 200 && topCount >= 10 && topCount / words.length > 0.035) {
    out.push(finding('warn', 'stuffing', `“${topWord}” is used ${topCount} times`, `That is ${Math.round((topCount / words.length) * 1000) / 10}% of the words, which can look like keyword stuffing.`));
  }

  // Repeated sentences (spun or padded text)
  const seen = new Map();
  sentences.forEach((s) => { const k = s.toLowerCase().replace(/[^a-z0-9 ]/g, ''); seen.set(k, (seen.get(k) || 0) + 1); });
  const repeats = [...seen.values()].filter((n) => n > 1).reduce((a, n) => a + n - 1, 0);
  if (repeats >= 3 || (sentences.length >= 10 && repeats / sentences.length > 0.1)) {
    out.push(finding('warn', 'repeated', `${repeats} repeated sentences`, 'Some sentences appear more than once.'));
  }

  // Topics
  const topics = [];
  Object.entries(TOPIC_WORDS).forEach(([key, { words: list, strong = [] }]) => {
    let distinct = 0;
    let total = 0;
    list.forEach((w) => {
      const n = countPhrase(lower, w);
      if (n) { distinct += strong.includes(w) ? 2 : 1; total += n; }
    });
    strong.filter((w) => !list.includes(w)).forEach((w) => { const n = countPhrase(lower, w); if (n) { distinct += 2; total += n; } });
    if (distinct >= 3 || total >= 5) topics.push(key);
  });
  topics.forEach((key) => {
    const label = topicLabel(key);
    if (BLOCKED_TOPICS.includes(key)) {
      out.push(finding('high', `topic_blocked_${key}`, `Looks like ${label.toLowerCase()} content`, 'This topic can’t be sold on our marketplace because our payment provider doesn’t support it.'));
    } else if (!listing.allowed?.[key]) {
      out.push(finding('high', `topic_not_accepted_${key}`, `Looks like ${label.toLowerCase()} content`, 'This website doesn’t accept this topic. The publisher may decline the order.'));
    } else if (topic !== key) {
      const extra = listing.topicPrices?.[key];
      out.push(finding('warn', `topic_undeclared_${key}`, `Looks like ${label.toLowerCase()} content`, extra > 0
        ? `This website charges ${money(extra)} extra for this topic. Choose it in the order form so the publisher isn’t surprised.`
        : 'Mention it to the publisher in your notes.'));
    }
  });

  Object.entries(FORBIDDEN_WORDS).forEach(([key, list]) => {
    const hits = list.filter((w) => countPhrase(lower, w));
    if (hits.length) out.push(finding('high', `forbidden_${key}`, `Mentions ${FORBIDDEN_LABEL[key]}`, `Content about ${FORBIDDEN_LABEL[key]} isn’t allowed on our marketplace. Our team will look at this order.`));
  });

  // Machine-written style: stock phrases, and very even sentence lengths.
  const phraseHits = AI_PHRASES.reduce((n, p) => n + countPhrase(lower, p), 0);
  const lengths = sentences.map((s) => s.split(/\s+/).length);
  const mean = lengths.reduce((a, b) => a + b, 0) / (lengths.length || 1);
  const spread = lengths.length > 4 ? Math.sqrt(lengths.reduce((a, l) => a + (l - mean) ** 2, 0) / lengths.length) / (mean || 1) : 1;
  const perThousand = words.length ? (phraseHits * 1000) / words.length : 0;
  const aiScore = words.length < 150 ? 0 : Math.max(0, Math.min(100, Math.round(perThousand * 11 + (spread < 0.45 ? (0.45 - spread) * 140 : 0))));
  if (aiScore >= 55) {
    out.push(finding('warn', 'ai_style', 'Reads like machine-written text', `A rough guess (score ${aiScore}/100) from stock phrases and very even sentences. Many publishers ask for articles written or edited by a person.`));
  }

  return {
    findings: out,
    topics,
    stats: { words: words.length, sentences: sentences.length, links: outbound.length, readingEase: ease, aiScore },
    fingerprint: fingerprint(words),
  };
};

const rank = (level) => LEVELS.indexOf(level);
export const levelOf = (findings) => findings.reduce((top, f) => (rank(f.level) > rank(top) ? f.level : top), 'ok');
// Goes to the admin queue: anything serious, or several warnings at once.
export const isFlagged = (findings) => findings.some((f) => f.level === 'high') || findings.filter((f) => f.level === 'warn').length >= 2;

// The full check, copies included. `buyerId` tells our own buyer's other
// orders apart from someone else's article.
export const checkArticle = async ({ html, anchorText, targetUrl, listing, topic, buyerId, excludeId }) => {
  const result = analyzeArticle({ html, anchorText, targetUrl, listing, topic });
  const copies = await findCopies(result.fingerprint, { excludeId });
  const theirs = copies.filter((c) => String(c.buyer) !== String(buyerId));
  const mine = copies.filter((c) => String(c.buyer) === String(buyerId));
  if (theirs.length) {
    result.findings.unshift(finding('high', 'copied', 'Matches an article another customer sent', `About ${Math.round(theirs[0].score * 100)}% the same as an article already ordered through our marketplace. It may be copied.`));
  }
  if (mine.length) {
    result.findings.unshift(finding('warn', 'reused', `You sent this article to ${mine[0].domain || 'another site'} too`, 'Publishers expect a unique article. The same article on two sites can hurt both links.'));
  }
  result.copies = copies.map((c) => ({ order: c.order, domain: c.domain, score: Math.round(c.score * 100), sameBuyer: String(c.buyer) === String(buyerId) }));
  return result;
};

// Runs the check for an order's article and stores it on the order (not
// saved here). Orders with no pasted article (a Google Doc link, a file, or
// the publisher writes it) are left unchecked.
export const attachContentCheck = async (order, listing) => {
  if (!order.articleHtml) return null;
  const result = await checkArticle({
    html: order.articleHtml,
    anchorText: order.anchorText,
    targetUrl: order.targetUrl,
    listing,
    topic: order.topic,
    buyerId: order.buyer,
    excludeId: order._id,
  });
  const flagged = isFlagged(result.findings);
  order.contentCheck = {
    at: new Date(),
    level: levelOf(result.findings),
    flagged,
    findings: result.findings,
    topics: result.topics,
    stats: result.stats,
    copies: result.copies,
    fingerprint: result.fingerprint,
    hasPrint: result.fingerprint.length > 0,
    review: flagged ? { status: 'open' } : undefined,
  };
  return order.contentCheck;
};

// What the buyer and the publisher see: no other customers' orders.
export const publicCheck = (check, role) => {
  if (!check?.at) return null;
  const { fingerprint: _f, copies, review, ...rest } = check;
  return {
    ...rest,
    ...(role === 'admin' ? { copies, review } : { review: review ? { status: review.status, note: review.note } : undefined }),
  };
};
