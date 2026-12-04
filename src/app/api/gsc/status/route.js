import { route } from '@/server/http';
import { gscStatus } from '@/server/controllers/listingController';

export const dynamic = 'force-dynamic';

export const GET = route(gscStatus);
