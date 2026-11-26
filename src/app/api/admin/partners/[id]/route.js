import { withAuth, admin } from '@/server/auth';
import { updatePartner } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updatePartner, admin);
