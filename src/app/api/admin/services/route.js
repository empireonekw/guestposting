import { withAuth, admin } from '@/server/auth';
import { getAdminServices, createService } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getAdminServices, admin);
export const POST = withAuth(createService, admin);
