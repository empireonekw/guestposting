import { withAuth, admin } from '@/server/auth';
import { updateTier, deleteTier } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updateTier, admin);
export const DELETE = withAuth(deleteTier, admin);
