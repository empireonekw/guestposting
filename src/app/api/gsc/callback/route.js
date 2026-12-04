import { route } from '@/server/http';
import { gscCallback } from '@/server/controllers/listingController';

export const dynamic = 'force-dynamic';

// Google sends the seller back here after they allow read-only access.
export const GET = route(gscCallback);
