import { withAuth, admin } from '@/server/auth';
import { getAssignees } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAssignees, admin);
