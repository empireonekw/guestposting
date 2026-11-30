import { withAuth, admin } from '@/server/auth';
import { listTemplates, updateTemplate } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(listTemplates, admin);
export const PUT = withAuth(updateTemplate, admin);
