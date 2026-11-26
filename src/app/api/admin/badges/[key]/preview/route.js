import { withAuth, admin } from '@/server/auth';
import { previewBadge } from '@/server/controllers/sellerController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(previewBadge, admin);
