import { withAuth } from '@/server/auth';
import { createInvite } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(createInvite);
