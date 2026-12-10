import BRAND from '@/data/brand';

// Shared bits for search engines: the site's address and schema.org data
// (JSON-LD) that Google reads for rich results.

export const SITE_URL = (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');
export const abs = (path = '/') => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`);

export const organizationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: BRAND.name,
  url: SITE_URL,
  logo: abs(BRAND.logo.full),
  image: abs(BRAND.logo.share),
});

// The site name in results, and the search box ("sitelinks search box").
export const websiteLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: BRAND.name,
  url: SITE_URL,
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/sites?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
});

// [{ name, path }] from Home onwards; the last item may have no path.
export const breadcrumbLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    ...(it.path ? { item: abs(it.path) } : {}),
  })),
});
