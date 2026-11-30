import { withAuth } from '@/server/auth';
import { startSetup } from '@/server/controllers/twoFactorController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(startSetup);
