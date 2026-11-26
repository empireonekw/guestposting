import Link from 'next/link';
import {
  ArrowRight, Search, FileText, Rocket, BadgeCheck, Newspaper, Link2, Bitcoin, Star, TrendingUp, Zap, Megaphone, MapPin, Boxes,
  ShieldCheck, Activity, Award, ClipboardCheck, RefreshCw, CheckCircle2, Store,
} from 'lucide-react';
import HomeHero from './HomeHero';
import Marquee from './Marquee';
import CountryBrowser from './CountryBrowser';
import FreshSites from './FreshSites';
import GlowCursor from '@/components/motion/GlowCursor';
import Contact from '@/components/landing/Contact';
import Badge from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/Button';

const POPULAR_NICHES = [
  'technology-gadgets', 'business', 'finance', 'health', 'saas', 'travel-tourism', 'real-estate', 'crypto-blockchain',
  'digital-marketing', 'home-garden', 'education', 'lifestyle',
];

const LISTS = [
  { slug: 'premium', icon: Star, title: 'Premium sites', text: 'DR 70+ publishers' },
  { slug: 'organic-traffic', icon: TrendingUp, title: 'Real traffic', text: '5,000+ visitors a month' },
  { slug: 'google-news', icon: Newspaper, title: 'Google News', text: 'News-approved publishers' },
  { slug: 'link-insertion', icon: Link2, title: 'Link insertions', text: 'Links in existing posts' },
  { slug: 'crypto', icon: Bitcoin, title: 'Crypto', text: 'Crypto and Web3 friendly' },
  { slug: 'fast-turnaround', icon: Zap, title: 'Fast publishing', text: 'Live within a day' },
];

const STEPS = [
  { icon: Search, title: 'Find a site', text: 'Filter publishers by niche, country, DR, traffic and price.' },
  { icon: FileText, title: 'Order with one form', text: 'Paste your article or the topic, the target URL and the anchor text.' },
  { icon: Rocket, title: 'Get published', text: 'The publisher posts it and sends you the live link.' },
  { icon: BadgeCheck, title: 'We check the link', text: 'Right away and then every month, for as long as it is promised.' },
];

const SectionHead = ({ eyebrow, title, text, action, center = false }) => (
  <div className={`reveal mb-10 flex flex-col gap-4 ${center ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
    <div className="max-w-2xl">
      {eyebrow && (
        <p className={`mb-3 inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-brand-700 ${center ? 'justify-center' : ''}`}>
          <span className="h-0.5 w-6 bg-brand-600" aria-hidden="true" /> {eyebrow}
        </p>
      )}
      <h2 className="text-3xl font-extrabold leading-tight text-ink sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-[16px] leading-relaxed text-ink-soft">{text}</p>}
    </div>
    {action}
  </div>
);

// Why buy here: what the platform really does, nothing it doesn't.
const Features = () => (
  <section className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
    <SectionHead center eyebrow="Why Guest Posting" title={<>Links you can <span className="marker">trust</span>, not just buy</>} text="Every step is checked, so you know what you are paying for and that it stays live." />
    <div className="grid gap-4 md:grid-cols-6">
      <div className="reveal glow-card group relative overflow-hidden rounded-3xl raised-card bg-surface p-7 md:col-span-4">
        <div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--edge)] bg-brand-600 text-on-brand"><ClipboardCheck size={20} /></span>
            <h3 className="mt-5 text-xl font-bold text-ink">Numbers checked by our team</h3>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ink-soft">DR, DA, traffic and spam score are checked and dated, so sellers can&rsquo;t simply type in what they like. Every site is reviewed before it goes live.</p>
          </div>
          <ul className="space-y-2" aria-label="Example of checked numbers">
            {[['Domain Rating', '72'], ['Organic traffic', '48.2K'], ['Spam score', '2%']].map(([k, v]) => (
              <li key={k} className="flex min-w-52 items-center justify-between gap-6 rounded-xl border border-line bg-canvas px-4 py-2.5 text-[13px]">
                <span className="text-ink-soft">{k}</span>
                <span className="flex items-center gap-1.5 font-bold text-ink">{v} <CheckCircle2 size={14} className="text-accent-600" /></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="reveal raised-card relative overflow-hidden rounded-3xl bg-aurora p-7 text-white md:col-span-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-night"><Activity size={20} /></span>
        <h3 className="mt-5 text-xl font-bold">Every link, every month</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-mist/80">We open the page when it goes live and again every month: link there, dofollow, right anchor.</p>
        <div className="mt-6 flex items-center gap-2" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="relative flex h-7 w-7 items-center justify-center rounded-full bg-lavender/15">
              <span className="animate-ping-slow absolute inset-0 rounded-full bg-lavender/40" style={{ animationDelay: `${i * 0.35}s` }} />
              <CheckCircle2 size={15} className="relative text-lavender" />
            </span>
          ))}
        </div>
      </div>
      {[
        { icon: RefreshCw, title: 'Link guarantee', text: 'If a link is removed, the publisher must restore it, or you get a replacement or a refund.' },
        { icon: Award, title: 'Sellers you can judge', text: 'Ratings, on-time delivery, reply time and badges come from real orders, not from the seller.' },
        { icon: Boxes, title: 'Or let us do it', text: 'Choose a link package and our team picks the sites that match it.' },
      ].map(({ icon: Icon, title, text }, i) => (
        <div key={title} className="reveal glow-card group lift rounded-3xl raised-card bg-surface p-7  md:col-span-2" style={{ animationRangeStart: `entry ${i * 8}%` }}>
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--edge)] bg-lavender text-night transition group-hover:bg-brand-600"><Icon size={20} /></span>
          <h3 className="mt-5 text-lg font-bold text-ink">{title}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{text}</p>
        </div>
      ))}
    </div>
  </section>
);

const HowItWorks = () => (
  <section className="relative overflow-hidden bg-canvas">
    <div aria-hidden="true" className="bg-dots absolute inset-0 [mask-image:linear-gradient(180deg,#000,transparent)]" />
    <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
      <SectionHead center eyebrow="How it works" title="From search to live link in four steps" />
      <div className="relative">
        {/* The line that fills in as you scroll */}
        <div aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-0.5 rounded-full bg-line lg:block">
          <div className="grow-on-scroll h-full rounded-full bg-brand-gradient" />
        </div>
        <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="reveal flex flex-col items-center text-center" style={{ animationRangeStart: `entry ${i * 10}%` }}>
              <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--edge)] bg-brand-600 text-on-brand shadow-[4px_4px_0_0_var(--edge-shadow)]">
                <Icon size={22} />
                <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-night bg-lavender text-[12px] font-extrabold text-night">{i + 1}</span>
              </span>
              <h3 className="mt-5 text-lg font-bold text-ink">{title}</h3>
              <p className="mt-1.5 max-w-60 text-[15px] leading-relaxed text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  </section>
);

const HomePage = ({ taxonomy, counts, stats, services, fresh = [] }) => {
  const nicheTotal = (n) => (counts.niches[n.slug] || 0) + n.children.reduce((s, c) => s + (counts.niches[c.slug] || 0), 0);
  const niches = POPULAR_NICHES.map((s) => taxonomy.niches.find((n) => n.slug === s)).filter(Boolean);

  return (
    <>
      <GlowCursor />
      <div aria-hidden="true" className="scroll-progress fixed inset-x-0 top-0 z-[60] h-0.5 origin-left scale-x-0 bg-brand-gradient" />
      <HomeHero taxonomy={taxonomy} stats={stats} />
      <Marquee taxonomy={taxonomy} counts={counts} nicheTotal={nicheTotal} />

      <Features />

      <FreshSites listings={fresh} />

      <HowItWorks />

      {/* Ready-made lists */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
        <SectionHead
          eyebrow="Start here"
          title="Ready-made publisher lists"
          text="Jump straight to the sites that fit your campaign."
          action={<Link href="/sites" className={buttonClass({ variant: 'secondary' })}>All publishers <ArrowRight size={16} /></Link>}
        />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {LISTS.map(({ slug, icon: Icon, title, text }) => (
            <Link key={slug} href={`/sites/${slug}`} className="reveal glow-card group relative overflow-hidden rounded-2xl raised-card bg-surface p-5  sm:p-6">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-brand-gradient transition-transform duration-500 group-hover:scale-x-100" />
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[var(--edge)] bg-lavender text-night transition group-hover:bg-brand-600">
                <Icon size={19} />
              </span>
              <span className="flex items-center justify-between gap-2 text-[16px] font-bold text-ink">{title} <ArrowRight size={16} className="text-brand-600 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></span>
              <span className="mt-0.5 block text-[13px] text-ink-soft">{text}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Browse by country */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
          <SectionHead
            eyebrow="By country"
            title="Reach readers where your customers are"
            text="Sites appear under a country when it is their home market or one of their top three traffic sources."
            action={<Link href="/sites/country" className={buttonClass({ variant: 'secondary' })}>All countries <ArrowRight size={16} /></Link>}
          />
          <div className="reveal"><CountryBrowser countries={taxonomy.countries} continents={taxonomy.continents} counts={counts.countries} /></div>
        </div>
      </section>

      {/* Popular niches */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
        <SectionHead
          eyebrow="By niche"
          title="Popular niches"
          text={`${taxonomy.niches.length} niches and their sub-niches, from SaaS to plumbing.`}
          action={<Link href="/sites/niche" className={buttonClass({ variant: 'secondary' })}>All niches <ArrowRight size={16} /></Link>}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {niches.map((n) => (
            <Link key={n.slug} href={`/sites/niche/${n.slug}`} className="reveal group flex items-center justify-between gap-3 rounded-xl raised-card bg-surface px-4 py-3.5  hover:bg-brand-50/60">
              <span className="text-sm font-semibold text-ink group-hover:text-brand-700">{n.name}</span>
              <span className="rounded-full bg-line-soft px-2 py-0.5 text-[12px] font-medium tabular-nums text-ink-soft group-hover:bg-surface">{nicheTotal(n).toLocaleString()}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Services */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
          <SectionHead eyebrow="Services" title="Everything for off-page SEO" action={<Link href="/services" className={buttonClass({ variant: 'secondary' })}>All services <ArrowRight size={16} /></Link>} />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: FileText, title: 'Guest posts', text: 'A new article with your link on a relevant site.', href: '/sites' },
              { icon: Link2, title: 'Link insertions', text: 'Your link added to an article that is already live.', href: '/services/niche-edits' },
              { icon: Boxes, title: 'Link packages', text: 'Choose a size and our team picks the sites.', href: '/packages' },
              { icon: Megaphone, title: 'Press releases', text: 'Distribution to news sites.', ...(services?.kinds.press_release ? { href: '/services/press-releases' } : { soon: true }) },
              { icon: MapPin, title: 'Local citations', text: 'Business listings by country.', ...(services?.kinds.citations ? { href: '/services/local-citations' } : { soon: true }) },
            ].map(({ icon: Icon, title, text, href, soon }) => {
              const body = (
                <>
                  <span className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${soon ? 'bg-line-soft text-ink-faint' : 'border-2 border-[var(--edge)] bg-lavender text-night transition group-hover:bg-brand-600'}`}><Icon size={19} /></span>
                  <span className="flex items-center gap-2 font-bold text-ink">{title} {soon && <Badge>Soon</Badge>}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{text}</span>
                </>
              );
              return soon ? (
                <div key={title} className="reveal rounded-2xl border border-dashed border-line bg-surface/60 p-6">{body}</div>
              ) : (
                <Link key={title} href={href} className="reveal glow-card group rounded-2xl raised-card bg-surface p-6 ">{body}</Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Two calls to action: buyers and sellers */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="reveal raised-card bg-aurora grain relative isolate overflow-hidden rounded-[28px] px-7 py-10 sm:px-10 sm:py-12">
            <div aria-hidden="true" className="absolute -right-10 -top-10 -z-10 h-40 w-40 rounded-full bg-brand-600" />
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white"><ShieldCheck size={20} /></span>
            <h2 className="mt-5 text-2xl font-extrabold text-white sm:text-3xl">Ready to build real authority?</h2>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-mist/80">Find a site in your niche and order with one form. You only approve once your link is live.</p>
            <Link href="/sites" className="group relative mt-7 inline-flex h-12 items-center gap-2 overflow-hidden rounded-xl border-2 border-night bg-lavender px-6 font-bold text-night shadow-[4px_4px_0_0_#ff5b24] transition hover:-translate-x-px hover:-translate-y-px active:translate-x-1 active:translate-y-1 active:shadow-none">
              <span aria-hidden="true" className="shine absolute inset-0" /> <span className="relative">Find sites</span> <ArrowRight size={16} className="relative transition group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="reveal raised-lg relative isolate overflow-hidden rounded-[28px] bg-lavender px-7 py-10 sm:px-10 sm:py-12">
            <div aria-hidden="true" className="absolute -bottom-12 -right-12 -z-10 h-44 w-44 rotate-12 rounded-[2.5rem] bg-brand-600" />
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-night bg-white text-night"><Store size={20} /></span>
            <h2 className="mt-5 text-2xl font-extrabold text-night sm:text-3xl">Own a website? Sell guest posts on it.</h2>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-night/75">List your sites for free, set your own prices and get orders from SEO teams and agencies.</p>
            <Link href="/register" className="group mt-7 inline-flex h-12 items-center gap-2 rounded-xl border-2 border-night bg-night px-6 font-bold text-mist shadow-[4px_4px_0_0_#ffffff] transition hover:-translate-x-px hover:-translate-y-px active:translate-x-1 active:translate-y-1 active:shadow-none">
              Add your website <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      <Contact />
    </>
  );
};

export default HomePage;
