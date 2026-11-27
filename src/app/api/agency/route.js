import { withAuth } from '@/server/auth';
import { getMyAgency, applyAgency, updateAgency } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getMyAgency);
export const POST = withAuth(applyAgency);
export const PUT = withAuth(updateAgency);
