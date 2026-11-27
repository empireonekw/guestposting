import Order from './models/Order';
import ServiceOrder from './models/ServiceOrder';
import { itemViews } from './serviceFlow';
import { logoUrl } from './agency';
import { PRODUCT_LABEL } from '@/data/products';
import { DEFAULT_BRAND_COLOR } from '@/data/agency';

// Module 9: a client project's link report, under the agency's own brand.
// The same data feeds the agency's printable report (save as PDF) and the
// read-only link it can send its client. Our name, publishers and internal
// ids are never in it; prices only when the agency asks for them.

const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;

const health = (o) => {
  if (['lost', 'problem'].includes(o.link?.status)) return 'issue';
  if (o.link?.status === 'warning') return 'warning';
  if (o.link?.status === 'ok') return 'ok';
  return 'unchecked';
};

const fromOrder = (o, costs) => {
  const live = ['published', 'completed'].includes(o.status) && !!o.liveLink;
  return {
    kind: 'order',
    site: o.site?.domain,
    type: PRODUCT_LABEL[o.product || 'guest_post'],
    dr: o.listing?.dr || null,
    traffic: o.listing?.traffic || null,
    anchor: o.anchorText || '',
    target: o.targetUrl || '',
    url: live ? o.liveLink : '',
    state: live ? (health(o) === 'issue' ? 'issue' : 'live') : 'in_progress',
    health: live ? health(o) : null,
    checkedAt: live ? o.link?.last?.at || null : null,
    publishedAt: live ? o.deliveredAt || null : null,
    orderedAt: o.createdAt,
    ...(costs ? { cost: cents(o.price - (o.discount || 0)) } : {}),
  };
};

const fromItem = (pkg, i) => ({
  kind: 'package',
  package: pkg.name,
  site: i.label || (i.url ? (() => { try { return new URL(i.url).hostname.replace(/^www\./, ''); } catch { return ''; } })() : ''),
  type: pkg.name,
  dr: null,
  traffic: null,
  anchor: i.anchorText || '',
  target: i.targetUrl || '',
  url: i.status === 'live' ? i.url || '' : '',
  state: i.status === 'live' ? 'live' : i.status === 'problem' ? 'issue' : 'in_progress',
  health: null,
  checkedAt: null,
  publishedAt: i.status === 'live' ? i.liveAt || null : null,
  orderedAt: pkg.createdAt,
});

export const buildReport = async (project, agency, { from, to, costs = false } = {}) => {
  const when = {};
  if (from) when.$gte = from;
  if (to) when.$lte = to;
  const base = { project: project._id, status: { $ne: 'cancelled' }, ...(from || to ? { createdAt: when } : {}) };

  const [orders, packages] = await Promise.all([
    Order.find(base)
      .select('site listing product status liveLink deliveredAt targetUrl anchorText link.status link.last.at price discount createdAt')
      .populate('listing', 'dr traffic')
      .sort({ createdAt: 1 })
      .lean(),
    ServiceOrder.find(base).sort({ createdAt: 1 }),
  ]);

  const rows = orders.map((o) => fromOrder(o, costs));
  const packageRows = [];
  for (const pkg of packages) {
    // eslint-disable-next-line no-await-in-loop
    const items = await itemViews(pkg, { team: false });
    items.forEach((i) => packageRows.push(fromItem(pkg, i)));
  }
  const all = [...rows, ...packageRows];
  const live = all.filter((r) => r.state === 'live');
  const withDr = live.filter((r) => typeof r.dr === 'number');

  return {
    agency: {
      name: agency.name,
      website: agency.website || '',
      logoUrl: logoUrl(agency),
      color: agency.brand?.color || DEFAULT_BRAND_COLOR,
      contactEmail: agency.brand?.contactEmail || '',
      footer: agency.brand?.footer || '',
    },
    project: {
      _id: project._id,
      name: project.name,
      clientName: project.clientName || '',
      website: project.website || '',
      title: project.share?.title || '',
    },
    period: { from: from || null, to: to || null },
    generatedAt: new Date(),
    summary: {
      links: all.length,
      live: live.length,
      inProgress: all.filter((r) => r.state === 'in_progress').length,
      issues: all.filter((r) => r.state === 'issue').length,
      avgDr: withDr.length ? Math.round(withDr.reduce((s, r) => s + r.dr, 0) / withDr.length) : null,
      traffic: live.reduce((s, r) => s + (r.traffic || 0), 0),
      ...(costs ? {
        spend: cents(orders.reduce((s, o) => s + o.price - (o.discount || 0), 0)
          + packages.reduce((s, p) => s + p.price - (p.discount || 0), 0)),
      } : {}),
    },
    packages: packages.map((p) => ({
      name: p.name,
      option: p.option?.name,
      status: p.status,
      orderedAt: p.createdAt,
      deliveredAt: p.deliveredAt || null,
      ...(costs ? { cost: cents(p.price - (p.discount || 0)) } : {}),
    })),
    rows: all,
    costs: !!costs,
  };
};
