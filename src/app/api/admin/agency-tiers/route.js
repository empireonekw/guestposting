import { withAuth, admin } from '@/server/auth';
import { getTiers, createTier } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getTiers, admin);
export const POST = withAuth(createTier, admin);
