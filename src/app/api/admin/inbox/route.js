import { withAuth, admin } from '@/server/auth';
import { listInbox } from '@/server/controllers/contactController';

export const dynamic = 'force-dynamic';

// Module 12: contact form messages (support tickets).
export const GET = withAuth(listInbox, admin);
