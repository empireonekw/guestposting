import { withAuth } from '@/server/auth';
import { becomeSeller } from '@/server/controllers/authController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(becomeSeller);
