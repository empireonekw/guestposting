import { withAuth } from '@/server/auth';
import { myReferrals } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

// Module 12: my referral link and the friends I referred.
export const GET = withAuth(myReferrals);
