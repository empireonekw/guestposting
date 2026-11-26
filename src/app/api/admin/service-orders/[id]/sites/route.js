import { withAuth, admin } from '@/server/auth';
import { getPackageSites } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getPackageSites, admin);
