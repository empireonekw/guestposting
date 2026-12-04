// The bulk upload template for sellers (Add website → Bulk upload). One row
// per website. Shared by the upload screen, the Excel template
// (src/server/listingTemplate.js) and the CSV template in public/.
// Every number is typed in by the seller for now (no outside SEO APIs);
// our team checks them before a site goes live.

export const TEMPLATE_COLUMNS = [
  { key: 'url', label: 'Website', required: true, example: 'example.com', text: 'The home page of the site, e.g. mysite.com or https://www.mysite.com.' },
  { key: 'niches', label: 'Niches', example: 'Technology & Gadgets|SaaS', text: 'Up to 6 niche names from the Niches tab, separated by | (a vertical bar). Leave empty and we suggest one from the site.' },
  { key: 'price', label: 'Guest post price (USD)', required: true, example: '150', text: 'What you charge for one guest post, in US dollars. Numbers only.' },
  { key: 'description', label: 'Description', example: 'Daily tech news and reviews for small businesses.', text: 'A short description of the site (up to 1,000 characters).' },
  { key: 'language', label: 'Language', example: 'en', text: 'The language code from the Languages tab: en, de, es…' },
  { key: 'country', label: 'Main country', example: 'us', text: 'The 2-letter country code of the site’s main audience, from the Countries tab.' },
  { key: 'link_insertion_price', label: 'Link insertion price (USD)', example: '90', text: 'Price to add a link to an article that is already live. Leave empty if you don’t sell link insertions.' },
  { key: 'crypto', label: 'Accepts crypto', yesNo: true, example: 'yes', text: 'yes if you publish crypto articles, otherwise no.' },
  { key: 'crypto_extra_price', label: 'Crypto extra price (USD)', example: '30', text: 'Optional. Added to the price for crypto articles. Only used when Accepts crypto is yes.' },
  { key: 'pharmacy', label: 'Accepts pharmacy', yesNo: true, example: 'no', text: 'yes if you publish pharmacy articles, otherwise no.' },
  { key: 'pharmacy_extra_price', label: 'Pharmacy extra price (USD)', example: '', text: 'Optional. Added to the price for pharmacy articles.' },
  { key: 'dr', label: 'DR (Ahrefs)', example: '55', text: 'Domain Rating from Ahrefs, 0–100, whole numbers. Our team checks it.' },
  { key: 'da', label: 'DA (Moz)', example: '48', text: 'Domain Authority from Moz, 0–100.' },
  { key: 'pa', label: 'PA (Moz)', example: '41', text: 'Page Authority of the home page from Moz, 0–100.' },
  { key: 'backlinks', label: 'Backlinks', example: '15400', text: 'Total backlinks (Moz or Ahrefs). Numbers only, no commas.' },
  { key: 'as', label: 'AS (Semrush)', example: '40', text: 'Authority Score from Semrush, 0–100.' },
  { key: 'ahrefs_traffic', label: 'Monthly traffic (Ahrefs)', example: '12000', text: 'Monthly organic traffic from Ahrefs. Numbers only, no commas.' },
  { key: 'keywords', label: 'Organic keywords', example: '3400', text: 'Number of ranking keywords (Ahrefs).' },
  { key: 'semrush_traffic', label: 'Monthly traffic (Semrush)', example: '9800', text: 'Monthly organic traffic from Semrush.' },
  { key: 'top_countries', label: 'Top traffic countries', example: 'us:62|gb:9|ca:6', text: 'Up to 3, as country code:percent, separated by |.' },
  { key: 'link_type', label: 'Link type', options: ['dofollow', 'nofollow'], example: 'dofollow', text: 'dofollow or nofollow.' },
  { key: 'link_validity', label: 'Link stays for', options: ['permanent', '24m', '12m', '6m'], example: 'permanent', text: 'permanent, 24m, 12m or 6m (months).' },
  { key: 'links_per_post', label: 'Links per post', example: '2', text: 'How many links a buyer may put in one post, 1 to 5.' },
  { key: 'turnaround_days', label: 'Turnaround (days)', example: '3', text: 'Days you need to publish once the article arrives, 0 to 60.' },
  { key: 'google_news', label: 'In Google News', yesNo: true, example: 'no', text: 'yes or no.' },
  { key: 'sponsored', label: 'Marked sponsored', yesNo: true, example: 'no', text: 'yes if posts carry a sponsored or partner label.' },
  { key: 'sitewide', label: 'Sells sitewide links', yesNo: true, example: 'no', text: 'yes if you sell sidebar, footer or blogroll links.' },
  { key: 'foreign_language', label: 'Other languages', yesNo: true, example: 'no', text: 'yes if you accept articles in other languages.' },
  { key: 'sample_urls', label: 'Sample posts', example: 'https://example.com/sample-post', text: 'Up to 3 links to sponsored posts already on the site, separated by |.' },
  { key: 'content_rules', label: 'Content rules', example: '800+ words and one image', text: 'Your rules for articles (up to 2,000 characters).' },
];

export const TEMPLATE_KEYS = TEMPLATE_COLUMNS.map((c) => c.key);

// Rows for these addresses are the template's example and are skipped.
export const EXAMPLE_DOMAINS = ['example.com', 'example.org', 'example.net'];

export const MAX_UPLOAD_ROWS = 1000;
