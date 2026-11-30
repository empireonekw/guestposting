import { withAuth, admin } from '@/server/auth';
import { adminGetPost, adminUpdatePost, adminDeletePost } from '@/server/controllers/postController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(adminGetPost, admin);
export const PUT = withAuth(adminUpdatePost, admin);
export const DELETE = withAuth(adminDeletePost, admin);
