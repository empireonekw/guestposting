import { withAuth, admin } from '@/server/auth';
import { moderateReview } from '@/server/controllers/reviewController';

export const dynamic = 'force-dynamic';

export const PATCH = withAuth(moderateReview, admin);
