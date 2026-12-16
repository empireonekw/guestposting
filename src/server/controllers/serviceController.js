import mongoose from 'mongoose';
import Service from '../models/Service';
import Partner from '../models/Partner';
import ServiceOrder from '../models/ServiceOrder';
import Listing from '../models/Listing';
import User, { vacationOf } from '../models/User';
import logActivity from '../logger';
import {
  json, readBody, serverError, queryParams, getPaging, pageInfo, escapeRegex,
} from '../http';
import {
  str, num, bool, oneOf, objectId, email as emailField, ValidationError,
} from '../validate';
import { rateLimit, MINUTE } from '../rateLimit';
import { saveOrderFile, SERVICE_FILE_KINDS } from '../files';
import { getTaxonomy, nicheIndex } from '../taxonomy';
import { getService, matchingQuery, countMatching, clearServiceMenu, priceFrom } from '../services';
import {
  placeServiceOrder, viewerOf, availableActions, runServiceAction, itemViews, isLate,
} from '../serviceFlow';
import { cents } from '../buying';
import { PRODUCTS, productPrice } from '@/data/products';
import {
  SERVICE_KINDS, SO_STATUSES, SO_OPEN, MAX_OPTIONS, MAX_FEATURES, MAX_QUANTITY,
} from '@/data/services';
import LEGAL from '@/data/legal';

// Services and packages (Module 8): the catalog and partners our team edits,
// and the orders buyers place for them.

// ---------- catalog (admin) ----------

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const lines = (value, field, label, max, each) => {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new ValidationError(`${label} must be a list`, field);
  if (value.length > max) throw new ValidationError(`${label}: at most ${max}`, field);
  return value.map((v) => each(v)).filter(Boolean);
};

const readCriteria = async (body, taxonomy) => {
  const c = body && typeof body === 'object' ? body : {};
  const niches = nicheIndex(taxonomy);
  const codes = new Set(taxonomy.countries.map((x) => x.code));
  const slugs = lines(c.niches, 'niches', 'Niches', 20, (v) => String(v));
  slugs.forEach((s) => { if (!niches.has(s)) throw new ValidationError(`The niche “${s}” doesn’t exist.`, 'niches'); });
  const countries = lines(c.countries, 'criteriaCountries', 'Countries', 60, (v) => String(v).toLowerCase());
  countries.forEach((x) => { if (!codes.has(x)) throw new ValidationError('Choose countries from the list.', 'criteriaCountries'); });
  return {
    product: oneOf(c.product, 'product', 'What is sold', PRODUCTS, { required: false }) || 'guest_post',
    minDR: num(c.minDR, 'minDR', 'Minimum DR', { required: false, min: 0, max: 100, integer: true }) || undefined,
    minTraffic: num(c.minTraffic, 'minTraffic', 'Minimum traffic', { required: false, min: 0, max: 100000000, integer: true }) || undefined,
    niches: slugs,
    countries,
    dofollow: bool(c.dofollow, 'dofollow', 'Dofollow') ?? true,
    pbn: bool(c.pbn, 'pbn', 'PBN sites only') ?? false,
    articleIncluded: c.product === 'link_insertion' ? false : bool(c.articleIncluded, 'articleIncluded', 'Article included') ?? false,
  };
};

const readService = async (body, existing) => {
  const taxonomy = await getTaxonomy();
  const kind = existing ? existing.kind : oneOf(body.kind, 'kind', 'Type', SERVICE_KINDS);
  const slug = str(body.slug, 'slug', 'Web address', { max: 80 }).toLowerCase();
  if (!SLUG_RE.test(slug)) throw new ValidationError('Use small letters, numbers and dashes only, e.g. dr-50-links', 'slug');
  if (!Array.isArray(body.options) || !body.options.length) throw new ValidationError('Add at least one size with a price.', 'options');
  if (body.options.length > MAX_OPTIONS) throw new ValidationError(`Add at most ${MAX_OPTIONS} sizes.`, 'options');
  const options = body.options.map((o, i) => {
    const n = i + 1;
    const known = existing && o._id && existing.options.id(String(o._id));
    return {
      ...(known ? { _id: known._id } : {}),
      name: str(o.name, 'options', `Size ${n}: name`, { max: 60 }),
      quantity: num(o.quantity, 'options', `Size ${n}: quantity`, { min: 1, max: MAX_QUANTITY, integer: true }),
      price: cents(num(o.price, 'options', `Size ${n}: price`, { min: 1, max: 100000 })),
      days: num(o.days, 'options', `Size ${n}: days`, { min: 1, max: 180, integer: true }),
    };
  });
  const codes = new Set(taxonomy.countries.map((x) => x.code));
  const countries = [...new Set(lines(body.countries, 'countries', 'Countries', 100, (v) => String(v).toLowerCase()))];
  countries.forEach((c) => { if (!codes.has(c)) throw new ValidationError('Choose countries from the list.', 'countries'); });
  if (kind === 'citations' && !countries.length) throw new ValidationError('Choose at least one country.', 'countries');
  return {
    kind,
    slug,
    name: str(body.name, 'name', 'Name', { max: 100 }),
    summary: str(body.summary, 'summary', 'Short text', { max: 240 }),
    description: str(body.description, 'description', 'Description', { required: false, max: 5000 }) || '',
    features: lines(body.features, 'features', 'What’s included', MAX_FEATURES, (v) => str(v, 'features', 'What’s included', { required: false, max: 160 })),
    options,
    criteria: kind === 'link_package' ? await readCriteria(body.criteria, taxonomy) : undefined,
    countries: kind === 'link_package' ? [] : countries,
    active: bool(body.active, 'active', 'On sale') ?? false,
    featured: bool(body.featured, 'featured', 'Featured') ?? false,
    order: num(body.order, 'order', 'Position', { required: false, min: 0, max: 10000, integer: true }) ?? 0,
  };
};

const adminView = (s, extra = {}) => {
  const o = s.toObject ? s.toObject() : s;
  return { ...o, priceFrom: o.options?.length ? priceFrom(o) : null, ...extra };
};

// GET /api/admin/services
export const getAdminServices = async () => {
  try {
    const [services, counts, partners] = await Promise.all([
      Service.find({}).sort({ kind: 1, order: 1, createdAt: 1 }).limit(300).lean(),
      ServiceOrder.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: { _id: '$service', n: { $sum: 1 }, value: { $sum: { $subtract: ['$price', { $ifNull: ['$discount', 0] }] } }, open: { $sum: { $cond: [{ $in: ['$status', SO_OPEN] }, 1, 0] } } } },
      ]),
      Partner.find({}).sort({ active: -1, name: 1 }).limit(300).lean(),
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    const rows = await Promise.all(services.map(async (s) => {
      const c = byId.get(String(s._id));
      return adminView(s, {
        orders: c?.n || 0,
        openOrders: c?.open || 0,
        sales: cents(c?.value),
        // How many different live websites can fulfil it today.
        matching: s.kind === 'link_package' ? await countMatching(s.criteria) : undefined,
      });
    }));
    const work = await ServiceOrder.aggregate([
      { $match: { 'assignee.partner': { $exists: true }, status: { $ne: 'cancelled' } } },
      { $group: { _id: '$assignee.partner', n: { $sum: 1 }, open: { $sum: { $cond: [{ $in: ['$status', SO_OPEN] }, 1, 0] } }, cost: { $sum: { $ifNull: ['$partnerCost', 0] } } } },
    ]);
    const workById = new Map(work.map((w) => [String(w._id), w]));
    return json({
      services: rows,
      partners: partners.map((p) => ({ ...p, orders: workById.get(String(p._id))?.n || 0, openOrders: workById.get(String(p._id))?.open || 0, cost: cents(workById.get(String(p._id))?.cost) })),
    });
  } catch (error) {
    return serverError(error);
  }
};

const slugTaken = (slug, id) => Service.exists({ slug, ...(id ? { _id: { $ne: id } } : {}) });

// POST /api/admin/services
export const createService = async (request, params, user) => {
  try {
    const fields = await readService(await readBody(request), null);
    if (await slugTaken(fields.slug)) return json({ message: 'Another service already uses this web address.', field: 'slug' }, 409);
    const service = await Service.create({ ...fields, createdBy: user.id });
    clearServiceMenu();
    await logActivity(user.id, 'SERVICE_CREATED', service._id, `Created ${service.name}${service.active ? ' (on sale)' : ' (off)'}`);
    return json(adminView(service), 201);
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/admin/services/:id: the whole form, or { active } alone.
export const updateService = async (request, params, user) => {
  try {
    const service = await Service.findById(objectId(params.id, 'id', 'Service'));
    if (!service) return json({ message: 'Service not found' }, 404);
    const body = await readBody(request);
    const keys = Object.keys(body);
    const fields = keys.length === 1 && keys[0] === 'active'
      ? { active: bool(body.active, 'active', 'On sale', { required: true }) }
      : await readService(body, service);
    if (fields.slug && (await slugTaken(fields.slug, service._id))) return json({ message: 'Another service already uses this web address.', field: 'slug' }, 409);
    service.set(fields);
    await service.save();
    clearServiceMenu();
    await logActivity(user.id, 'SERVICE_UPDATED', service._id, `Updated ${service.name} (${Object.keys(fields).length === 1 ? (service.active ? 'turned on' : 'turned off') : 'edited'})`);
    return json(adminView(service));
  } catch (error) {
    return serverError(error);
  }
};

// DELETE /api/admin/services/:id: only when nobody ever ordered it.
export const deleteService = async (request, params, user) => {
  try {
    const service = await Service.findById(objectId(params.id, 'id', 'Service'));
    if (!service) return json({ message: 'Service not found' }, 404);
    if (await ServiceOrder.exists({ service: service._id })) {
      return json({ message: 'This has been ordered, so it can’t be deleted. Turn it off instead.' }, 400);
    }
    await service.deleteOne();
    clearServiceMenu();
    await logActivity(user.id, 'SERVICE_DELETED', service._id, `Deleted ${service.name}`);
    return json({ deleted: true });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/services/matching { criteria }: how many sites match, and
// what they cost, while the admin edits a package.
export const previewMatching = async (request) => {
  try {
    const body = await readBody(request);
    const criteria = await readCriteria(body.criteria, await getTaxonomy());
    const query = await matchingQuery(criteria);
    const rows = await Listing.find(query).select('domain price linkInsertionPrice').limit(5000).lean();
    // The cheapest seller of each site.
    const best = new Map();
    rows.forEach((r) => {
      const p = productPrice(r, criteria.product);
      if (p > 0 && (!best.has(r.domain) || p < best.get(r.domain))) best.set(r.domain, p);
    });
    const prices = [...best.values()].sort((a, b) => a - b);
    const at = (share) => prices[Math.min(prices.length - 1, Math.floor(prices.length * share))];
    return json({ sites: prices.length, cheapest: prices[0] ?? null, middle: prices.length ? at(0.5) : null, dearest: prices[prices.length - 1] ?? null });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- partners (admin) ----------

const readPartner = (body) => ({
  name: str(body.name, 'name', 'Name', { max: 100 }),
  contactName: str(body.contactName, 'contactName', 'Contact person', { required: false, max: 100 }),
  email: emailField(body.email, 'email', { required: false }),
  kinds: lines(body.kinds, 'kinds', 'What they do', SERVICE_KINDS.length, (k) => oneOf(k, 'kinds', 'What they do', SERVICE_KINDS)),
  notes: str(body.notes, 'notes', 'Notes', { required: false, max: 2000 }),
  active: bool(body.active, 'active', 'Active') ?? true,
});

export const createPartner = async (request, params, user) => {
  try {
    const partner = await Partner.create(readPartner(await readBody(request)));
    await logActivity(user.id, 'PARTNER_CREATED', partner._id, `Added partner ${partner.name}`);
    return json(partner, 201);
  } catch (error) {
    return serverError(error);
  }
};

export const updatePartner = async (request, params, user) => {
  try {
    const partner = await Partner.findById(objectId(params.id, 'id', 'Partner'));
    if (!partner) return json({ message: 'Partner not found' }, 404);
    partner.set(readPartner(await readBody(request)));
    await partner.save();
    await logActivity(user.id, 'PARTNER_UPDATED', partner._id, `Updated partner ${partner.name}`);
    return json(partner);
  } catch (error) {
    return serverError(error);
  }
};

// ---------- ordering ----------

// GET /api/services/:slug: for the order form.
export const getServiceBySlug = async (request, params) => {
  try {
    const service = await getService(params.slug);
    if (!service) return json({ message: 'This package is no longer available.' }, 404);
    return json(service);
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/service-orders { serviceId, optionId, country?, brief, targets?, couponCode?, clientName? }
export const createServiceOrder = async (request, params, user) => {
  try {
    const limited = rateLimit('service-order-create', user.id, { limit: 10, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const order = await placeServiceOrder(user, await readBody(request));
    return json({ _id: order._id }, 201);
  } catch (error) {
    return serverError(error);
  }
};

const FILTERS = ['all', 'open', 'action', 'new', 'late', 'unassigned', 'mine', ...SO_STATUSES];
const filterQuery = (filter, side, user) => {
  switch (filter) {
    case 'open': return { status: { $in: SO_OPEN } };
    case 'action': return side === 'buyer'
      ? { status: { $in: ['needs_info', 'delivered'] } }
      : { $or: [{ status: 'new' }, { status: { $in: SO_OPEN }, 'unread.team': true }, { status: 'in_progress', dueAt: { $lt: new Date() } }] };
    case 'late': return { status: 'in_progress', dueAt: { $lt: new Date() } };
    case 'unassigned': return { status: { $in: SO_OPEN }, 'assignee.user': null, 'assignee.partner': null };
    case 'mine': return { status: { $in: SO_OPEN }, 'assignee.user': user?._id };
    case 'all': case undefined: return {};
    default: return { status: filter };
  }
};

const rowView = (o, side) => ({
  _id: o._id,
  name: o.name,
  kind: o.kind,
  option: o.option,
  country: o.country,
  price: o.price,
  discount: o.discount || 0,
  status: o.status,
  clientName: o.clientName,
  createdAt: o.createdAt,
  dueAt: o.dueAt,
  reviewBy: o.reviewBy,
  late: isLate(o),
  unread: side === 'buyer' ? !!o.unread?.buyer : !!o.unread?.team,
  yourTurn: side === 'buyer' ? ['needs_info', 'delivered'].includes(o.status) : o.status === 'new',
});

// GET /api/service-orders?status=&page=: what I ordered.
export const getMyServiceOrders = async (request, params, user) => {
  try {
    const paging = getPaging(request, { defaultLimit: 25, maxLimit: 100 });
    const filter = oneOf(queryParams(request).status, 'status', 'Filter', FILTERS, { required: false }) || 'all';
    const base = { buyer: user._id };
    const query = { ...base, ...filterQuery(filter, 'buyer') };
    const [rows, total, actionCount] = await Promise.all([
      ServiceOrder.find(query).select('-events -messages -items -brief -internalNotes').sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      ServiceOrder.countDocuments(query),
      ServiceOrder.countDocuments({ ...base, ...filterQuery('action', 'buyer') }),
    ]);
    return json({ orders: rows.map((o) => rowView(o, 'buyer')), actionCount, ...pageInfo(total, paging) });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/service-orders?status=&kind=&search=&page=
export const getAdminServiceOrders = async (request, params, user) => {
  try {
    const q = queryParams(request);
    const paging = getPaging(request, { defaultLimit: 25, maxLimit: 100 });
    const filter = oneOf(q.status, 'status', 'Filter', FILTERS, { required: false }) || 'open';
    const kind = oneOf(q.kind, 'kind', 'Type', SERVICE_KINDS, { required: false });
    const search = str(q.search, 'search', 'Search', { required: false, max: 100 });
    const and = [];
    if (kind) and.push({ kind });
    if (search) {
      const re = { $regex: escapeRegex(search), $options: 'i' };
      const [people, partners] = await Promise.all([
        User.find({ $or: [{ name: re }, { email: re }] }).limit(200).distinct('_id'),
        Partner.find({ name: re }).limit(50).distinct('_id'),
      ]);
      const or = [{ name: re }, { 'brief.businessName': re }, { 'brief.companyName': re }, { buyer: { $in: people } }, { 'assignee.partner': { $in: partners } }];
      if (mongoose.isValidObjectId(search)) or.push({ _id: new mongoose.Types.ObjectId(search) });
      and.push({ $or: or });
    }
    const withFilter = (f) => ({ $and: [...and, filterQuery(f, 'team', user)] });
    const count = (f) => ServiceOrder.countDocuments(withFilter(f));
    const query = withFilter(filter);
    const [rows, total, open, fresh, late, unassigned, mine, needs, delivered] = await Promise.all([
      ServiceOrder.find(query)
        .select('-events -messages -brief.bodyHtml -internalNotes')
        .populate('buyer', 'name email')
        .populate('assignee.user', 'name')
        .populate('assignee.partner', 'name')
        .sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      ServiceOrder.countDocuments(query),
      count('open'), count('new'), count('late'), count('unassigned'), count('mine'), count('needs_info'), count('delivered'),
    ]);
    const orders = await Promise.all(rows.map(async (o) => ({
      ...rowView(o, 'team'),
      buyer: o.buyer,
      assignee: o.assignee?.user ? { type: 'team', name: o.assignee.user.name } : o.assignee?.partner ? { type: 'partner', name: o.assignee.partner.name } : null,
      live: (await itemViews(o, { team: true })).filter((i) => i.status === 'live').length,
    })));
    return json({ orders, counts: { open, new: fresh, late, unassigned, mine, needs_info: needs, delivered }, ...pageInfo(total, paging) });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- one order ----------

const load = (id) => ServiceOrder.findById(id)
  .populate('project', 'name')
  .populate('buyer', 'name email')
  .populate('assignee.user', 'name')
  .populate('assignee.partner', 'name email')
  .populate('internalNotes.by', 'name')
  .populate('messages.by', 'name');

const detail = async (order, viewer, user) => {
  const o = order.toObject();
  const { isTeam } = viewer;
  const items = await itemViews(order, { team: isTeam });
  const out = {
    _id: o._id,
    service: o.service,
    kind: o.kind,
    name: o.name,
    option: o.option,
    criteria: o.kind === 'link_package' ? o.criteria : undefined,
    country: o.country,
    price: o.price,
    discount: o.discount || 0,
    coupon: o.coupon?.code ? { code: o.coupon.code } : undefined,
    agencyDiscount: o.agencyDiscount || 0,
    project: o.project?.name ? { _id: o.project._id, name: o.project.name } : undefined,
    paymentStatus: o.paymentStatus,
    clientName: o.clientName,
    status: o.status,
    brief: o.brief || {},
    targets: o.targets || [],
    infoRequest: o.infoRequest,
    startedAt: o.startedAt,
    dueAt: o.dueAt,
    deliveredAt: o.deliveredAt,
    deliveryNote: o.deliveryNote,
    report: o.report,
    reviewBy: o.reviewBy,
    completedAt: o.completedAt,
    completedBy: o.completedBy,
    cancelledAt: o.cancelledAt,
    cancelReason: o.cancelReason,
    guaranteeUntil: o.guaranteeUntil,
    createdAt: o.createdAt,
    late: isLate(order),
    items,
    live: items.filter((i) => i.status === 'live').length,
    events: o.events.filter((e) => isTeam || !e.internal).map((e) => ({ at: e.at, role: e.role, type: e.type, note: e.note, internal: e.internal })),
    messages: o.messages.map((m) => ({
      _id: m._id, at: m.at, text: m.text, file: m.file, fromTeam: m.fromTeam,
      mine: String(m.by?._id) === user.id,
      // Buyers talk to our team as a whole.
      name: m.fromTeam && !isTeam ? undefined : m.by?.name,
    })),
    viewer,
    actions: availableActions(order, viewer),
    rules: { autoApproveDays: LEGAL.autoApproveDays, fixDays: LEGAL.linkFixDays },
  };
  if (!isTeam) return out;
  const siteCost = cents(items.filter((i) => i.order && i.order.status !== 'cancelled').reduce((sum, i) => sum + (i.order.price || 0), 0));
  const paid = cents(o.price - (o.discount || 0));
  const cost = cents(siteCost + (o.partnerCost || 0));
  return {
    ...out,
    buyer: o.buyer,
    assignee: o.assignee?.user
      ? { type: 'team', id: o.assignee.user._id, name: o.assignee.user.name, at: o.assignee.at }
      : o.assignee?.partner ? { type: 'partner', id: o.assignee.partner._id, name: o.assignee.partner.name, email: o.assignee.partner.email, at: o.assignee.at } : null,
    partnerCost: o.partnerCost,
    partnerEmailedAt: o.partnerEmailedAt,
    internalNotes: o.internalNotes,
    money: { paid, siteCost, partnerCost: o.partnerCost || 0, margin: cents(paid - cost) },
  };
};

const openOrder = async (params, user) => {
  const order = await load(objectId(params.id, 'id', 'Order'));
  const viewer = order && viewerOf(order, user);
  return viewer ? { order, viewer } : {};
};

// GET /api/service-orders/:id
export const getServiceOrder = async (request, params, user) => {
  try {
    const { order, viewer } = await openOrder(params, user);
    if (!order) return json({ message: 'Order not found' }, 404);
    // Opening it marks the chat as read for this side.
    const side = viewer.isBuyer ? 'buyer' : 'team';
    if (order.unread?.[side]) {
      await ServiceOrder.updateOne({ _id: order._id }, { $set: { [`unread.${side}`]: false } }, { timestamps: false });
    }
    return json(await detail(order, viewer, user));
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/service-orders/:id/action { action, ...fields }
export const serviceOrderAction = async (request, params, user) => {
  try {
    const limited = rateLimit('service-order-action', user.id, { limit: 120, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const body = await readBody(request);
    const id = objectId(params.id, 'id', 'Order');
    const order = await ServiceOrder.findById(id);
    const viewer = order && viewerOf(order, user);
    if (!viewer) return json({ message: 'Order not found' }, 404);
    const message = await runServiceAction(order, user, viewer, body);
    return json({ message, order: await detail(await load(id), viewer, user) });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/service-orders/:id/files (multipart: file, kind)
export const uploadServiceFile = async (request, params, user) => {
  try {
    const limited = rateLimit('order-upload', user.id, { limit: 30, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const id = objectId(params.id, 'id', 'Order');
    const order = await ServiceOrder.findById(id).select('buyer agency');
    const viewer = order && viewerOf(order, user);
    if (!viewer) return json({ message: 'Order not found' }, 404);
    let form;
    try {
      form = await request.formData();
    } catch {
      throw new ValidationError('Choose a file to upload', 'file');
    }
    const kind = oneOf(form.get('kind'), 'kind', 'File kind', viewer.isTeam ? SERVICE_FILE_KINDS : ['chat']);
    return json(await saveOrderFile(form.get('file'), { serviceOrderId: id, userId: user.id, kind }), 201);
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/service-orders/:id/sites?search=&page=: the websites that
// match a package, cheapest first, without the ones already in it.
export const getPackageSites = async (request, params, user) => {
  try {
    const q = queryParams(request);
    const paging = getPaging(request, { defaultLimit: 20, maxLimit: 50 });
    const search = str(q.search, 'search', 'Search', { required: false, max: 100 });
    const order = await ServiceOrder.findById(objectId(params.id, 'id', 'Order')).lean();
    if (!order || order.kind !== 'link_package') return json({ message: 'Order not found' }, 404);
    const product = oneOf(q.product, 'product', 'Product', PRODUCTS, { required: false }) || order.criteria?.product || 'guest_post';
    const used = (await itemViews(order, { team: true })).filter((i) => i.status !== 'problem').map((i) => i.label).filter(Boolean);
    const query = await matchingQuery({ ...order.criteria, product });
    query.domain = { $nin: used, ...(search ? { $regex: escapeRegex(search), $options: 'i' } : {}) };
    const field = product === 'link_insertion' ? 'linkInsertionPrice' : 'price';
    const [rows, total] = await Promise.all([
      Listing.find(query)
        .select('domain url dr da traffic price linkInsertionPrice niches country turnaroundDays linkType linkValidity contentRules seller')
        .populate('seller', 'name vacation')
        .sort({ [field]: 1, dr: -1, _id: 1 }).skip(paging.skip).limit(paging.limit).lean(),
      Listing.countDocuments(query),
    ]);
    return json({
      product,
      sites: rows.map((l) => ({
        _id: l._id, domain: l.domain, url: l.url, dr: l.dr, da: l.da, traffic: l.traffic, niches: l.niches, country: l.country,
        price: productPrice(l, product), turnaroundDays: l.turnaroundDays, linkValidity: l.linkValidity, contentRules: l.contentRules,
        seller: l.seller?.name, away: !!vacationOf(l.seller), own: String(l.seller?._id) === user.id,
      })),
      ...pageInfo(total, paging),
    });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/service-orders/people: who an order can be assigned to.
export const getAssignees = async () => {
  try {
    const [team, partners] = await Promise.all([
      User.find({ role: 'admin', isSuspended: { $ne: true } }).select('name').sort({ name: 1 }).lean(),
      Partner.find({ active: true }).select('name kinds email').sort({ name: 1 }).lean(),
    ]);
    return json({ team, partners });
  } catch (error) {
    return serverError(error);
  }
};

// For the admin overview: service orders that need someone.
export const serviceAttention = async () => {
  const [fresh, late] = await Promise.all([
    ServiceOrder.countDocuments({ status: 'new' }),
    ServiceOrder.countDocuments({ status: 'in_progress', dueAt: { $lt: new Date() } }),
  ]);
  return { fresh, late };
};
