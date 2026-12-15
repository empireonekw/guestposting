import { withAuth, admin } from '@/server/auth';
import { approveAllPending } from '@/server/controllers/listingController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(approveAllPending, admin);
