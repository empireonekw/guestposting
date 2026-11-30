import { withAuth, admin } from '@/server/auth';
import { getStaff, addStaff } from '@/server/controllers/staffController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getStaff, admin);
export const POST = withAuth(addStaff, admin);
