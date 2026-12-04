import { withAuth, seller } from '@/server/auth';
import { quickPreview } from '@/server/controllers/listingController';

export const dynamic = 'force-dynamic';
// Each website is checked live (home page, ads.txt, registry): allow time.
export const maxDuration = 120;

// Add websites by domain: fetch their free data for the seller to confirm.
export const POST = withAuth(quickPreview, seller);
