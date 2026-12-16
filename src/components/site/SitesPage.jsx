import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import connectDB from '@/server/db';
import { getTaxonomy } from '@/server/taxonomy';
import { searchListings, pagingFrom, countByCountry } from '@/server/listingSearch';
import Flag from '@/components/ui/Flag';
import { ValidationError } from '@/server/validate';
import SitesExplorer from './SitesExplorer';
import JsonLd from '@/components/seo/JsonLd';
import { breadcrumbLd, abs } from '@/lib/seo';

// URL search params as plain strings (the first value of repeated keys).
export const readParams = (searchParams) =>
  Object.fromEntries(
    Object.entries(searchParams || {})
      .map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])
      .filter(([, v]) => typeof v === 'string' && v !== ''),
  );

// A server-rendered publisher list. `fixed` filters belong to the page itself
// (a niche, a country, a quick list) and are always applied.
// `countryChips`: a row of country flags with how many of the page's sites
// each country has; one click filters to that country.
const SitesPage = async ({ searchParams, fixed = {}, title, intro, basePath, crumbs = [], countryChips = false, children }) => {
  const params = readParams(await searchParams);
  // A page's own filters can't be overridden from the address bar.
  Object.keys(fixed).forEach((k) => delete params[k]);

  const taxonomy = await getTaxonomy();
  const paging = pagingFrom(params);
  let data = { listings: [], total: 0, page: 1, pages: 1, limit: paging.limit };
  let error = null;
  let countries = [];
  try {
    await connectDB();
    [data, countries] = await Promise.all([
      searchListings({ ...params, ...fixed }, paging),
      countryChips ? countByCountry(fixed) : [],
    ]);
  } catch (e) {
    if (e instanceof ValidationError) error = e.message;
    else {
      console.error(e);
      error = 'We could not load publishers right now. Please try again in a minute.';
    }
  }

  // For search engines: where this page sits, and the websites it lists.
  const ld = [
    breadcrumbLd([
      { name: 'Home', path: '/' },
      { name: 'Publishers', path: '/sites' },
      ...crumbs.map((c) => ({ name: c.label, path: c.href || basePath })),
    ].filter((c, i, all) => all.findIndex((x) => x.path === c.path) === i)),
    data.listings.length > 0 && {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: title,
      numberOfItems: data.total,
      itemListElement: data.listings.slice(0, 50).map((l, i) => ({
        '@type': 'ListItem',
        position: (data.page - 1) * data.limit + i + 1,
        url: abs(`/sites/${l.domain}`),
        name: l.domain,
      })),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <JsonLd data={ld} />
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        <Link href="/sites" className="hover:text-ink">Publishers</Link>
        {crumbs.map((c) => (
          <span key={c.href || c.label} className="inline-flex items-center gap-1">
            <ChevronRight size={12} />
            {c.href ? <Link href={c.href} className="hover:text-ink">{c.label}</Link> : <span className="text-ink-soft">{c.label}</span>}
          </span>
        ))}
      </nav>
      <h1 className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">{title}</h1>
      {intro && <p className="mt-2 max-w-3xl text-[15px] text-ink-soft">{intro}</p>}
      {children}
      {countries.length > 0 && (() => {
        const nameOf = new Map(taxonomy.countries.map((c) => [c.code, c.name]));
        const picked = String(params.country || '').split(',').filter(Boolean);
        const total = countries.reduce((sum, c) => sum + c.n, 0);
        // Keep the other filters; replace the country; back to page 1.
        const hrefFor = (code) => {
          const next = { ...params };
          delete next.page;
          if (code) next.country = code; else delete next.country;
          const qs = new URLSearchParams(next).toString();
          return qs ? `${basePath}?${qs}` : basePath;
        };
        const chip = (active) => `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors ${active ? 'border-brand-600 bg-brand-50 font-semibold text-brand-800' : 'border-line bg-surface text-ink-soft hover:border-brand-500 hover:text-ink'}`;
        return (
          <nav aria-label="Filter by country" className="mt-5 flex flex-wrap gap-2">
            <Link href={hrefFor('')} scroll={false} className={chip(!picked.length)}>
              All countries <span className="tabular-nums text-ink-faint">{total.toLocaleString()}</span>
            </Link>
            {countries.map((c) => (
              <Link key={c.code} href={hrefFor(c.code)} scroll={false} aria-current={picked.length === 1 && picked[0] === c.code ? 'true' : undefined} className={chip(picked.length === 1 && picked[0] === c.code)}>
                <Flag code={c.code} name={nameOf.get(c.code)} className="rounded-sm" />
                {nameOf.get(c.code) || c.code.toUpperCase()}
                <span className="tabular-nums text-ink-faint">{c.n.toLocaleString()}</span>
              </Link>
            ))}
          </nav>
        );
      })()}
      <div className="mt-6">
        <SitesExplorer data={data} params={params} fixed={fixed} taxonomy={taxonomy} basePath={basePath} error={error} />
      </div>
    </div>
  );
};

export default SitesPage;
