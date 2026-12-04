import { withAuth, seller } from '@/server/auth';
import { gscConnect, gscDisconnect } from '@/server/controllers/listingController';

export const dynamic = 'force-dynamic';

// Connect or disconnect Google Search Console for one of my websites.
export const POST = withAuth(gscConnect, seller);
export const DELETE = withAuth(gscDisconnect, seller);
