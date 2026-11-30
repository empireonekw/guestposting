import { withAuth } from '@/server/auth';
import { enableTwoFactor } from '@/server/controllers/twoFactorController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(enableTwoFactor);
