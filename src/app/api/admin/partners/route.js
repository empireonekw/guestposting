import { withAuth, admin } from '@/server/auth';
import { createPartner } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(createPartner, admin);
