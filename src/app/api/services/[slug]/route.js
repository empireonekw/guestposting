import { route } from '@/server/http';
import { getServiceBySlug } from '@/server/controllers/serviceController';

export const dynamic = 'force-dynamic';

export const GET = route(getServiceBySlug);
