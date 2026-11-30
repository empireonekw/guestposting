import { withAuth, admin } from '@/server/auth';
import { getContentQueue } from '@/server/controllers/contentController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getContentQueue, admin);
