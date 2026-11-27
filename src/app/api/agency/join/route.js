import { withAuth } from '@/server/auth';
import { getInvite, acceptInvite } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getInvite);
export const POST = withAuth(acceptInvite);
