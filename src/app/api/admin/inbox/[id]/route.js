import { withAuth, admin } from '@/server/auth';
import { getMessage, actOnMessage } from '@/server/controllers/contactController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getMessage, admin);
export const POST = withAuth(actOnMessage, admin);
