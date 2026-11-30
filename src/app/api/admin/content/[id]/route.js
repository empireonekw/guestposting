import { withAuth, admin } from '@/server/auth';
import { reviewContent } from '@/server/controllers/contentController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(reviewContent, admin);
