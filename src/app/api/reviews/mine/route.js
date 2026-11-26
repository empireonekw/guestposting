import { withAuth, sellerAny } from '@/server/auth';
import { getMyReviews } from '@/server/controllers/reviewController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getMyReviews, sellerAny);
