import { withAuth } from '@/server/auth';
import { reportReview } from '@/server/controllers/reviewController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(reportReview);
