import { withAuth, admin } from '@/server/auth';
import { getAdminReviews } from '@/server/controllers/reviewController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAdminReviews, admin);
