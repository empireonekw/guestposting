import { getTaxonomy } from '@/server/taxonomy';
import { listServices } from '@/server/services';
import connectDB from '@/server/db';
import { SITE_LISTS } from '@/data/siteLists';
import { allPublished } from '@/server/controllers/postController';

export const dynamic = 'force-dynamic';

const BASE = (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');

export default async function sitemap() {
  const taxonomy = await getTaxonomy();
  const services = await connectDB().then(() => listServices()).catch(() => []);
  const posts = await connectDB().then(() => allPublished()).catch(() => []);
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
  ];
}
