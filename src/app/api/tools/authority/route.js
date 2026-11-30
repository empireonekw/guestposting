import { route } from '@/server/http';
import { checkAuthority } from '@/server/controllers/toolsController';

export const dynamic = 'force-dynamic';

// Public: the free website authority checker (rate limited per visitor).
export const POST = route(checkAuthority);
