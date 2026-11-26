import { withAuth } from '@/server/auth';
import { getServiceOrder } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getServiceOrder);
