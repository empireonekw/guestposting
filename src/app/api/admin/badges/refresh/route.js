import { withAuth, admin } from '@/server/auth';
import { refreshBadges } from '@/server/controllers/sellerController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(refreshBadges, admin);
