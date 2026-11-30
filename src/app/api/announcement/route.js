import { route } from '@/server/http';
import { getAnnouncement } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

// Module 12: the announcement bar on public pages.
export const GET = route(getAnnouncement);
