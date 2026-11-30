import { withAuth, admin } from '@/server/auth';
import { getMe } from '@/server/controllers/staffController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getMe, admin);
