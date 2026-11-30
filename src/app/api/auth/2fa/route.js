import { withAuth } from '@/server/auth';
import { getTwoFactor } from '@/server/controllers/twoFactorController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getTwoFactor);
