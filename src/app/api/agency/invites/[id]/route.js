import { withAuth } from '@/server/auth';
import { cancelInvite } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const DELETE = withAuth(cancelInvite);
