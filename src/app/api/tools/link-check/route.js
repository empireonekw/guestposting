import { route } from '@/server/http';
import { checkBacklink } from '@/server/controllers/toolsController';

export const dynamic = 'force-dynamic';

// Public: the free dofollow link checker (rate limited per visitor).
export const POST = route(checkBacklink);
