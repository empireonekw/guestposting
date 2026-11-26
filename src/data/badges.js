// Seller badges (Module 7). The four badges are fixed; an admin sets their
// names, rules and whether they are on (Admin -> Seller badges). These are
// the starting values.

// The rules a badge can use. `stat` is the field in User.sellerStats;
// dir 'min' means "at least", 'max' means "at most".
export const RULE_FIELDS = [
  { key: 'minCompleted', stat: 'completed', dir: 'min', label: 'Completed orders', unit: '', max: 100000, integer: true },
  { key: 'minBuyers', stat: 'buyers', dir: 'min', label: 'Different buyers', unit: '', max: 100000, integer: true },
  { key: 'minRating', stat: 'rating', dir: 'min', label: 'Average rating', unit: ' stars', max: 5, integer: false },
  { key: 'minReviews', stat: 'reviews', dir: 'min', label: 'Reviews', unit: '', max: 100000, integer: true },
  { key: 'minOnTime', stat: 'onTimePct', dir: 'min', label: 'Delivered on time', unit: '%', max: 100, integer: false },
  { key: 'maxDeliveryDays', stat: 'deliveryDays', dir: 'max', label: 'Average delivery time', unit: ' days', max: 60, integer: false },
  { key: 'maxResponseHours', stat: 'responseHours', dir: 'max', label: 'Usual reply time', unit: ' hours', max: 720, integer: false },
  { key: 'minLinksTracked', stat: 'linksTracked', dir: 'min', label: 'Links under guarantee', unit: '', max: 100000, integer: true },
  { key: 'minLinksLive', stat: 'linksLivePct', dir: 'min', label: 'Links kept live', unit: '%', max: 100, integer: false },
  { key: 'maxCancelRate', stat: 'cancelPct', dir: 'max', label: 'Orders declined or not delivered', unit: '%', max: 100, integer: false },
];

export const DEFAULT_BADGES = [
  {
    key: 'top_seller',
    name: 'Top Seller',
    description: 'Many happy buyers, high ratings and reliable delivery.',
    rules: { minCompleted: 10, minBuyers: 5, minRating: 4.7, minReviews: 5, minOnTime: 90, maxCancelRate: 10 },
  },
  {
    key: 'fast_delivery',
    name: 'Fast Delivery',
    description: 'Usually publishes within 2 days, and on time.',
    rules: { minCompleted: 5, minBuyers: 3, minOnTime: 95, maxDeliveryDays: 2 },
  },
  {
    key: 'quick_reply',
    name: 'Quick to Reply',
    description: 'Answers buyers’ messages within a few hours.',
    rules: { minCompleted: 3, maxResponseHours: 6 },
  },
  {
    key: 'link_keeper',
    name: 'Keeps Links Live',
    description: 'The links this publisher sold are still live.',
    rules: { minLinksTracked: 10, minLinksLive: 98 },
  },
];
export const BADGE_KEYS = DEFAULT_BADGES.map((b) => b.key);

// How many orders/messages a percentage or average needs before it is shown.
// With fewer, buyers see "Not enough orders yet" instead of a lucky 100%.
export const MIN_SAMPLE = 3;
// Delivery, cancellation and reply times look at this many days, so sellers
// can recover from a bad month.
export const STATS_WINDOW_DAYS = 180;

// One rule checked against a seller's stats. A stat with too little data
// (null) never passes.
export const checkRule = (field, wanted, stats) => {
  const current = stats?.[field.stat];
  const known = Number.isFinite(current);
  return { known, current: known ? current : null, met: known && (field.dir === 'min' ? current >= wanted : current <= wanted) };
};

// A badge with no rules is never given to anyone.
export const earnsBadge = (rules, stats) => {
  const used = RULE_FIELDS.filter((f) => Number.isFinite(rules?.[f.key]));
  return used.length > 0 && used.every((f) => checkRule(f, rules[f.key], stats).met);
};

const round = (n) => Math.round(n * 10) / 10;
export const ruleText = (field, wanted) => `${field.label}: ${field.dir === 'min' ? 'at least' : 'at most'} ${round(wanted)}${field.unit}`;

// "within 3 hours" / "about 2 days" for the usual reply time.
export const replyTimeText = (hours) => {
  if (!Number.isFinite(hours)) return null;
  if (hours < 1) return 'within an hour';
  if (hours < 24) return `within ${Math.ceil(hours)} hour${Math.ceil(hours) === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return `in about ${days} day${days === 1 ? '' : 's'}`;
};
