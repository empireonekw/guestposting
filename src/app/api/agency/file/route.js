import { withAuth } from '@/server/auth';
import { fileOrders } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(fileOrders);
