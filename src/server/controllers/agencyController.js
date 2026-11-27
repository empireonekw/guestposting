import mongoose from 'mongoose';
import Agency from '../models/Agency';
import Project from '../models/Project';
import AgencyTier from '../models/AgencyTier';
import Order from '../models/Order';
import ServiceOrder from '../models/ServiceOrder';
import User from '../models/User';
import {
  json, readBody, serverError, queryParams, getPaging, pageInfo, escapeRegex,
} from '../http';
import {
  str, url as urlField, email as emailField, num, oneOf, bool, objectId, ValidationError,
} from '../validate';
import { rateLimit, MINUTE, HOUR } from '../rateLimit';
import { sendUpdate, activeAdmins } from '../orderEvents';
import { sendEmailInBackground } from '../sendEmail';
import { escapeHtml } from '../escape';
import {
  membershipOf, pricingOf, spendOf, newToken, hashToken, saveLogo, deleteLogo, openLogo, logoUrl,
} from '../agency';
import { buildReport } from '../agencyReport';
import {
  AGENCY_STATUSES, AGENCY_ROLE_LABEL, INVITE_ROLES, TEAM_SIZES, MONTHLY_VOLUMES, MAX_MEMBERS, MAX_PROJECTS,
  INVITE_DAYS, MAX_TIER_PERCENT, DEFAULT_BRAND_COLOR, seesAllOrders, canManageTeam, canManageProjects, canBrand,
} from '@/data/agency';
import { DEFAULT_COUNTRIES } from '@/data/countries';
import BRAND from '@/data/brand';

// Module 9: agencies and resellers. Applying, the team and its invites,
// client projects, white-label reports, and our team's review screen.

const DAY = 24 * 60 * 60 * 1000;
const idOf = (x) => String(x?._id || x || '');
const COUNTRY_CODES = DEFAULT_COUNTRIES.map((c) => c.code);
const HEX = /^#[0-9a-f]{6}$/i;
const siteBase = () => (process.env.FRONTEND_URL || '').replace(/\/$/, '');

const deny = (message, status = 403) => json({ message }, status);

// The signed-in user's agency, or a ready-made error response.
const mine = async (user, { approved = false, check } = {}) => {
  const m = await membershipOf(user);
  if (!m) return { error: deny('You are not on an agency team.', 404) };
  if (approved && m.agency.status !== 'approved') {
    return { error: deny(m.agency.status === 'suspended' ? 'Your agency is suspended. Contact support.' : 'This opens once our team approves your agency.') };
  }
  if (check && !check(m.role)) return { error: deny('Your role on the team can’t do this. Ask the agency owner.') };
  return m;
};

const agencyView = (a, { admin = false } = {}) => ({
  _id: a._id,
  name: a.name,
  website: a.website || '',
  country: a.country || '',
  teamSize: a.teamSize || '',
  monthlyVolume: a.monthlyVolume || '',
  about: a.about || '',
  status: a.status,
  statusReason: a.statusReason || '',
  appliedAt: a.appliedAt,
  reviewedAt: a.reviewedAt,
  memberCount: a.members?.length || 0,
  brand: {
    logoUrl: logoUrl(a),
    color: a.brand?.color || DEFAULT_BRAND_COLOR,
    contactEmail: a.brand?.contactEmail || '',
    footer: a.brand?.footer || '',
  },
  ...(admin ? {
    owner: a.owner, adminNote: a.adminNote || '', discountOverride: a.discountOverride ?? null, reviewedBy: a.reviewedBy,
  } : {}),
});

// The application form, for applying and for editing before approval.
const readApplication = (body) => ({
  name: str(body.name, 'name', 'Agency name', { min: 2, max: 80 }),
  website: urlField(body.website, 'website', 'Website'),
  country: oneOf(body.country || undefined, 'country', 'Country', COUNTRY_CODES, { required: false }),
  teamSize: oneOf(body.teamSize, 'teamSize', 'Team size', TEAM_SIZES),
  monthlyVolume: oneOf(body.monthlyVolume, 'monthlyVolume', 'Links per month', MONTHLY_VOLUMES),
  about: str(body.about, 'about', 'About your agency', { min: 20, max: 1500 }),
});

const tellAdmins = async (agency, message) => sendUpdate(await activeAdmins(), {
  message, link: `/admin/agencies?open=${agency._id}`, subject: `Agency: ${agency.name}`, button: 'Open it',
}).catch((e) => console.error('Agency notification failed:', e.message));

const tellPeople = async (ids, { message, link = '/agency', subject }) => {
  const people = await User.find({ _id: { $in: ids } }).select('name email');
  await sendUpdate(people, { message, link, subject, button: 'Open your agency' })
    .catch((e) => console.error('Agency notification failed:', e.message));
};

// ---------- my agency ----------

// GET /api/agency: my agency, my role, volume pricing and a few numbers.
export const getMyAgency = async (request, params, user) => {
  try {
    const m = await membershipOf(user);
    if (!m) {
      const tiers = await AgencyTier.find({ active: true }).sort({ minSpend: 1 }).select('name minSpend percent').lean();
      return json({ agency: null, canApply: user.role !== 'admin', tiers });
    }
    const { agency, role } = m;
    const all = seesAllOrders(role);
    const scope = all ? { agency: agency._id } : { agency: agency._id, buyer: user._id };
    const [pricing, projects, openOrders, liveLinks, recent, recentPackages] = await Promise.all([
      pricingOf(agency),
      Project.countDocuments({ agency: agency._id, archived: false }),
      Order.countDocuments({ ...scope, status: { $in: ['pending_acceptance', 'awaiting_brief', 'writing', 'content_review', 'disputed'] } }),
      Order.countDocuments({ ...scope, status: { $in: ['published', 'completed'] }, liveLink: { $exists: true } }),
      Order.find(scope).select('site status product price discount createdAt project buyer').populate('project', 'name').populate('buyer', 'name').sort({ createdAt: -1 }).limit(8).lean(),
      ServiceOrder.find(scope).select('name status price discount createdAt project buyer').populate('project', 'name').populate('buyer', 'name').sort({ createdAt: -1 }).limit(4).lean(),
    ]);
    return json({
      agency: agencyView(agency),
      role,
      pricing,
      stats: { projects, openOrders, liveLinks, spend: pricing.spend },
      recent: [
        ...recent.map((o) => ({ type: 'order', _id: o._id, title: o.site?.domain, status: o.status, paid: o.price - (o.discount || 0), createdAt: o.createdAt, project: o.project?.name, by: o.buyer?.name })),
        ...recentPackages.map((o) => ({ type: 'service', _id: o._id, title: o.name, status: o.status, paid: o.price - (o.discount || 0), createdAt: o.createdAt, project: o.project?.name, by: o.buyer?.name })),
      ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8),
    });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/agency: apply (or apply again after "not approved").
export const applyAgency = async (request, params, user) => {
  try {
    if (user.role === 'admin') return deny('Team accounts can’t apply as an agency.');
    const limited = rateLimit('agency-apply', user.id, { limit: 5, windowMs: HOUR });
    if (limited) return limited;
    const fields = readApplication(await readBody(request));

    const m = await membershipOf(user);
    if (m) {
      if (m.role !== 'owner' || m.agency.status !== 'rejected') {
        return deny('You are already on an agency team.', 409);
      }
      Object.assign(m.agency, fields, { status: 'pending', appliedAt: new Date(), statusReason: undefined });
      await m.agency.save();
      await tellAdmins(m.agency, `${m.agency.name} applied again to be an agency.`);
      return json({ agency: agencyView(m.agency) });
    }

    // Claim the user first, so two quick clicks can't make two agencies.
    const _id = new mongoose.Types.ObjectId();
    const claimed = await User.updateOne({ _id: user._id, agency: { $exists: false } }, { $set: { agency: _id, agencyRole: 'owner' } });
    if (!claimed.modifiedCount) return deny('You are already on an agency team.', 409);
    let agency;
    try {
      agency = await Agency.create({ _id, ...fields, owner: user._id, members: [{ user: user._id, role: 'owner' }] });
    } catch (error) {
      await User.updateOne({ _id: user._id, agency: _id }, { $unset: { agency: 1, agencyRole: 1 } });
      throw error;
    }
    await tellAdmins(agency, `New agency application: ${agency.name} (${fields.monthlyVolume}, team ${fields.teamSize}).`);
    return json({ agency: agencyView(agency) }, 201);
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/agency { name?, website?, ..., brandColor?, contactEmail?, footer? }:
// the owner edits the application (before approval) or the branding.
export const updateAgency = async (request, params, user) => {
  try {
    const m = await mine(user, { check: canBrand });
    if (m.error) return m.error;
    const { agency } = m;
    const body = await readBody(request);
    if (body.name !== undefined) {
      if (agency.status === 'approved' || agency.status === 'suspended') {
        agency.name = str(body.name, 'name', 'Agency name', { min: 2, max: 80 });
        if (body.website !== undefined) agency.website = urlField(body.website, 'website', 'Website');
      } else {
        Object.assign(agency, readApplication(body));
      }
    }
    if (body.brandColor !== undefined) {
      const color = str(body.brandColor, 'brandColor', 'Brand colour', { required: false, max: 7 });
      if (color && !HEX.test(color)) throw new ValidationError('Use a colour like #1F4D3A', 'brandColor');
      agency.set('brand.color', color ? color.toUpperCase() : undefined);
    }
    if (body.contactEmail !== undefined) {
      agency.set('brand.contactEmail', emailField(body.contactEmail, 'contactEmail', { required: false })?.toLowerCase());
    }
    if (body.footer !== undefined) agency.set('brand.footer', str(body.footer, 'footer', 'Report footer', { required: false, max: 300 }));
    await agency.save();
    return json({ agency: agencyView(agency) });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/agency/logo (multipart: logo) · DELETE /api/agency/logo
export const uploadLogo = async (request, params, user) => {
  try {
    const limited = rateLimit('agency-logo', user.id, { limit: 20, windowMs: HOUR });
    if (limited) return limited;
    const m = await mine(user, { check: canBrand });
    if (m.error) return m.error;
    let form;
    try {
      form = await request.formData();
    } catch {
      throw new ValidationError('Choose an image to upload', 'logo');
    }
    const saved = await saveLogo(form.get('logo'), m.agency._id);
    const old = m.agency.brand?.logo?.fileId;
    m.agency.set('brand.logo', { fileId: saved.fileId, contentType: saved.contentType, at: new Date() });
    await m.agency.save();
    await deleteLogo(old);
    return json({ agency: agencyView(m.agency) });
  } catch (error) {
    return serverError(error);
  }
};

export const removeLogo = async (request, params, user) => {
  try {
    const m = await mine(user, { check: canBrand });
    if (m.error) return m.error;
    const old = m.agency.brand?.logo?.fileId;
    m.agency.set('brand.logo', undefined);
    await m.agency.save();
    await deleteLogo(old);
    return json({ agency: agencyView(m.agency) });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/agencies/:id/logo: public (it is printed on reports clients open).
export const getLogo = async (request, params) => {
  try {
    const agency = await Agency.findById(objectId(params.id, 'id', 'Agency')).select('brand.logo').lean();
    const logo = agency?.brand?.logo;
    if (!logo?.fileId) return deny('No logo', 404);
    const stream = openLogo(logo.fileId);
    const body = new ReadableStream({
      start(controller) {
        stream.on('data', (chunk) => controller.enqueue(chunk));
        stream.on('end', () => controller.close());
        stream.on('error', (err) => controller.error(err));
      },
      cancel() { stream.destroy(); },
    });
    return new Response(body, {
      headers: {
        'Content-Type': logo.contentType || 'image/png',
        'Cache-Control': 'public, max-age=604800, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      },
    });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- team ----------

const teamView = async (agency, role) => {
  await agency.populate([{ path: 'members.user', select: 'name email' }, { path: 'invites.invitedBy', select: 'name' }]);
  const now = Date.now();
  return {
    role,
    max: MAX_MEMBERS,
    members: agency.members.filter((x) => x.user).map((x) => ({
      _id: x.user._id, name: x.user.name, email: x.user.email, role: x.role, addedAt: x.addedAt,
    })),
    invites: canManageTeam(role) ? agency.invites.map((i) => ({
      _id: i._id, email: i.email, role: i.role, createdAt: i.createdAt, expiresAt: i.expiresAt, expired: new Date(i.expiresAt).getTime() < now, invitedBy: i.invitedBy?.name,
    })) : [],
  };
};

// GET /api/agency/team
export const getTeam = async (request, params, user) => {
  try {
    const m = await mine(user);
    if (m.error) return m.error;
    return json(await teamView(m.agency, m.role));
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/agency/invites { email, role }: returns the invite link once.
export const createInvite = async (request, params, user) => {
  try {
    const limited = rateLimit('agency-invite', user.id, { limit: 30, windowMs: HOUR });
    if (limited) return limited;
    const m = await mine(user, { approved: true, check: canManageTeam });
    if (m.error) return m.error;
    const { agency, role: myRole } = m;
    const body = await readBody(request);
    const address = emailField(body.email).toLowerCase();
    const role = oneOf(body.role, 'role', 'Role', INVITE_ROLES);
    if (role === 'manager' && myRole !== 'owner') throw new ValidationError('Only the owner can invite managers.', 'role');

    await agency.populate('members.user', 'email');
    if (agency.members.some((x) => x.user?.email?.toLowerCase() === address)) throw new ValidationError('This person is already on your team.', 'email');
    const live = agency.invites.filter((i) => i.email !== address && new Date(i.expiresAt) > new Date());
    if (agency.members.length + live.length >= MAX_MEMBERS) {
      throw new ValidationError(`A team can have at most ${MAX_MEMBERS} people, counting open invites.`, 'email');
    }
    const existing = await User.findOne({ email: address }).collation({ locale: 'en', strength: 2 }).select('name email role agency');
    if (existing?.role === 'admin') throw new ValidationError('That is one of our team’s accounts.', 'email');
    if (existing?.agency) throw new ValidationError('This person is already on another agency’s team.', 'email');

    const token = newToken();
    agency.invites = [
      ...agency.invites.filter((i) => i.email !== address && new Date(i.expiresAt) > new Date()),
      { email: address, role, tokenHash: hashToken(token), invitedBy: user._id, expiresAt: new Date(Date.now() + INVITE_DAYS * DAY) },
    ];
    agency.depopulate('members.user');
    await agency.save();

    const link = `${siteBase()}/join-agency?token=${token}`;
    sendEmailInBackground({
      email: address,
      subject: `${user.name} invited you to ${agency.name} on ${BRAND.name}`,
      html: `<div style="font-family:sans-serif;max-width:560px">
        <p>Hi${existing?.name ? ` ${escapeHtml(existing.name)}` : ''},</p>
        <p>${escapeHtml(user.name)} invited you to join <strong>${escapeHtml(agency.name)}</strong> as ${AGENCY_ROLE_LABEL[role].toLowerCase()} on ${escapeHtml(BRAND.name)}. You will order links and keep client projects with the team.</p>
        <p><a href="${escapeHtml(link)}" style="display:inline-block;background:#14110F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Join the team</a></p>
        <p style="color:#746A62;font-size:13px">The link works for ${INVITE_DAYS} days${existing ? '' : `. Create an account with this email address (${escapeHtml(address)}) first`}. If you weren’t expecting this, ignore it.</p>
      </div>`,
    }, 'Agency invite');
    if (existing) {
      await sendUpdate([existing], { message: `${user.name} invited you to join ${agency.name} as ${AGENCY_ROLE_LABEL[role].toLowerCase()}. Open the email we sent to accept.`, link: '/agency', subject: `Invitation to ${agency.name}`, button: 'Open' }).catch(() => {});
    }
    return json({ link, ...(await teamView(agency, myRole)) }, 201);
  } catch (error) {
    return serverError(error);
  }
};

// DELETE /api/agency/invites/:id
export const cancelInvite = async (request, params, user) => {
  try {
    const m = await mine(user, { check: canManageTeam });
    if (m.error) return m.error;
    const id = objectId(params.id, 'id', 'Invite');
    m.agency.invites = m.agency.invites.filter((i) => idOf(i._id) !== id);
    await m.agency.save();
    return json(await teamView(m.agency, m.role));
  } catch (error) {
    return serverError(error);
  }
};

const findInvite = async (token) => {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return {};
  const hash = hashToken(token);
  const agency = await Agency.findOne({ 'invites.tokenHash': hash });
  return { agency, invite: agency?.invites.find((i) => i.tokenHash === hash) };
};

// GET /api/agency/join?token=: what the invite is for.
export const getInvite = async (request, params, user) => {
  try {
    const limited = rateLimit('agency-join', user.id, { limit: 30, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const { agency, invite } = await findInvite(queryParams(request).token);
    if (!invite) return deny('This invite link isn’t valid any more. Ask for a new one.', 404);
    return json({
      agency: { name: agency.name, logoUrl: logoUrl(agency), status: agency.status },
      role: invite.role,
      email: invite.email,
      emailMatches: invite.email === user.email.toLowerCase(),
      expired: new Date(invite.expiresAt) < new Date(),
      onTeam: idOf(user.agency) === idOf(agency._id),
      otherAgency: !!user.agency && idOf(user.agency) !== idOf(agency._id),
      isAdmin: user.role === 'admin',
    });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/agency/join { token }
export const acceptInvite = async (request, params, user) => {
  try {
    const limited = rateLimit('agency-join', user.id, { limit: 30, windowMs: 10 * MINUTE });
    if (limited) return limited;
    const { token } = await readBody(request);
    const { agency, invite } = await findInvite(token);
    if (!invite) return deny('This invite link isn’t valid any more. Ask for a new one.', 404);
    if (new Date(invite.expiresAt) < new Date()) return deny('This invite has expired. Ask for a new one.', 410);
    if (invite.email !== user.email.toLowerCase()) return deny(`This invite is for ${invite.email}. Sign in with that email address.`);
    if (user.role === 'admin') return deny('Team accounts can’t join an agency.');
    if (agency.status !== 'approved') return deny('This agency can’t add people right now.');
    if (agency.members.length >= MAX_MEMBERS) return deny(`This team is full (${MAX_MEMBERS} people).`, 409);

    const claimed = await User.updateOne({ _id: user._id, agency: { $exists: false } }, { $set: { agency: agency._id, agencyRole: invite.role } });
    if (!claimed.modifiedCount) return deny('You are already on an agency team. Leave it first.', 409);
    const saved = await Agency.updateOne(
      { _id: agency._id, 'members.user': { $ne: user._id } },
      { $push: { members: { user: user._id, role: invite.role, addedAt: new Date() } }, $pull: { invites: { _id: invite._id } } },
    );
    if (!saved.modifiedCount) {
      await User.updateOne({ _id: user._id, agency: agency._id }, { $unset: { agency: 1, agencyRole: 1 } });
      return deny('Could not join the team. Try again.', 409);
    }
    await tellPeople([agency.owner, invite.invitedBy].filter(Boolean), {
      message: `${user.name} joined ${agency.name} as ${AGENCY_ROLE_LABEL[invite.role].toLowerCase()}.`,
      link: '/agency/team',
      subject: `${user.name} joined ${agency.name}`,
    });
    return json({ message: `You joined ${agency.name}.` });
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/agency/members/:userId { role }: the owner changes a role, or
// hands the agency over (role "owner"; they become a manager).
export const updateMember = async (request, params, user) => {
  try {
    const m = await mine(user, { check: canBrand });
    if (m.error) return m.error;
    const { agency } = m;
    const targetId = objectId(params.userId, 'userId', 'Member');
    const role = oneOf((await readBody(request)).role, 'role', 'Role', ['owner', 'manager', 'member']);
    const member = agency.members.find((x) => idOf(x.user) === targetId);
    if (!member) return deny('That person isn’t on your team.', 404);
    if (targetId === user.id) throw new ValidationError('Hand the agency to someone else to change your own role.', 'role');
    if (role === 'owner') {
      const me = agency.members.find((x) => idOf(x.user) === user.id);
      me.role = 'manager';
      member.role = 'owner';
      agency.owner = member.user;
      await agency.save();
      await Promise.all([
        User.updateOne({ _id: user._id }, { $set: { agencyRole: 'manager' } }),
        User.updateOne({ _id: targetId }, { $set: { agencyRole: 'owner' } }),
      ]);
      await tellPeople([targetId], { message: `${user.name} made you the owner of ${agency.name}.`, subject: `You now own ${agency.name}` });
    } else {
      member.role = role;
      await agency.save();
      await User.updateOne({ _id: targetId, agency: agency._id }, { $set: { agencyRole: role } });
    }
    return json(await teamView(agency, role === 'owner' ? 'manager' : m.role));
  } catch (error) {
    return serverError(error);
  }
};

// DELETE /api/agency/members/:userId: remove someone, or leave (your own id).
// Orders they placed stay with the agency.
export const removeMember = async (request, params, user) => {
  try {
    const m = await mine(user);
    if (m.error) return m.error;
    const { agency, role } = m;
    const targetId = objectId(params.userId, 'userId', 'Member');
    const member = agency.members.find((x) => idOf(x.user) === targetId);
    if (!member) return deny('That person isn’t on your team.', 404);
    const self = targetId === user.id;
    if (member.role === 'owner') return deny(self ? 'Hand the agency to someone else before you leave.' : 'The owner can’t be removed.');
    if (!self && !(role === 'owner' || (role === 'manager' && member.role === 'member'))) {
      return deny('Your role on the team can’t remove this person.');
    }
    await Agency.updateOne({ _id: agency._id }, { $pull: { members: { user: member.user } } });
    await User.updateOne({ _id: targetId, agency: agency._id }, { $unset: { agency: 1, agencyRole: 1 } });
    if (!self) {
      await tellPeople([targetId], { message: `${user.name} removed you from ${agency.name}. Your own orders are still in your account.`, link: '/orders', subject: `You left ${agency.name}` });
      const fresh = await Agency.findById(agency._id);
      return json(await teamView(fresh, role));
    }
    await tellPeople([agency.owner], { message: `${user.name} left ${agency.name}.`, link: '/agency/team', subject: `${user.name} left ${agency.name}` });
    return json({ left: true });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- projects ----------

const readProject = (body, partial = false) => {
  const out = {};
  if (!partial || body.name !== undefined) out.name = str(body.name, 'name', 'Project name', { min: 2, max: 120 });
  if (!partial || body.clientName !== undefined) out.clientName = str(body.clientName, 'clientName', 'Client name', { required: false, max: 120 }) || '';
  if (!partial || body.website !== undefined) out.website = urlField(body.website, 'website', 'Client website', { required: false }) || '';
  if (!partial || body.notes !== undefined) out.notes = str(body.notes, 'notes', 'Notes', { required: false, max: 2000 }) || '';
  return out;
};

const projectView = (p, counts) => ({
  _id: p._id,
  name: p.name,
  clientName: p.clientName || '',
  website: p.website || '',
  notes: p.notes || '',
  archived: !!p.archived,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  shared: !!p.share?.tokenHash,
  shareTitle: p.share?.title || '',
  shareViews: p.share?.views || 0,
  shareLastViewedAt: p.share?.lastViewedAt || null,
  ...(counts ? { counts } : {}),
});

// Orders, live links and packages per project.
const projectCounts = async (agencyId, ids) => {
  const match = { agency: new mongoose.Types.ObjectId(idOf(agencyId)), project: { $in: ids }, status: { $ne: 'cancelled' } };
  const [orders, packages] = await Promise.all([
    Order.aggregate([{ $match: match }, {
      $group: {
        _id: '$project',
        orders: { $sum: 1 },
        live: { $sum: { $cond: [{ $and: [{ $in: ['$status', ['published', 'completed']] }, { $gt: ['$liveLink', null] }] }, 1, 0] } },
        last: { $max: '$createdAt' },
      },
    }]),
    ServiceOrder.aggregate([{ $match: match }, { $group: { _id: '$project', packages: { $sum: 1 }, last: { $max: '$createdAt' } } }]),
  ]);
  const out = new Map(ids.map((id) => [String(id), { orders: 0, live: 0, packages: 0, last: null }]));
  orders.forEach((r) => Object.assign(out.get(String(r._id)), { orders: r.orders, live: r.live, last: r.last }));
  packages.forEach((r) => {
    const c = out.get(String(r._id));
    c.packages = r.packages;
    if (!c.last || r.last > c.last) c.last = r.last;
  });
  return out;
};

// GET /api/agency/projects?archived=1&search=
export const getProjects = async (request, params, user) => {
  try {
    const m = await mine(user, { approved: true });
    if (m.error) return m.error;
    const q = queryParams(request);
    const search = str(q.search, 'search', 'Search', { required: false, max: 100 });
    const query = { agency: m.agency._id, archived: q.archived === '1' };
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: re }, { clientName: re }, { website: re }];
    }
    const projects = await Project.find(query).sort({ updatedAt: -1 }).limit(MAX_PROJECTS).lean();
    const counts = await projectCounts(m.agency._id, projects.map((p) => p._id));
    const archived = await Project.countDocuments({ agency: m.agency._id, archived: true });
    return json({ projects: projects.map((p) => projectView(p, counts.get(String(p._id)))), archived, role: m.role });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/agency/projects { name, clientName?, website?, notes? }
export const createProject = async (request, params, user) => {
  try {
    const limited = rateLimit('agency-project', user.id, { limit: 60, windowMs: HOUR });
    if (limited) return limited;
    const m = await mine(user, { approved: true });
    if (m.error) return m.error;
    if (await Project.countDocuments({ agency: m.agency._id }) >= MAX_PROJECTS) {
      throw new ValidationError(`An agency can have at most ${MAX_PROJECTS} projects. Archive or delete old ones first.`, 'name');
    }
    const project = await Project.create({ ...readProject(await readBody(request)), agency: m.agency._id, createdBy: user._id });
    return json({ project: projectView(project) }, 201);
  } catch (error) {
    return serverError(error);
  }
};

const myProject = async (user, id, opts) => {
  const m = await mine(user, { approved: true, ...opts });
  if (m.error) return m;
  const project = await Project.findOne({ _id: objectId(id, 'id', 'Project'), agency: m.agency._id });
  if (!project) return { error: deny('Project not found', 404) };
  return { ...m, project };
};

const orderRow = (o, user, all) => {
  const canOpen = all || idOf(o.buyer) === user.id;
  return {
    type: 'order',
    _id: o._id,
    title: o.site?.domain,
    product: o.product || 'guest_post',
    status: o.status,
    liveLink: o.liveLink,
    linkStatus: o.link?.status,
    targetUrl: o.targetUrl,
    anchorText: o.anchorText,
    by: o.buyer?.name,
    createdAt: o.createdAt,
    canOpen,
    ...(canOpen ? { paid: Math.round((o.price - (o.discount || 0)) * 100) / 100 } : {}),
  };
};
const packageRow = (o, user, all) => {
  const canOpen = all || idOf(o.buyer) === user.id;
  return {
    type: 'service',
    _id: o._id,
    title: o.name,
    option: o.option?.name,
    status: o.status,
    by: o.buyer?.name,
    createdAt: o.createdAt,
    canOpen,
    ...(canOpen ? { paid: Math.round((o.price - (o.discount || 0)) * 100) / 100 } : {}),
  };
};

// GET /api/agency/projects/:id: the project and everything filed under it.
export const getProject = async (request, params, user) => {
  try {
    const r = await myProject(user, params.id);
    if (r.error) return r.error;
    const all = seesAllOrders(r.role);
    const [orders, packages] = await Promise.all([
      Order.find({ project: r.project._id }).select('site product status liveLink link.status targetUrl anchorText buyer price discount createdAt').populate('buyer', 'name').sort({ createdAt: -1 }).limit(500).lean(),
      ServiceOrder.find({ project: r.project._id }).select('name option status buyer price discount createdAt').populate('buyer', 'name').sort({ createdAt: -1 }).limit(200).lean(),
    ]);
    return json({
      project: projectView(r.project),
      role: r.role,
      orders: orders.map((o) => orderRow(o, user, all)),
      packages: packages.map((o) => packageRow(o, user, all)),
    });
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/agency/projects/:id { name?, clientName?, website?, notes?, archived? }
export const updateProject = async (request, params, user) => {
  try {
    const r = await myProject(user, params.id);
    if (r.error) return r.error;
    const body = await readBody(request);
    Object.assign(r.project, readProject(body, true));
    if (body.archived !== undefined) {
      if (!canManageProjects(r.role)) return deny('Only the owner and managers can archive projects.');
      r.project.archived = bool(body.archived, 'archived', 'Archived');
    }
    await r.project.save();
    return json({ project: projectView(r.project) });
  } catch (error) {
    return serverError(error);
  }
};

// DELETE /api/agency/projects/:id: only an empty project (else archive it).
export const deleteProject = async (request, params, user) => {
  try {
    const r = await myProject(user, params.id, { check: canManageProjects });
    if (r.error) return r.error;
    const used = (await Order.exists({ project: r.project._id })) || (await ServiceOrder.exists({ project: r.project._id }));
    if (used) return deny('This project has orders. Archive it instead.', 409);
    await r.project.deleteOne();
    return json({ deleted: true });
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/agency/projects/:id/share { on, title? }: the client's link.
// A new link is made each time it is turned on (the old one stops working).
export const shareProject = async (request, params, user) => {
  try {
    const r = await myProject(user, params.id, { check: canManageProjects });
    if (r.error) return r.error;
    const body = await readBody(request);
    const on = bool(body.on, 'on', 'Share', { required: true });
    if (!on) {
      r.project.set('share', undefined);
      await r.project.save();
      return json({ project: projectView(r.project) });
    }
    const title = str(body.title, 'title', 'Report title', { required: false, max: 120 });
    if (body.rotate === false && r.project.share?.tokenHash) {
      r.project.set('share.title', title || '');
      await r.project.save();
      return json({ project: projectView(r.project) });
    }
    const token = newToken();
    r.project.set('share', { tokenHash: hashToken(token), title: title || '', createdAt: new Date(), views: 0 });
    await r.project.save();
    return json({ project: projectView(r.project), link: `${siteBase()}/client-report/${token}` });
  } catch (error) {
    return serverError(error);
  }
};

const readPeriod = (q) => {
  const day = (v, field, end) => {
    if (!v) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new ValidationError('Use a date like 2026-01-31', field);
    const d = new Date(`${v}T${end ? '23:59:59.999' : '00:00:00.000'}Z`);
    if (Number.isNaN(d.getTime())) throw new ValidationError('That date isn’t valid', field);
    return d;
  };
  const from = day(q.from, 'from');
  const to = day(q.to, 'to', true);
  if (from && to && from > to) throw new ValidationError('The start date is after the end date', 'from');
  return { from, to };
};

// GET /api/agency/projects/:id/report?from=&to=&costs=1
export const getProjectReport = async (request, params, user) => {
  try {
    const r = await myProject(user, params.id);
    if (r.error) return r.error;
    const q = queryParams(request);
    const costs = q.costs === '1' && seesAllOrders(r.role);
    return json(await buildReport(r.project, r.agency, { ...readPeriod(q), costs }));
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/reports/:token?from=&to=: the client's read-only report (no sign-in).
export const getSharedReport = async (request, params) => {
  try {
    const token = String(params.token || '');
    if (token.length < 20 || token.length > 100) return deny('This report link isn’t valid.', 404);
    const project = await Project.findOne({ 'share.tokenHash': hashToken(token) });
    const agency = project && await Agency.findById(project.agency);
    if (!project || !agency || agency.status !== 'approved' || project.archived) return deny('This report link isn’t valid any more.', 404);
    await Project.updateOne({ _id: project._id }, { $inc: { 'share.views': 1 }, $set: { 'share.lastViewedAt': new Date() } }, { timestamps: false });
    const report = await buildReport(project, agency, { ...readPeriod(queryParams(request)), costs: false });
    delete report.project._id;
    const res = json(report);
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    res.headers.set('Cache-Control', 'private, no-store');
    return res;
  } catch (error) {
    return serverError(error);
  }
};

// ---------- orders ----------

// GET /api/agency/checkout: the volume discount and projects for an order form.
export const getCheckoutInfo = async (request, params, user) => {
  try {
    const m = await membershipOf(user);
    if (!m || m.agency.status !== 'approved') return json({ agency: null });
    const [pricing, projects] = await Promise.all([
      pricingOf(m.agency),
      Project.find({ agency: m.agency._id, archived: false }).select('name clientName').sort({ updatedAt: -1 }).limit(MAX_PROJECTS).lean(),
    ]);
    return json({
      agency: { name: m.agency.name },
      percent: pricing.percent,
      label: pricing.override ? 'Agency rate' : pricing.tier ? `${pricing.tier.name} tier` : 'Agency rate',
      projects: projects.map((p) => ({ _id: p._id, name: p.name, clientName: p.clientName || '' })),
    });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/agency/unfiled: recent orders not under a project, to file them.
export const getUnfiled = async (request, params, user) => {
  try {
    const m = await mine(user, { approved: true });
    if (m.error) return m.error;
    const all = seesAllOrders(m.role);
    // Owners and managers: the agency's orders. Everyone: their own orders,
    // including ones placed before they joined.
    const scope = all ? { $or: [{ agency: m.agency._id }, { buyer: user._id, agency: { $exists: false } }] } : { buyer: user._id, $or: [{ agency: m.agency._id }, { agency: { $exists: false } }] };
    const base = { ...scope, project: { $exists: false }, status: { $ne: 'cancelled' } };
    const [orders, packages] = await Promise.all([
      Order.find({ ...base, kind: { $ne: 'self' }, serviceOrder: { $exists: false } }).select('site product status liveLink buyer price discount createdAt clientName').populate('buyer', 'name').sort({ createdAt: -1 }).limit(100).lean(),
      ServiceOrder.find(base).select('name option status buyer price discount createdAt clientName').populate('buyer', 'name').sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    return json({
      orders: orders.map((o) => ({ ...orderRow(o, user, true), clientName: o.clientName })),
      packages: packages.map((o) => ({ ...packageRow(o, user, true), clientName: o.clientName })),
    });
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/agency/file { type: order|service, ids: [], projectId|null }:
// file orders under a project (or take them out of one).
export const fileOrders = async (request, params, user) => {
  try {
    const m = await mine(user, { approved: true });
    if (m.error) return m.error;
    const body = await readBody(request);
    const type = oneOf(body.type, 'type', 'Type', ['order', 'service']);
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, 101) : [];
    if (!ids.length || ids.length > 100) throw new ValidationError('Choose between 1 and 100 orders', 'ids');
    ids.forEach((id) => objectId(id, 'ids', 'Order'));
    let project = null;
    if (body.projectId) {
      project = await Project.findOne({ _id: objectId(body.projectId, 'projectId', 'Project'), agency: m.agency._id, archived: false }).select('_id');
      if (!project) throw new ValidationError('That project doesn’t exist or is archived.', 'projectId');
    }
    const all = seesAllOrders(m.role);
    const Model = type === 'order' ? Order : ServiceOrder;
    const which = all
      ? { $or: [{ agency: m.agency._id }, { buyer: user._id, agency: { $exists: false } }] }
      : { buyer: user._id, $or: [{ agency: m.agency._id }, { agency: { $exists: false } }] };
    const filter = { _id: { $in: ids }, ...which, ...(type === 'order' ? { kind: { $ne: 'self' }, serviceOrder: { $exists: false } } : {}) };
    const update = project
      ? { $set: { project: project._id, agency: m.agency._id } }
      : { $unset: { project: 1 } };
    const res = await Model.updateMany(filter, update, { timestamps: false });
    return json({ updated: res.modifiedCount });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- our team ----------

// GET /api/admin/agencies?status=&search=&page=
export const getAdminAgencies = async (request) => {
  try {
    const q = queryParams(request);
    const paging = getPaging(request, { defaultLimit: 25, maxLimit: 100 });
    const status = oneOf(q.status, 'status', 'Status', ['all', ...AGENCY_STATUSES], { required: false }) || 'pending';
    const search = str(q.search, 'search', 'Search', { required: false, max: 100 });
    const query = status === 'all' ? {} : { status };
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      const owners = await User.find({ $or: [{ name: re }, { email: re }] }).select('_id').limit(200).lean();
      query.$or = [{ name: re }, { website: re }, { owner: { $in: owners.map((o) => o._id) } }];
    }
    const [rows, total, counts] = await Promise.all([
      Agency.find(query).populate('owner', 'name email').sort({ appliedAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
      Agency.countDocuments(query),
      Agency.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    const spends = await Promise.all(rows.map((a) => (a.status === 'approved' ? spendOf(a._id) : 0)));
    return json({
      agencies: rows.map((a, i) => ({ ...agencyView(a, { admin: true }), spend: spends[i] })),
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
      ...pageInfo(total, paging),
    });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/agencies/:id
export const getAdminAgency = async (request, params) => {
  try {
    const agency = await Agency.findById(objectId(params.id, 'id', 'Agency'))
      .populate('owner', 'name email createdAt')
      .populate('members.user', 'name email')
      .populate('reviewedBy', 'name');
    if (!agency) return deny('Agency not found', 404);
    const paidAll = { $group: { _id: null, n: { $sum: 1 }, total: { $sum: { $subtract: ['$price', { $ifNull: ['$discount', 0] }] } }, saved: { $sum: { $ifNull: ['$agencyDiscount', 0] } } } };
    const match = { agency: agency._id, status: { $ne: 'cancelled' } };
    const [pricing, projects, [orders], [packages], recent] = await Promise.all([
      pricingOf(agency),
      Project.countDocuments({ agency: agency._id }),
      Order.aggregate([{ $match: match }, paidAll]),
      ServiceOrder.aggregate([{ $match: match }, paidAll]),
      Order.find({ agency: agency._id }).select('site status price discount agencyDiscount createdAt buyer').populate('buyer', 'name').sort({ createdAt: -1 }).limit(10).lean(),
    ]);
    return json({
      agency: agencyView(agency, { admin: true }),
      members: agency.members.filter((x) => x.user).map((x) => ({ _id: x.user._id, name: x.user.name, email: x.user.email, role: x.role, addedAt: x.addedAt })),
      invites: agency.invites.length,
      projects,
      pricing,
      totals: {
        orders: (orders?.n || 0) + (packages?.n || 0),
        paid: Math.round(((orders?.total || 0) + (packages?.total || 0)) * 100) / 100,
        saved: Math.round(((orders?.saved || 0) + (packages?.saved || 0)) * 100) / 100,
      },
      recent: recent.map((o) => ({ _id: o._id, site: o.site?.domain, status: o.status, paid: o.price - (o.discount || 0), agencyDiscount: o.agencyDiscount || 0, createdAt: o.createdAt, by: o.buyer?.name })),
    });
  } catch (error) {
    return serverError(error);
  }
};

const ACTIONS = {
  approve: { from: ['pending', 'rejected', 'suspended'], to: 'approved' },
  reject: { from: ['pending'], to: 'rejected', reason: true },
  suspend: { from: ['approved'], to: 'suspended', reason: true },
};

// PUT /api/admin/agencies/:id { action?: approve|reject|suspend, reason?, discountOverride?, adminNote? }
export const reviewAgency = async (request, params, user) => {
  try {
    const agency = await Agency.findById(objectId(params.id, 'id', 'Agency'));
    if (!agency) return deny('Agency not found', 404);
    const body = await readBody(request);
    let told = null;
    if (body.action !== undefined) {
      const action = oneOf(body.action, 'action', 'Action', Object.keys(ACTIONS));
      const rule = ACTIONS[action];
      if (!rule.from.includes(agency.status)) throw new ValidationError(`This agency is ${agency.status}; it can’t be ${action === 'approve' ? 'approved' : `${action}ed`} now.`, 'action');
      const reason = str(body.reason, 'reason', 'Reason', { required: !!rule.reason, max: 1000 });
      const wasSuspended = agency.status === 'suspended';
      agency.status = rule.to;
      agency.statusReason = rule.reason ? reason : undefined;
      agency.reviewedAt = new Date();
      agency.reviewedBy = user._id;
      told = {
        approve: wasSuspended
          ? { to: agency.members.map((x) => x.user), message: `${agency.name} is active again. Volume pricing, projects and client reports are back on.` }
          : { to: [agency.owner], message: `${agency.name} is approved as an agency. Invite your team, add client projects and get volume pricing.` },
        reject: { to: [agency.owner], message: `${agency.name} wasn’t approved as an agency: ${reason}. You can update the application and apply again.` },
        suspend: { to: agency.members.map((x) => x.user), message: `${agency.name} is suspended: ${reason}. Agency pricing and shared reports are paused. Contact support with questions.` },
      }[action];
    }
    if (body.discountOverride !== undefined) {
      agency.discountOverride = body.discountOverride === null || body.discountOverride === ''
        ? undefined
        : num(body.discountOverride, 'discountOverride', 'Fixed discount', { min: 0, max: MAX_TIER_PERCENT });
    }
    if (body.adminNote !== undefined) agency.adminNote = str(body.adminNote, 'adminNote', 'Note', { required: false, max: 2000 }) || '';
    await agency.save();
    if (told) await tellPeople(told.to, { message: told.message, subject: `Your agency: ${agency.name}` });
    return getAdminAgency(request, { id: String(agency._id) });
  } catch (error) {
    return serverError(error);
  }
};

// ---------- volume tiers ----------

const readTier = (body) => ({
  name: str(body.name, 'name', 'Tier name', { min: 2, max: 40 }),
  minSpend: num(body.minSpend, 'minSpend', 'Spend needed', { min: 0, max: 10_000_000 }),
  percent: num(body.percent, 'percent', 'Discount', { min: 0.5, max: MAX_TIER_PERCENT }),
  active: body.active === undefined ? true : bool(body.active, 'active', 'Active'),
});

// GET /api/admin/agency-tiers · POST { name, minSpend, percent, active? }
export const getTiers = async () => {
  try {
    const tiers = await AgencyTier.find().sort({ minSpend: 1 }).lean();
    return json({ tiers });
  } catch (error) {
    return serverError(error);
  }
};

export const createTier = async (request) => {
  try {
    if (await AgencyTier.countDocuments() >= 12) throw new ValidationError('Keep it to 12 tiers at most.', 'name');
    const tier = await AgencyTier.create(readTier(await readBody(request)));
    return json({ tier }, 201);
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/admin/agency-tiers/:id · DELETE /api/admin/agency-tiers/:id
export const updateTier = async (request, params) => {
  try {
    const tier = await AgencyTier.findById(objectId(params.id, 'id', 'Tier'));
    if (!tier) return deny('Tier not found', 404);
    Object.assign(tier, readTier({ ...tier.toObject(), ...(await readBody(request)) }));
    await tier.save();
    return json({ tier });
  } catch (error) {
    return serverError(error);
  }
};

export const deleteTier = async (request, params) => {
  try {
    await AgencyTier.deleteOne({ _id: objectId(params.id, 'id', 'Tier') });
    return json({ deleted: true });
  } catch (error) {
    return serverError(error);
  }
};
