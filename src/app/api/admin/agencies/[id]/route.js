import { withAuth, admin } from '@/server/auth';
import { getAdminAgency, reviewAgency } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAdminAgency, admin);
export const PUT = withAuth(reviewAgency, admin);
