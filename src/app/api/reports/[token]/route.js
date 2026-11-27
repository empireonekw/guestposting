import { route } from '@/server/http';
import { getSharedReport } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

// Public: a client opens their agency’s shared report (no sign-in).
export const GET = route(getSharedReport);
