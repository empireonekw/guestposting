import { withAuth, admin } from '@/server/auth';
import { updateService, deleteService } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updateService, admin);
export const DELETE = withAuth(deleteService, admin);
