import { withAuth, admin } from '@/server/auth';
import { actOnReferral } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(actOnReferral, admin);
