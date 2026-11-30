import { withAuth } from '@/server/auth';
import { newCodes } from '@/server/controllers/twoFactorController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(newCodes);
