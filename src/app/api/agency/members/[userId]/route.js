import { withAuth } from '@/server/auth';
import { updateMember, removeMember } from '@/server/controllers/agencyController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(updateMember);
export const DELETE = withAuth(removeMember);
