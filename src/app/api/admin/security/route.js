import { withAuth, admin } from '@/server/auth';
import { updateSecurity } from '@/server/controllers/staffController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updateSecurity, admin);
