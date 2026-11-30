import Setting from './models/Setting';
import { isOwnerEmail } from './owner';
import { areasOf } from '@/data/staff';

// Module 11: which admin areas a team member opens, and the security
// settings (cached for a short while, they are read on every admin request).

// The owner is always a super admin; older admins without a role too.
export const staffRoleOf = (user) => {
  if (user?.role !== 'admin') return null;
  if (isOwnerEmail(user.email)) return 'super_admin';
  return user.staffRole || 'super_admin';
};

export const areasOfUser = (user) => areasOf(staffRoleOf(user));

// `area` "*" = any team member.
export const can = (user, area) => {
  const role = staffRoleOf(user);
  if (!role) return false;
  return area === '*' || areasOf(role).includes(area);
};

const DEFAULT_SECURITY = { requireStaff2fa: false };
const cache = globalThis.__lrSecurity || (globalThis.__lrSecurity = { value: null, at: 0 });

export const getSecurity = async () => {
  if (cache.value && Date.now() - cache.at < 30_000) return cache.value;
  const doc = await Setting.findOne({ key: 'security' }).lean();
  cache.value = { ...DEFAULT_SECURITY, ...(doc?.value || {}) };
  cache.at = Date.now();
  return cache.value;
};

export const setSecurity = async (changes, by) => {
  const next = { ...(await getSecurity()), ...changes };
  await Setting.updateOne({ key: 'security' }, { $set: { value: next, updatedBy: by } }, { upsert: true });
  cache.value = next;
  cache.at = Date.now();
  return next;
};

// Team members must set up two-step login before using the admin panel
// when the super admin turned that on.
export const mustSetUp2fa = async (user) => user?.role === 'admin' && !user.twoFactor?.enabled && (await getSecurity()).requireStaff2fa;
