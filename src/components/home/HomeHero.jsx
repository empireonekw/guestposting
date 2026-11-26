import Link from 'next/link';
import { Search, ShieldCheck, ArrowRight } from 'lucide-react';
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
  'h-12 w-full cursor-pointer appearance-none rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15';

// The dark hero: headline, the search that opens the publisher list, live
// numbers, and an animated picture of an order going live. The search is a
// plain GET form, so it works before any JavaScript loads.
const HomeHero = ({ taxonomy, stats }) => {
  const countries = [...taxonomy.countries].sort((a, b) => a.name.localeCompare(b.name));
  const quickCountries = ['us', 'gb', 'ca', 'au', 'in', 'ae'].map((c) => taxonomy.countries.find((x) => x.code === c)).filter(Boolean);

  return (
    <section className="bg-aurora grain relative isolate overflow-hidden">
      {/* A faint grid, and a tangerine stripe along the bottom edge */}
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(180deg,#000,transparent)]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-1.5 bg-brand-600" />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-8">
        <div className="text-center lg:text-left">
          <p className="fade-up mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[13px] font-medium text-mist lg:mx-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping-slow absolute inline-flex h-full w-full rounded-full bg-accent-400" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-400" />
            </span>
            Every publisher reviewed by our team
          </p>
          <h1 className="fade-up text-[40px] font-extrabold leading-[1.05] text-white [animation-delay:80ms] sm:text-6xl lg:text-[62px]">
            Guest posts on <span className="text-gradient sm:block">real sites</span>
            <span className="mt-3 block text-[30px] font-bold text-mist sm:text-[44px] lg:text-[48px]">
              for <RotatingWord words={WORDS} className="text-white" /> brands
            </span>
          </h1>
          <p className="fade-up mx-auto mt-6 max-w-xl text-base leading-relaxed text-mist/80 [animation-delay:160ms] sm:text-lg lg:mx-0">
            Search publishers by niche, country and authority, compare checked DR, DA and traffic, and order with one form. Every link is checked when it goes live, then every month.
          </p>

          <form action="/sites" method="get" className="fade-up mx-auto mt-8 max-w-2xl rounded-2xl border-2 border-night bg-surface p-2.5 shadow-[6px_6px_0_0_#ff5b24] [animation-delay:240ms] lg:mx-0">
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
              <button type="submit" className="group relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-night bg-brand-600 px-6 text-[15px] font-bold text-night shadow-[3px_3px_0_0_#14110f] transition hover:-translate-x-px hover:-translate-y-px hover:shadow-[5px_5px_0_0_#14110f] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none">
                <span aria-hidden="true" className="shine absolute inset-0" />
                <Search size={18} className="relative" /> <span className="relative">Find sites</span>
              </button>
            </div>
          </form>

          <div className="fade-up mt-5 flex flex-wrap items-center justify-center gap-2 text-[13px] text-mist/70 [animation-delay:320ms] lg:justify-start">
            <span>Popular:</span>
            {quickCountries.map((c) => (
              <Link key={c.code} href={`/sites/country/${c.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-mist transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10">
                <Flag code={c.code} name={c.name} /> {c.name}
              </Link>
            ))}
          </div>

          <dl className="fade-up mx-auto mt-10 grid max-w-xl grid-cols-3 gap-3 [animation-delay:400ms] lg:mx-0">
            {[
              [stats.sites, 'Live publishers'],
              [stats.countries, 'Countries'],
              [stats.niches, 'Niches'],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-4 text-center lg:text-left">
                <dt className="mt-0.5 text-[12px] font-medium text-mist/60">{label}</dt>
                <dd className="text-2xl font-extrabold text-white sm:text-3xl"><CountUp value={value} /></dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative hidden sm:block">
          {/* Turning rings behind the picture */}
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2">
            <div className="orbit absolute inset-0 rounded-full border border-white/10">
              <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-night bg-brand-600" />
            </div>
            <div className="orbit-reverse absolute inset-16 rounded-full border border-dashed border-white/10">
              <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-lavender" />
            </div>
          </div>
          {/* Solid shapes behind the picture */}
          <div aria-hidden="true" className="animate-float-slow pointer-events-none absolute -right-6 top-6 -z-10 h-40 w-40 rounded-full bg-brand-600" />
          <div aria-hidden="true" className="animate-float pointer-events-none absolute -left-4 bottom-16 -z-10 h-24 w-24 rotate-12 rounded-3xl bg-lavender" />
          <HeroVisual />
        </div>
      </div>

      <div className="mx-auto -mt-6 flex max-w-7xl justify-center px-4 pb-10 sm:px-6 lg:justify-start">
        <Link href="/sites" className="group inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-white">
          <ShieldCheck size={16} className="text-accent-400" /> Browse all publishers <ArrowRight size={16} className="transition group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
};

export default HomeHero;
