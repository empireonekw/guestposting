import Link from 'next/link';
import { BadgeCheck, TrendingUp, ArrowRight } from 'lucide-react';
import Flag from '@/components/ui/Flag';
import { compact, money } from '@/lib/format';

// A sliding row of real publishers from the list (highest DR first). Hover
// pauses it. Drawn twice so the loop is seamless; the copy is hidden from
// screen readers and keyboards.
const Card = ({ l, copy }) => (
  <Link
    href={`/sites/${l.domain}`}
    tabIndex={copy ? -1 : undefined}
    className="glow-card group flex w-72 shrink-0 flex-col rounded-2xl raised-card bg-surface p-5 "
  >
    <span className="flex items-center gap-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--edge)] bg-brand-600 text-[13px] font-extrabold uppercase text-on-brand">{l.domain.slice(0, 2)}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 truncate text-[15px] font-bold text-ink">
          <span className="truncate">{l.domain}</span>
          {l.isVerified && <BadgeCheck size={14} className="shrink-0 text-brand-600" />}
        </span>
        <span className="flex items-center gap-1.5 text-[12px] text-ink-faint">{l.country && <Flag code={l.country} />} {l.linkType === 'nofollow' ? 'Nofollow' : 'Dofollow'}</span>
      </span>
    </span>
    <span className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-center">
      {[['DR', l.dr || '–'], ['DA', l.da || '–'], ['Traffic', compact(l.traffic)]].map(([k, v]) => (
        <span key={k}>
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{k}</span>
          <span className="block text-[15px] font-bold tabular-nums text-ink">{v}</span>
        </span>
      ))}
    </span>
    <span className="mt-4 flex items-center justify-between">
      <span className="flex items-center gap-1 text-[12px] font-medium text-ink-soft"><TrendingUp size={13} /> Guest post</span>
      <span className="text-lg font-extrabold tabular-nums text-ink">{money(l.price)}</span>
    </span>
  </Link>
);

const FreshSites = ({ listings }) => {
  if (listings.length < 4) return null;
  return (
    <section aria-labelledby="fresh-h" className="overflow-hidden py-20 sm:py-28">
      <div className="reveal mx-auto mb-10 flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-brand-700"><span className="h-0.5 w-6 bg-brand-600" aria-hidden="true" /> On the marketplace</p>
          <h2 id="fresh-h" className="text-3xl font-extrabold leading-tight text-ink sm:text-4xl">Publishers you can order from today</h2>
        </div>
        <Link href="/sites?sort=dr_desc" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">See them all <ArrowRight size={16} className="transition group-hover:translate-x-1" /></Link>
      </div>
      <div className="mask-fade-x group flex">
        {[0, 1].map((copy) => (
          <div key={copy} aria-hidden={copy === 1 || undefined} className="animate-marquee flex shrink-0 gap-4 pr-4 [animation-duration:60s] group-hover:[animation-play-state:paused]">
            {listings.map((l) => <Card key={l._id} l={l} copy={copy === 1} />)}
          </div>
        ))}
      </div>
      <p className="mx-auto mt-4 max-w-7xl px-4 text-[11px] text-ink-faint sm:px-6">DR: Domain Rating by <a href="https://ahrefs.com/" target="_blank" rel="noopener noreferrer" className="underline">Ahrefs</a></p>
    </section>
  );
};

export default FreshSites;
