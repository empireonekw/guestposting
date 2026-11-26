import { withAuth, admin } from '@/server/auth';
import { getAdminBadges } from '@/server/controllers/sellerController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAdminBadges, admin);
