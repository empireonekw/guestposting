import { withAuth, sellerAny } from '@/server/auth';
import { saveReply, deleteReply } from '@/server/controllers/reviewController';

export const dynamic = 'force-dynamic';

export const PUT = withAuth(saveReply, sellerAny);
export const DELETE = withAuth(deleteReply, sellerAny);
