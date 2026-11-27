import { withAuth } from '@/server/auth';
import { getProject, updateProject, deleteProject } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(getProject);
export const PUT = withAuth(updateProject);
export const DELETE = withAuth(deleteProject);
