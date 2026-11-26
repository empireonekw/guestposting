import Link from 'next/link';
import { ChevronLeft, ChevronRight, BadgeCheck, CornerDownRight, Star, Info } from 'lucide-react';
import BuyButton from '@/components/site/BuyButton';
import { SaveButton } from '@/components/buying/ListButtons';
import SellerBadges, { AwayNotice } from './SellerBadges';
import Stars from './Stars';
import { compact, money } from '@/lib/format';
import { MIN_SAMPLE, replyTimeText, STATS_WINDOW_DAYS } from '@/data/badges';

// The public seller page (Module 7): what they earned, how they deliver,
// their sites and their reviews.

const day = (d) => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const month = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const Tile = ({ label, value, note }) => (
  <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
    <p className="text-[13px] text-ink-soft">{label}</p>
    <p className={`mt-1 font-bold tabular-nums ${value === null ? 'text-[15px] text-ink-faint' : 'text-2xl text-ink'}`}>{value === null ? 'Not enough orders yet' : value}</p>
    {note && <p className="mt-0.5 text-[12px] text-ink-faint">{note}</p>}
  </div>
);

const SellerProfile = ({ data, pathId }) => {
  const { seller, stats, listings, totalListings, reviews, byRating, total, page, pages } = data;
  const pageHref = (p) => `/seller/${pathId}${p > 1 ? `?page=${p}` : ''}#reviews`;
  const reply = replyTimeText(stats.responseHours);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        <Link href="/sites" className="hover:text-ink">Publishers</Link>
        <ChevronRight size={12} />
        <span className="text-ink-soft">{seller.name}</span>
      </nav>

      <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="bg-brand-gradient flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl text-3xl font-bold text-on-brand" aria-hidden="true">
          {seller.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight text-ink sm:text-3xl">{seller.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <Star size={15} className="fill-amber-400 text-amber-400" aria-hidden="true" />
              {stats.reviews ? <><span className="font-semibold text-ink">{stats.rating.toFixed(1)}</span> from {stats.reviews} review{stats.reviews === 1 ? '' : 's'}</> : 'No reviews yet'}
            </span>
            <span>Member since {month(seller.memberSince)}</span>
            <span>{totalListings} site{totalListings === 1 ? '' : 's'}</span>
          </p>
          <SellerBadges badges={seller.badges} className="mt-2.5" />
        </div>
      </header>

      <AwayNotice vacation={seller.vacation} className="mt-6" />

      <section aria-labelledby="record-h" className="mt-8">
        <h2 id="record-h" className="mb-3 text-lg font-semibold text-ink">Track record</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Tile label="Completed orders" value={stats.completed.toLocaleString()} note="All time" />
          <Tile label="Delivered on time" value={stats.onTimePct === null ? null : `${stats.onTimePct}%`} note={stats.onTimePct === null ? null : `Of ${stats.deliveries} in ${STATS_WINDOW_DAYS} days`} />
          <Tile label="Average delivery" value={stats.deliveryDays === null ? null : `${stats.deliveryDays} day${stats.deliveryDays === 1 ? '' : 's'}`} />
          <Tile label="Replies" value={reply} note={reply ? 'Usual time to answer' : null} />
          <Tile label="Links still live" value={stats.linksLivePct === null ? null : `${stats.linksLivePct}%`} note={stats.linksLivePct === null ? null : `Of ${stats.linksTracked} we check monthly`} />
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[12px] text-ink-faint">
          <Info size={13} className="mt-0.5 shrink-0" /> Worked out from this publisher{'’'}s orders, our link checks and their messages. Shown once there are at least {MIN_SAMPLE} to go by.
        </p>
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-labelledby="sites-h" className="min-w-0">
          <h2 id="sites-h" className="mb-3 text-lg font-semibold text-ink">Sites</h2>
          {listings.length === 0 ? (
            <p className="rounded-2xl border border-line p-8 text-center text-[14px] text-ink-faint">No live sites right now.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
              {listings.map((l) => (
                <li key={l._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <Link href={`/sites/${l.domain}`} className="inline-flex max-w-full items-center gap-1.5 text-[15px] font-semibold text-ink hover:text-brand-700">
                      <span className="truncate">{l.domain}</span>
                      {l.isVerified && <BadgeCheck size={15} className="shrink-0 text-brand-600" aria-label="Verified owner" />}
                    </Link>
                    <p className="text-[12px] text-ink-faint">DR {l.dr || '–'} · DA {l.da || '–'} · {compact(l.traffic)} traffic · {l.linkType === 'nofollow' ? 'nofollow' : 'dofollow'} · {l.turnaroundDays ?? 3} day{l.turnaroundDays === 1 ? '' : 's'}</p>
                  </div>
                  <span className="text-[16px] font-semibold tabular-nums text-ink">{money(l.price)}</span>
                  <SaveButton listing={l} />
                  <BuyButton listing={l} />
                </li>
              ))}
            </ul>
          )}
          {totalListings > listings.length && <p className="mt-2 text-[13px] text-ink-faint">Showing {listings.length} of {totalListings} sites.</p>}
        </section>

        <section id="reviews" aria-labelledby="reviews-h" className="min-w-0 scroll-mt-24">
          <h2 id="reviews-h" className="mb-3 text-lg font-semibold text-ink">Reviews</h2>
          {total === 0 ? (
            <p className="rounded-2xl border border-line p-8 text-center text-[14px] text-ink-faint">No reviews yet. Buyers can leave one after a completed order.</p>
          ) : (
            <>
              <ul className="mb-5 space-y-1.5 rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]" aria-label="Reviews by rating">
                {byRating.map((r) => (
                  <li key={r.rating} className="grid grid-cols-[52px_1fr_32px] items-center gap-3 text-[13px]" title={`${r.count} of ${total} reviews`}>
                    <span className="text-ink-soft">{r.rating} star{r.rating === 1 ? '' : 's'}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-line-soft"><span className="block h-full rounded-full bg-brand-500" style={{ width: `${(r.count / total) * 100}%` }} /></span>
                    <span className="text-right tabular-nums text-ink">{r.count}</span>
                  </li>
                ))}
              </ul>
              <ul className="space-y-3">
                {reviews.map((r) => (
                  <li key={r._id} className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Stars rating={r.rating} />
                      <span className="text-[12px] text-ink-faint">{day(r.createdAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-[14px] text-ink">{r.comment}</p>
                    <p className="mt-1.5 text-[12px] text-ink-faint">{r.buyer.name}{r.site ? ` · ${r.site}` : ''}</p>
                    {r.reply && (
                      <div className="mt-3 flex gap-2 rounded-xl bg-canvas p-3">
                        <CornerDownRight size={15} className="mt-0.5 shrink-0 text-ink-faint" />
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-ink">{seller.name} replied <span className="font-normal text-ink-faint">{day(r.reply.at)}</span></p>
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-ink-soft">{r.reply.text}</p>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <nav aria-label="Review pages" className="mt-4 flex items-center justify-between text-[13px]">
                  {page > 1 ? <Link href={pageHref(page - 1)} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"><ChevronLeft size={14} /> Newer</Link> : <span />}
                  <span className="text-ink-faint">Page {page} of {pages}</span>
                  {page < pages ? <Link href={pageHref(page + 1)} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">Older <ChevronRight size={14} /></Link> : <span />}
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default SellerProfile;
