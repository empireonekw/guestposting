import { route } from '@/server/http';
import { loginSecondStep } from '@/server/controllers/twoFactorController';

export const dynamic = 'force-dynamic';

// Public: the second step of signing in (the password step gave a ticket).
export const POST = route(loginSecondStep);
