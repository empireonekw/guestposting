// Module 11: our team's roles. Shared by the server and the screens.
//
// Every admin account has a staff role. Each role opens some areas of the
// admin panel; the server checks the area on every admin request. Admin
// accounts made before Module 11 have no role yet and count as super admins
// (nothing changes for them until the super admin picks a role).

export const STAFF_AREAS = {
  catalog: { label: 'Catalog', text: 'Listings, metrics, niches and countries, services and packages.' },
  orders: { label: 'Orders', text: 'Orders, packages, link monitor, disputes and order chats.' },
  people: { label: 'People', text: 'Users, seller approval and agencies.' },
  reviews: { label: 'Reviews', text: 'Reviews and seller badges.' },
  money: { label: 'Money', text: 'Coupons and agency pricing (payouts later).' },
  support: { label: 'Support', text: 'The support inbox, contact messages and every chat.' },
  content: { label: 'Content', text: 'Article checks and the flagged content queue.' },
  marketing: { label: 'Marketing', text: 'Blog, pages, the announcement bar, email templates and referrals.' },
  system: { label: 'System', text: 'Activity log and code flow.' },
  staff: { label: 'Staff', text: 'Team accounts, their roles and security settings.' },
};

export const STAFF_ROLES = ['super_admin', 'manager', 'support', 'moderator', 'finance'];

export const STAFF_ROLE_LABEL = {
  super_admin: 'Super admin',
  manager: 'Manager',
  support: 'Support',
  moderator: 'Moderator',
  finance: 'Finance',
};

export const ROLE_AREAS = {
  super_admin: Object.keys(STAFF_AREAS),
  manager: ['catalog', 'orders', 'people', 'reviews', 'money', 'support', 'content', 'marketing', 'system'],
  support: ['orders', 'support', 'reviews', 'content'],
  moderator: ['catalog', 'reviews', 'people', 'content'],
  finance: ['money', 'orders'],
};

export const STAFF_ROLE_TEXT = {
  super_admin: 'Everything, including team accounts and security.',
  manager: 'Everything except team accounts and security.',
  support: 'Orders, the support inbox, reviews and content checks.',
  moderator: 'Listings and metrics, reviews, users, agencies and content checks.',
  finance: 'Coupons, agency pricing and orders.',
};

// The area an admin API path belongs to. Paths not listed are for super
// admins only, so a new admin route is closed until it is added here.
const API_AREAS = [
  ['/api/admin/overview', '*'],
  ['/api/admin/stats', '*'],
  ['/api/admin/me', '*'],
  ['/api/admin/listings', 'catalog'],
  ['/api/listings/', 'catalog'],
  ['/api/admin/metrics-report', 'catalog'],
  ['/api/admin/taxonomy', 'catalog'],
  ['/api/admin/sheet-import', 'catalog'],
  ['/api/admin/services', 'catalog'],
  ['/api/admin/orders', 'orders'],
  ['/api/admin/service-orders', 'orders'],
  ['/api/admin/links', 'orders'],
  ['/api/admin/partners', 'orders'],
  ['/api/admin/users', 'people'],
  ['/api/admin/agencies', 'people'],
  ['/api/admin/reviews', 'reviews'],
  ['/api/admin/badges', 'reviews'],
  ['/api/admin/coupons', 'money'],
  ['/api/admin/agency-tiers', 'money'],
  ['/api/admin/content', 'content'],
  ['/api/admin/inbox', 'support'],
  ['/api/admin/posts', 'marketing'],
  ['/api/admin/pages', 'marketing'],
  ['/api/admin/announcement', 'marketing'],
  ['/api/admin/email-templates', 'marketing'],
  ['/api/admin/referrals', 'marketing'],
  ['/api/admin/logs', 'system'],
  ['/api/admin/system', 'system'],
  ['/api/admin/staff', 'staff'],
  ['/api/admin/security', 'staff'],
];

export const areaForApi = (pathname) => {
  const p = String(pathname || '');
  const hit = API_AREAS.find(([prefix]) => p === prefix || p.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`));
  return hit ? hit[1] : 'staff';
};

// The admin screens, for the menu and the page guard.
const PAGE_AREAS = [
  ['/admin/metrics', 'catalog'],
  ['/admin/listings', 'catalog'],
  ['/admin/taxonomy', 'catalog'],
  ['/admin/sheet-import', 'catalog'],
  ['/admin/services', 'catalog'],
  ['/admin/orders', 'orders'],
  ['/admin/service-orders', 'orders'],
  ['/admin/links', 'orders'],
  ['/admin/users', 'people'],
  ['/admin/agencies', 'people'],
  ['/admin/reviews', 'reviews'],
  ['/admin/badges', 'reviews'],
  ['/admin/coupons', 'money'],
  ['/admin/content', 'content'],
  ['/admin/inbox', 'support'],
  ['/admin/blog', 'marketing'],
  ['/admin/pages', 'marketing'],
  ['/admin/announcement', 'marketing'],
  ['/admin/emails', 'marketing'],
  ['/admin/referrals', 'marketing'],
  ['/admin/logs', 'system'],
  ['/admin/system', 'system'],
  ['/admin/staff', 'staff'],
];
export const areaForPage = (pathname) => {
  const hit = PAGE_AREAS.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return hit ? hit[1] : '*';
};

export const areasOf = (staffRole) => ROLE_AREAS[staffRole] || [];
