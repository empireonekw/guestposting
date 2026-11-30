import User from '../models/User';
import { json, readBody, serverError } from '../http';
import { email as emailField, oneOf, bool, objectId } from '../validate';
import logActivity from '../logger';
import { sendUpdate } from '../orderEvents';
import { isOwnerEmail } from '../owner';
import {
  staffRoleOf, areasOfUser, getSecurity, setSecurity, mustSetUp2fa,
} from '../staff';
import { STAFF_ROLES, STAFF_ROLE_LABEL } from '@/data/staff';

// Module 11: Admin → Staff. Super admins add team members, pick their
// roles, reset a lost two-step login, and set the security rules.

const deny = (message, status = 403) => json({ message }, status);

const staffView = (u, me) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  staffRole: staffRoleOf(u),
  roleSet: !!u.staffRole,
  isOwner: isOwnerEmail(u.email),
  isMe: String(u._id) === me.id,
  isSuspended: !!u.isSuspended,
  twoFactor: !!u.twoFactor?.enabled,
  lastLoginAt: u.lastLoginAt || null,
  createdAt: u.createdAt,
});

const list = async (me) => {
  const [staff, security] = await Promise.all([
    User.find({ role: 'admin' }).select('name email role staffRole isSuspended twoFactor.enabled lastLoginAt createdAt').sort({ createdAt: 1 }).lean(),
    getSecurity(),
  ]);
  return { staff: staff.map((u) => staffView(u, me)), security };
};

// GET /api/admin/me: my role and areas (any team member).
export const getMe = async (request, params, user) => {
  try {
    return json({
      staffRole: staffRoleOf(user),
      areas: areasOfUser(user),
      twoFactor: !!user.twoFactor?.enabled,
      mustSetUp2fa: await mustSetUp2fa(user),
    });
  } catch (error) {
    return serverError(error);
  }
};

// GET /api/admin/staff
export const getStaff = async (request, params, user) => {
  try {
    return json(await list(user));
  } catch (error) {
    return serverError(error);
  }
};

// POST /api/admin/staff { email, staffRole }: an existing account joins our team.
export const addStaff = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const address = emailField(body.email).toLowerCase();
    const staffRole = oneOf(body.staffRole, 'staffRole', 'Role', STAFF_ROLES);
    const person = await User.findOne({ email: address }).collation({ locale: 'en', strength: 2 });
    if (!person) return json({ message: 'No account uses this email. Ask them to sign up first, then add them here.', field: 'email' }, 404);
    if (person.role === 'admin') return json({ message: 'This person is already on the team.', field: 'email' }, 409);
    if (person.agency) return json({ message: 'This person is on an agency team. They need to leave it first.', field: 'email' }, 409);
    if (person.isSuspended) return json({ message: 'This account is suspended.', field: 'email' }, 409);
    const was = person.role;
    person.role = 'admin';
    person.staffRole = staffRole;
    await person.save();
    await logActivity(user.id, 'STAFF_ADDED', person._id, `${person.email}: ${was} -> admin (${STAFF_ROLE_LABEL[staffRole]})`);
    await sendUpdate([person], {
      message: `${user.name} added you to our team as ${STAFF_ROLE_LABEL[staffRole].toLowerCase()}. Sign out and in again to see the admin panel.`,
      link: '/admin',
      subject: 'You were added to the team',
      button: 'Open the admin panel',
    }).catch(() => {});
    return json(await list(user), 201);
  } catch (error) {
    return serverError(error);
  }
};

const target = async (params, user) => {
  const person = await User.findById(objectId(params.id, 'id', 'Team member'));
  if (!person || person.role !== 'admin') return { error: deny('Team member not found', 404) };
  if (isOwnerEmail(person.email)) return { error: deny('The site owner is always a super admin. Their two-step login can only be reset with the server script.') };
  if (String(person._id) === user.id) return { error: deny('You can’t change your own team account here. Ask another super admin.') };
  return { person };
};

// PUT /api/admin/staff/:id { staffRole?, reset2fa? }
export const updateStaff = async (request, params, user) => {
  try {
    const { person, error } = await target(params, user);
    if (error) return error;
    const body = await readBody(request);
    const changes = [];
    if (body.staffRole !== undefined) {
      const staffRole = oneOf(body.staffRole, 'staffRole', 'Role', STAFF_ROLES);
      if (staffRole !== staffRoleOf(person)) changes.push(`role ${staffRoleOf(person)} -> ${staffRole}`);
      person.staffRole = staffRole;
    }
    if (bool(body.reset2fa, 'reset2fa', 'Reset') === true && person.twoFactor?.enabled) {
      person.set('twoFactor', { enabled: false });
      // Their signed-in sessions end; they sign in with the password only
      // and set it up again.
      person.tokenVersion = (person.tokenVersion || 0) + 1;
      changes.push('two-step login reset');
    }
    await person.save();
    if (changes.length) await logActivity(user.id, 'STAFF_CHANGED', person._id, `${person.email}: ${changes.join(', ')}`);
    return json(await list(user));
  } catch (error) {
    return serverError(error);
  }
};

// DELETE /api/admin/staff/:id: they become a normal buyer account again.
export const removeStaff = async (request, params, user) => {
  try {
    const { person, error } = await target(params, user);
    if (error) return error;
    person.role = 'buyer';
    person.staffRole = undefined;
    person.tokenVersion = (person.tokenVersion || 0) + 1;
    await person.save();
    await logActivity(user.id, 'STAFF_REMOVED', person._id, `${person.email}: admin -> buyer`);
    return json(await list(user));
  } catch (error) {
    return serverError(error);
  }
};

// PUT /api/admin/security { requireStaff2fa }
export const updateSecurity = async (request, params, user) => {
  try {
    const body = await readBody(request);
    const requireStaff2fa = bool(body.requireStaff2fa, 'requireStaff2fa', 'Require two-step login', { required: true });
    if (requireStaff2fa && !user.twoFactor?.enabled) {
      return json({ message: 'Turn on two-step login for your own account first (Settings → Security), so you aren’t locked out.', field: 'requireStaff2fa' }, 409);
    }
    await setSecurity({ requireStaff2fa }, user._id);
    await logActivity(user.id, 'SECURITY_CHANGED', null, `Two-step login for the team: ${requireStaff2fa ? 'required' : 'optional'}`);
    return json(await list(user));
  } catch (error) {
    return serverError(error);
  }
};
