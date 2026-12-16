import { cache } from 'react';
import { notFound } from 'next/navigation';
import SitesPage from '@/components/site/SitesPage';
import SiteDetail from '@/components/site/SiteDetail';
import { SITE_LIST_BY_SLUG } from '@/data/siteLists';
import connectDB from '@/server/db';
import Listing from '@/server/models/Listing';
import { SELLER_FIELDS } from '@/server/reputation';
import { getTaxonomy } from '@/server/taxonomy';
import { PUBLIC_FIELDS, toPlain, hiddenSellerIds, withPublicSellers } from '@/server/listingSearch';
import JsonLd from '@/components/seo/JsonLd';
import { breadcrumbLd, abs } from '@/lib/seo';
import { siteMetrics } from '@/lib/siteMetrics';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

// /sites/<list> shows a ready-made list (google-news, casino …);
// /sites/<domain> shows one website. Domains always contain a dot.
const isDomain = (slug) => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(slug);

// Every live offer for a domain: verified sellers first, then cheapest.
// Cached per request: the page and its metadata share one lookup.
const loadSite = cache(async (domain) => {
  await connectDB();
  const suspended = await hiddenSellerIds();
  let rows = await Listing.find({
    domain: domain.toLowerCase(),
    status: 'approved',
    isDeleted: { $ne: true },
    ...(suspended.length ? { seller: { $nin: suspended } } : {}),
  })
    .select(`${PUBLIC_FIELDS} sheet.importedAt`)
    .populate('seller', SELLER_FIELDS)
    .sort({ isVerified: -1, price: 1 })
    .lean();
  if (!rows.length) return null;
  // A domain sold both as a guest post and as manual links (profile,
  // forum…): this page is about the guest post.
  if (rows.some((r) => !r.linkKind || r.linkKind === 'guest_post')) {
    rows = rows.filter((r) => !r.linkKind || r.linkKind === 'guest_post');
  }
  // Only our sheet-imported copy: kept out of Google (see sitemap.js).
  const noindex = rows.every((r) => r.sheet?.importedAt);
  rows.forEach((r) => { delete r.sheet; });
  // A publisher who is away goes after the ones who can take the order.
  const shown = toPlain(await withPublicSellers(rows)).sort((a, b) => Number(!!a.seller?.vacation) - Number(!!b.seller?.vacation));
  const [main, ...others] = shown;
  return { main, others, noindex };
});

// "Buy a guest post on x.com for $77: DR 87, DA 54, PA 66, Top 50K
// traffic, 22 years old, dofollow." Only numbers we actually have.
const siteDescription = (l) => {
  const m = siteMetrics(l);
  const parts = [
    m.dr.text !== '–' && `DR ${m.dr.text}`,
    m.da.text !== '–' && `DA ${m.da.text}`,
    m.pa.text !== '–' && `PA ${m.pa.text}`,
    m.traffic.text !== '–' && `${m.traffic.text}${m.traffic.band ? ' traffic' : ' monthly visitors'}`,
    m.age.text !== '–' && `${m.age.text.replace(/y$/, ' years').replace(/mo$/, ' months')} old`,
    l.linkType && `${l.linkType} links`,
  ].filter(Boolean);
  return `Buy a guest post on ${l.domain} from $${l.price}${parts.length ? `: ${parts.join(', ')}` : ''}. Checked publisher on ${BRAND.name}.`.slice(0, 300);
};

// One website as a product: a guest post on it, with every seller's offer.
const siteLd = ({ main, others }) => {
  const offers = [main, ...others].map((l) => ({
    '@type': 'Offer',
    price: String(l.price),
    priceCurrency: 'USD',
    availability: l.seller?.vacation ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    url: abs(`/sites/${main.domain}`),
    seller: { '@type': 'Organization', name: l.seller?.name || 'Publisher' },
  }));
  const prices = offers.map((o) => Number(o.price));
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `Guest post on ${main.domain}`,
      description: siteDescription(main),
      sku: main.domain,
      category: 'Guest post',
      brand: { '@type': 'Brand', name: main.domain },
      url: abs(`/sites/${main.domain}`),
      offers: offers.length > 1
        ? { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: String(Math.min(...prices)), highPrice: String(Math.max(...prices)), offerCount: offers.length, offers }
        : offers[0],
    },
    breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Publishers', path: '/sites' }, { name: main.domain, path: `/sites/${main.domain}` }]),
  ];
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  if (isDomain(slug)) {
    const site = await loadSite(slug).catch(() => null);
    if (!site) return {};
    const l = site.main;
    const title = `${l.domain}: guest post and link insertion`;
    const description = siteDescription(l);
    return {
      title,
      description,
      alternates: { canonical: `/sites/${l.domain}` },
      ...(site.noindex ? { robots: { index: false, follow: true } } : {}),
      openGraph: { type: 'website', url: `/sites/${l.domain}`, title, description },
      twitter: { card: 'summary_large_image', title, description },
    };
  }
  const list = SITE_LIST_BY_SLUG[slug];
  if (!list) return {};
  return { title: list.title, description: list.description, alternates: { canonical: `/sites/${slug}` } };
}

export default async function Page({ params, searchParams }) {
  const { slug } = await params;

  if (isDomain(slug)) {
    const [site, taxonomy] = await Promise.all([loadSite(slug), getTaxonomy()]);
    if (!site) notFound();
    return (
      <>
        <JsonLd data={siteLd(site)} />
        <SiteDetail listing={site.main} others={site.others} taxonomy={taxonomy} />
      </>
    );
  }

  const list = SITE_LIST_BY_SLUG[slug];
  if (!list) notFound();
  return (
    <SitesPage
      searchParams={searchParams}
      fixed={list.params}
      basePath={`/sites/${slug}`}
      title={list.title}
      intro={list.description}
      crumbs={[{ label: list.menuTitle }]}
      countryChips={!!list.countryChips}
    />
  );
}
