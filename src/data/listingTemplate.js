// The bulk upload template for sellers (Add website → Bulk upload). One row
// per website. Shared by the upload screen, the Excel template
// (src/server/listingTemplate.js) and the CSV template in public/.
// Every number is typed in by the seller for now (no outside SEO APIs);
// our team checks them before a site goes live.

export const TEMPLATE_COLUMNS = [
  { key: 'url', label: 'Website', required: true, example: 'example.com', text: 'The home page of the site, e.g. mysite.com or https://www.mysite.com.' },
  { key: 'price', label: 'Guest post price (USD)', required: true, example: '150', text: 'What you charge for one guest post, in US dollars. Numbers only.' },
  { key: 'sample_url_1', label: 'Sample post 1', example: 'https://example.com/a-guest-post', text: 'A link to a guest or sponsored post already on the site. Buyers see it in the site list and on your site’s page.' },
  { key: 'sample_url_2', label: 'Sample post 2', example: 'https://example.com/another-guest-post', text: 'A second sample post (optional).' },
];

export const TEMPLATE_KEYS = TEMPLATE_COLUMNS.map((c) => c.key);

// Rows for these addresses are the template's example and are skipped.
export const EXAMPLE_DOMAINS = ['example.com', 'example.org', 'example.net'];

export const MAX_UPLOAD_ROWS = 1000;
