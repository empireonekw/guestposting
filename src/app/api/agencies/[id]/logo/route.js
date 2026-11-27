import { route } from '@/server/http';
import { getLogo } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

// Public: the logo is printed on reports clients open.
export const GET = route(getLogo);
