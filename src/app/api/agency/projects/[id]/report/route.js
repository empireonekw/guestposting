import { withAuth } from '@/server/auth';
import { getProjectReport } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getProjectReport);
