import { withAuth, admin } from '@/server/auth';
import { adminListPosts, adminCreatePost } from '@/server/controllers/postController';

export const dynamic = 'force-dynamic';

// Module 12: blog posts and pages (?kind=post|page).
export const GET = withAuth(adminListPosts, admin);
export const POST = withAuth(adminCreatePost, admin);
