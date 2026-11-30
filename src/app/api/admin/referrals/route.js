import { withAuth, admin } from '@/server/auth';
import { adminReferrals, updateReferralSettings } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(adminReferrals, admin);
export const PUT = withAuth(updateReferralSettings, admin);
