import { withAuth } from '@/server/auth';
import { getMyServiceOrders, createServiceOrder } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getMyServiceOrders);
export const POST = withAuth(createServiceOrder);
