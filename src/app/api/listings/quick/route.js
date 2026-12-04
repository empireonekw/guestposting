import { withAuth, seller } from '@/server/auth';
import { quickCreate } from '@/server/controllers/listingController';

export const dynamic = 'force-dynamic';

// Add websites by domain: create them after the preview.
export const POST = withAuth(quickCreate, seller);
