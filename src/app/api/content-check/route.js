import { withAuth } from '@/server/auth';
import { previewContentCheck } from '@/server/controllers/orderController';

export const dynamic = 'force-dynamic';

// Module 10: check an article before ordering (signed-in users).
export const POST = withAuth(previewContentCheck);
