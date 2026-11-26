import { withAuth } from '@/server/auth';
import { serviceOrderAction } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(serviceOrderAction);
