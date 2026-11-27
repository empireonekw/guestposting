import { withAuth } from '@/server/auth';
import { uploadLogo, removeLogo } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const POST = withAuth(uploadLogo);
export const DELETE = withAuth(removeLogo);
