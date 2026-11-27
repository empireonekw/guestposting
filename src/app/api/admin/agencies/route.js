import { withAuth, admin } from '@/server/auth';
import { getAdminAgencies } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAdminAgencies, admin);
