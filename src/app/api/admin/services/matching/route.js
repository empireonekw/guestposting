import { withAuth, admin } from '@/server/auth';
import { previewMatching } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(previewMatching, admin);
