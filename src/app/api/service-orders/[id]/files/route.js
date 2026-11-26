import { withAuth } from '@/server/auth';
import { uploadServiceFile } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(uploadServiceFile);
