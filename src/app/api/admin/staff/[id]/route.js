import { withAuth, admin } from '@/server/auth';
import { updateStaff, removeStaff } from '@/server/controllers/staffController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updateStaff, admin);
export const DELETE = withAuth(removeStaff, admin);
