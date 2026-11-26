import { withAuth, admin } from '@/server/auth';
import { updateBadge } from '@/server/controllers/sellerController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updateBadge, admin);
