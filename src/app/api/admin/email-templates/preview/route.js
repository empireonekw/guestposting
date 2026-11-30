import { withAuth, admin } from '@/server/auth';
import { previewTemplate } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(previewTemplate, admin);
