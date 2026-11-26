import { withAuth, admin } from '@/server/auth';
import { getAdminServiceOrders } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAdminServiceOrders, admin);
