import { withAuth } from '@/server/auth';
import { getUnfiled } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getUnfiled);
