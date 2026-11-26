import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import Flag from '@/components/ui/Flag';
import CountUp from '@/components/motion/CountUp';
import RotatingWord from '@/components/motion/RotatingWord';
import HeroVisual from './HeroVisual';

const DR_OPTIONS = [
  ['', 'Any DR'],
  ['20', 'DR 20+'],
  ['30', 'DR 30+'],
  ['50', 'DR 50+'],
  ['70', 'DR 70+'],
];

const WORDS = ['SaaS', 'finance', 'health', 'travel', 'crypto', 'real estate', 'tech'];

const selectCls =
  'h-12 w-full cursor-pointer appearance-none rounded-xl border border-line bg-canvas px-3.5 text-[15px] text-ink outline-none transition focus:border-brand-500 focus:bg-surface focus:ring-4 focus:ring-brand-500/10';

// The hero: an ivory page with a serif headline, the search that opens the
// publisher list, live numbers, and an animated picture of an order going
// live. The search is a plain GET form, so it works before JavaScript loads.
const HomeHero = ({ taxonomy, stats }) => {
  const countries = [...taxonomy.countries].sort((a, b) => a.name.localeCompare(b.name));
  const quickCountries = ['us', 'gb', 'ca', 'au', 'in', 'ae'].map((c) => taxonomy.countries.find((x) => x.code === c)).filter(Boolean);

  return (
    <section className="relative overflow-hidden border-b border-line bg-page">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10">
        <div className="text-center lg:text-left">
          <p className="fade-up mb-7 inline-flex items-center gap-3 text-[12px] font-medium uppercase tracking-[0.18em] text-ink-faint">
            <span className="h-px w-8 bg-accent-400" aria-hidden="true" />
            Reviewed publishers · Checked links
            <span className="h-px w-8 bg-accent-400 lg:hidden" aria-hidden="true" />
          </p>
          <h1 className="fade-up text-[44px] font-medium leading-[1.02] text-ink [animation-delay:80ms] sm:text-[64px] lg:text-[76px]">
            Guest posts on <span className="marker">real sites</span>
          </h1>
          <p className="fade-up mt-4 font-display text-[26px] text-ink-soft [animation-delay:140ms] sm:text-[34px]">
            for <RotatingWord words={WORDS} className="text-ink" /> brands
          </p>
          <p className="fade-up mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-soft [animation-delay:200ms] lg:mx-0">
            Search publishers by niche, country and authority, compare checked DR, DA and traffic, and order with one form. Every link is checked when it goes live, then every month.
          </p>

          <form action="/sites" method="get" className="fade-up mx-auto mt-9 max-w-2xl rounded-2xl border border-line bg-surface p-2.5 shadow-[var(--shadow-pop)] [animation-delay:260ms] lg:mx-0">
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-[1.3fr_1.2fr_0.8fr_auto]">
              <label className="sr-only" htmlFor="hero-niche">Niche</label>
              <select id="hero-niche" name="niche" defaultValue="" className={selectCls}>
                <option value="">All niches</option>
                {taxonomy.niches.map((n) => <option key={n.slug} value={n.slug}>{n.name}</option>)}
              </select>
              <label className="sr-only" htmlFor="hero-country">Country</label>
              <select id="hero-country" name="country" defaultValue="" className={selectCls}>
                <option value="">All countries</option>
                {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
              <label className="sr-only" htmlFor="hero-dr">Minimum DR</label>
              <select id="hero-dr" name="minDR" defaultValue="" className={selectCls}>
                {DR_OPTIONS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
              </select>
              <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-semibold text-on-brand transition hover:bg-brand-700">
                <Search size={18} /> Find sites
              </button>
            </div>
          </form>

          <div className="fade-up mt-5 flex flex-wrap items-center justify-center gap-2 text-[13px] text-ink-faint [animation-delay:320ms] lg:justify-start">
            <span>Popular:</span>
            {quickCountries.map((c) => (
              <Link key={c.code} href={`/sites/country/${c.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-ink-soft transition hover:border-brand-300 hover:text-brand-700">
                <Flag code={c.code} name={c.name} /> {c.name}
              </Link>
            ))}
          </div>

          <dl className="fade-up mx-auto mt-11 grid max-w-xl grid-cols-3 divide-x divide-line border-y border-line [animation-delay:380ms] lg:mx-0">
            {[
              [stats.sites, 'Live publishers'],
              [stats.countries, 'Countries'],
              [stats.niches, 'Niches'],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse px-4 py-4 text-center first:pl-0 lg:text-left">
                <dt className="mt-0.5 text-[12px] uppercase tracking-[0.12em] text-ink-faint">{label}</dt>
                <dd className="font-display text-3xl font-medium text-ink sm:text-4xl"><CountUp value={value} /></dd>
              </div>
            ))}
          </dl>

          <Link href="/sites" className="group mt-7 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
            Browse all publishers <ArrowRight size={16} className="transition group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="relative hidden sm:block">
          {/* A thin brass circle behind the picture */}
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent-300/60" />
          <div aria-hidden="true" className="orbit pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2">
            <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-accent-400" />
          </div>
          <HeroVisual />
        </div>
      </div>
    </section>
  );
};

export default HomeHero;
