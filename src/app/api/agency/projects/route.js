import { withAuth } from '@/server/auth';
import { getProjects, createProject } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getProjects);
export const POST = withAuth(createProject);
