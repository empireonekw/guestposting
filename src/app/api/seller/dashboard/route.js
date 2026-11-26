import { withAuth, sellerAny } from '@/server/auth';
import { getSellerDashboard } from '@/server/controllers/sellerController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getSellerDashboard, sellerAny);
