import { withAuth, sellerAny } from '@/server/auth';
import { setVacation } from '@/server/controllers/sellerController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(setVacation, sellerAny);
