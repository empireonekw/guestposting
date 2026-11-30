import { withAuth } from '@/server/auth';
import { disableTwoFactor } from '@/server/controllers/twoFactorController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(disableTwoFactor);
