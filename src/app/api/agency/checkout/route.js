import { withAuth } from '@/server/auth';
import { getCheckoutInfo } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getCheckoutInfo);
