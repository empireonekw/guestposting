import { getTaxonomy } from '@/server/taxonomy';
import { listServices } from '@/server/services';
import connectDB from '@/server/db';
import { SITE_LISTS } from '@/data/siteLists';
import { allPublished } from '@/server/controllers/postController';
import Listing from '@/server/models/Listing';
import { hiddenSellerIds } from '@/server/listingSearch';

export const dynamic = 'force-dynamic';

const BASE = (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');

export default async function sitemap() {
  const taxonomy = await getTaxonomy();
  const services = await connectDB().then(() => listServices()).catch(() => []);
  const posts = await connectDB().then(() => allPublished()).catch(() => []);
  // Live website pages (/sites/<domain>) and the sellers behind them: the
  // pages buyers search for by name. Our own sites from Admin → Sheet import
  // (thousands of near-identical pages) are left out; they are noindex too.
  const sites = await connectDB().then(async () => {
    const hidden = await hiddenSellerIds();
    return Listing.aggregate([
      { $match: { status: 'approved', isDeleted: { $ne: true }, 'sheet.importedAt': { $exists: false }, domain: { $type: 'string' }, ...(hidden.length ? { seller: { $nin: hidden } } : {}) } },
      { $group: { _id: '$domain', updatedAt: { $max: '$updatedAt' }, sellers: { $addToSet: '$seller' } } },
      { $sort: { _id: 1 } },
      { $limit: 40000 },
    ]);
  }).catch(() => []);
  const sellers = new Map();
  sites.forEach((s) => s.sellers.forEach((id) => {
    const k = String(id);
    if (!sellers.has(k) || sellers.get(k) < s.updatedAt) sellers.set(k, s.updatedAt);
  }));
  const citationCountries = new Set(services.filter((s) => s.kind === 'citations').flatMap((s) => s.countries));
  const page = (path, priority) => ({ url: `${BASE}${path}`, changeFrequency: 'daily', priority });
  return [
    page('/', 1),
    page('/sites', 0.9),
    page('/sites/niche', 0.7),
    page('/sites/country', 0.7),
    ...['/terms', '/privacy', '/refund-policy', '/seller-terms', '/contact'].map((p) => ({ url: `${BASE}${p}`, changeFrequency: 'monthly', priority: 0.3 })),
    ...['/services', '/services/niche-edits', '/packages', '/services/press-releases', '/services/local-citations'].map((p) => page(p, 0.8)),
    ...services.map((s) => page(`/packages/${s.slug}`, 0.8)),
    ...taxonomy.countries.filter((c) => citationCountries.has(c.code)).map((c) => page(`/services/local-citations/${c.slug}`, 0.6)),
    ...SITE_LISTS.map((l) => page(`/sites/${l.slug}`, 0.8)),
    ...['/tools/domain-checker', '/tools/authority-checker', '/tools/link-checker'].map((p) => page(p, 0.6)),
    page('/blog', 0.7),
    ...posts.map((p) => ({ url: `${BASE}/${p.kind === 'page' ? 'pages' : 'blog'}/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'weekly', priority: p.kind === 'page' ? 0.5 : 0.6 })),
    ...taxonomy.niches.flatMap((n) => [n, ...n.children]).map((n) => page(`/sites/niche/${n.slug}`, 0.6)),
    ...taxonomy.countries.map((c) => page(`/sites/country/${c.slug}`, 0.6)),
    ...sites.filter((s) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s._id)).map((s) => ({ url: `${BASE}/sites/${s._id}`, lastModified: s.updatedAt, changeFrequency: 'weekly', priority: 0.7 })),
    ...[...sellers].map(([id, at]) => ({ url: `${BASE}/seller/${id}`, lastModified: at, changeFrequency: 'weekly', priority: 0.5 })),
  ];
}
