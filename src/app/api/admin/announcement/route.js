import { withAuth, admin } from '@/server/auth';
import { adminGetAnnouncement, updateAnnouncement } from '@/server/controllers/marketingController';

export const dynamic = 'force-dynamic';

export const GET = withAuth(adminGetAnnouncement, admin);
export const PUT = withAuth(updateAnnouncement, admin);
