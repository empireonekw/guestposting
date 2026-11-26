import Link from 'next/link';
import Flag from '@/components/ui/Flag';

// Two rows that slide in opposite directions: niches, and countries with
// their flags. Each row is drawn twice so the loop has no seam; the copy is
// hidden from screen readers. Hovering pauses it.
const Row = ({ items, reverse = false }) => (
  <div className="mask-fade-x group flex overflow-hidden">
    {[0, 1].map((copy) => (
      <ul
        key={copy}
        aria-hidden={copy === 1 || undefined}
        className={`animate-marquee flex shrink-0 gap-3 pr-3 group-hover:[animation-play-state:paused] ${reverse ? '[animation-direction:reverse]' : ''}`}
      >
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href} tabIndex={copy === 1 ? -1 : undefined} className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-[var(--edge)] bg-surface px-4 py-1.5 text-[14px] font-semibold text-ink shadow-[2px_2px_0_0_var(--edge-shadow)] transition hover:bg-lavender hover:text-night">
              {it.flag && <Flag code={it.flag} name={it.label} />}
              {it.label}
              {it.count > 0 && <span className="text-[12px] text-ink-faint">{it.count.toLocaleString('en-US')}</span>}
            </Link>
          </li>
        ))}
      </ul>
    ))}
  </div>
);

const Marquee = ({ taxonomy, counts, nicheTotal }) => {
  const niches = taxonomy.niches.map((n) => ({ href: `/sites/niche/${n.slug}`, label: n.name, count: nicheTotal(n) }))
    .sort((a, b) => b.count - a.count).slice(0, 24);
  const countries = taxonomy.countries.map((c) => ({ href: `/sites/country/${c.slug}`, label: c.name, flag: c.code, count: counts.countries[c.code] || 0 }))
    .sort((a, b) => b.count - a.count).slice(0, 24);
  return (
    <section aria-label="Browse by niche and country" className="border-b border-line bg-canvas py-8">
      <div className="space-y-3">
        <Row items={niches} />
        <Row items={countries} reverse />
      </div>
    </section>
  );
};

export default Marquee;
