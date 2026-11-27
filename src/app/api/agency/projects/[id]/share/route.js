import { withAuth } from '@/server/auth';
import { shareProject } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(shareProject);
