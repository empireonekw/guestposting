import { Trophy, Zap, MessageCircle, Link2, Palmtree } from 'lucide-react';

// The badges a seller has earned, and the "away" mark for vacation mode.

const ICONS = { top_seller: Trophy, fast_delivery: Zap, quick_reply: MessageCircle, link_keeper: Link2 };
export const badgeIcon = (key) => ICONS[key] || Trophy;

// `compact` shows icons only (publisher list), with the name on hover and
// for screen readers.
const SellerBadges = ({ badges = [], compact = false, className = '' }) => {
  if (!badges.length) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1 ${className}`}>
      {badges.map((b) => {
        const Icon = badgeIcon(b.key);
        const title = b.description ? `${b.name}: ${b.description}` : b.name;
        return compact ? (
          <span key={b.key} title={title} role="img" aria-label={b.name} className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <Icon size={12} aria-hidden="true" />
          </span>
        ) : (
          <span key={b.key} title={title} className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[12px] font-semibold text-brand-800">
            <Icon size={12} aria-hidden="true" /> {b.name}
          </span>
        );
      })}
    </span>
  );
};

const backOn = (until) => new Date(until).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// "Back Dec 1, 2026" / "Away"
export const awayShort = (vacation) => (vacation?.until ? `Back ${backOn(vacation.until)}` : 'Away');

export const AwayMark = ({ vacation, className = '' }) => (vacation ? (
  <span className={`inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-amber-800 ${className}`}>
    <Palmtree size={11} aria-hidden="true" /> {awayShort(vacation)}
  </span>
) : null);

export const AwayNotice = ({ vacation, className = '' }) => (vacation ? (
  <div className={`rounded-xl border border-amber-200 bg-amber-50 p-4 text-[14px] text-amber-900 ${className}`}>
    <p className="flex items-center gap-2 font-semibold">
      <Palmtree size={16} aria-hidden="true" /> {vacation.until ? `This publisher is away until ${backOn(vacation.until)}` : 'This publisher is away at the moment'}
    </p>
    {vacation.message && <p className="mt-1 break-words">{'“'}{vacation.message}{'”'}</p>}
    <p className="mt-1 text-[13px]">New orders open again when they are back. You can save the site for later.</p>
  </div>
) : null);

export default SellerBadges;
