import Link from 'next/link';
import {
  ChevronRight, Check, Link2, Megaphone, MapPin, ArrowRight, Star,
} from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Flag from '@/components/ui/Flag';
import { buttonClass } from '@/components/ui/Button';
import { compact, money } from '@/lib/format';
import { unitText } from '@/data/services';

// Pieces shared by the public service and package pages (Module 8).

export const KIND_ICON = { link_package: Link2, press_release: Megaphone, citations: MapPin };

export const Crumbs = ({ items }) => (
  <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
    <Link href="/" className="hover:text-ink">Home</Link>
    {items.map((c) => (
      <span key={c.label} className="inline-flex items-center gap-1">
        <ChevronRight size={12} />
        {c.href ? <Link href={c.href} className="hover:text-ink">{c.label}</Link> : <span className="text-ink-soft">{c.label}</span>}
      </span>
    ))}
  </nav>
);

export const PageHead = ({ title, text, action }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="max-w-3xl">
      <h1 className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">{title}</h1>
      {text && <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{text}</p>}
    </div>
    {action}
  </div>
);

// What a link package promises, in a few words each.
export const criteriaText = (c = {}, taxonomy) => {
  const names = new Map();
  taxonomy?.niches.forEach((n) => { names.set(n.slug, n.name); n.children.forEach((x) => names.set(x.slug, x.name)); });
  const out = [];
  out.push(c.product === 'link_insertion' ? 'Link insertions' : 'Guest posts');
  if (c.minDR) out.push(`Ahrefs DR ${c.minDR}+`);
  if (c.minTraffic) out.push(`${compact(c.minTraffic)}+ monthly visitors`);
  (c.niches || []).forEach((s) => out.push(names.get(s) || s));
  if (c.dofollow) out.push('Dofollow');
  if (c.articleIncluded) out.push('Article included');
  return out;
};

export const ServiceCard = ({ service, taxonomy, href }) => {
  const Icon = KIND_ICON[service.kind];
  const sizes = service.options.map((o) => o.quantity).sort((a, b) => a - b);
  const span = sizes[0] === sizes[sizes.length - 1] ? unitText(service.kind, sizes[0]) : `${sizes[0]}–${unitText(service.kind, sizes[sizes.length - 1])}`;
  const points = service.kind === 'link_package' ? criteriaText(service.criteria, taxonomy) : service.features.slice(0, 4);
  return (
    <Link href={href || `/packages/${service.slug}`} className={`group flex flex-col rounded-2xl border bg-surface p-6 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-brand-200 ${service.featured ? 'border-brand-300' : 'border-line'}`}>
      <span className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon size={18} /></span>
        {service.featured && <Badge tone="brand"><Star size={11} /> Popular</Badge>}
      </span>
      <span className="mt-4 text-lg font-semibold text-ink group-hover:text-brand-700">{service.name}</span>
      <span className="mt-1 text-sm leading-relaxed text-ink-soft">{service.summary}</span>
      <ul className="mt-4 space-y-1.5">
        {points.slice(0, 5).map((p) => <li key={p} className="flex items-start gap-2 text-[13px] text-ink-soft"><Check size={14} className="mt-0.5 shrink-0 text-brand-600" /> {p}</li>)}
      </ul>
      <span className="mt-auto flex items-end justify-between gap-3 pt-5">
        <span>
          <span className="block text-[12px] text-ink-faint">{span} · from</span>
          <span className="text-2xl font-bold tabular-nums text-ink">{money(service.priceFrom)}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">See sizes <ArrowRight size={15} /></span>
      </span>
    </Link>
  );
};

export const Steps = ({ steps }) => (
  <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {steps.map(([title, text], i) => (
      <li key={title} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-[13px] font-bold text-on-brand">{i + 1}</span>
        <h3 className="mt-3 font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</p>
      </li>
    ))}
  </ol>
);

// Shown when nothing of a kind is on sale yet.
export const NothingYet = ({ what }) => (
  <div className="rounded-2xl border border-dashed border-line p-10 text-center">
    <p className="text-[15px] font-semibold text-ink">No {what} on sale right now</p>
    <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">Tell us what you need and we&rsquo;ll get back to you, or pick your own sites from the publisher list.</p>
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      <Link href="/contact" className={buttonClass({})}>Contact us</Link>
      <Link href="/sites" className={buttonClass({ variant: 'secondary' })}>Browse publishers</Link>
    </div>
  </div>
);

export const CountryLinks = ({ codes, taxonomy, base }) => {
  const list = taxonomy.countries.filter((c) => codes.includes(c.code));
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {list.map((c) => (
        <li key={c.code}>
          <Link href={`${base}/${c.slug}`} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-ink hover:border-brand-200 hover:text-brand-700">
            <Flag code={c.code} name={c.name} /> {c.name}
          </Link>
        </li>
      ))}
    </ul>
  );
};

export const STEPS = {
  link_package: [
    ['Choose a size', 'Pick how many links you want and tell us which pages they should point to.'],
    ['We pick the sites', 'Our team chooses sites that match the package and orders the posts.'],
    ['Posts go live', 'You see every site and live link on your order page as it happens.'],
    ['We keep checking', 'Every link is checked when it goes live, then every month.'],
  ],
  press_release: [
    ['Send your news', 'Paste your press release, or tell us the news and our team writes it.'],
    ['We check it', 'If something is missing we ask before anything goes out.'],
    ['Distribution', 'Your news is sent to news sites.'],
    ['Report', 'You get a link to every publication on your order page.'],
  ],
  citations: [
    ['Send your business details', 'Name, address, phone, opening hours and a short description.'],
    ['We build the listings', 'Your business is added to directories for the country you choose.'],
    ['Same details everywhere', 'The same name, address and phone are used in every listing.'],
    ['Report', 'You get a link to every listing on your order page.'],
  ],
};
