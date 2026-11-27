// Module 9: agencies and resellers. Shared by the server and the screens.

export const AGENCY_STATUSES = ['pending', 'approved', 'rejected', 'suspended'];
export const AGENCY_STATUS_LABEL = {
  pending: 'Waiting for review',
  approved: 'Approved',
  rejected: 'Not approved',
  suspended: 'Suspended',
};
export const AGENCY_STATUS_TONE = { pending: 'warning', approved: 'success', rejected: 'danger', suspended: 'neutral' };

// owner: everything, including branding and roles. manager: projects, team
// invites and every order the agency placed. member: orders and projects,
// but only their own orders open in full.
export const AGENCY_ROLES = ['owner', 'manager', 'member'];
export const AGENCY_ROLE_LABEL = { owner: 'Owner', manager: 'Manager', member: 'Member' };
export const AGENCY_ROLE_TEXT = {
  owner: 'Everything, including branding, roles and removing people.',
  manager: 'Projects, inviting members, and every order the agency placed.',
  member: 'Places orders and files them under projects. Opens only their own orders.',
};
export const INVITE_ROLES = ['manager', 'member'];

const POWER = { owner: 3, manager: 2, member: 1 };
// Owners and managers see and act on every order the agency placed.
export const seesAllOrders = (role) => (POWER[role] || 0) >= POWER.manager;
export const canManageTeam = (role) => (POWER[role] || 0) >= POWER.manager;
export const canManageProjects = (role) => (POWER[role] || 0) >= POWER.manager;
export const canBrand = (role) => role === 'owner';

export const TEAM_SIZES = ['Just me', '2–5', '6–20', '21–50', '50+'];
export const MONTHLY_VOLUMES = ['Under 10 links', '10–50 links', '50–200 links', '200+ links'];

export const MAX_MEMBERS = 30;
export const MAX_PROJECTS = 500;
export const INVITE_DAYS = 7;
// Volume tiers count what the agency spent over this many days.
export const SPEND_WINDOW_DAYS = 90;
export const MAX_TIER_PERCENT = 50;

export const DEFAULT_BRAND_COLOR = '#1F4D3A';
export const LOGO_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
export const MAX_LOGO_BYTES = 1024 * 1024;
