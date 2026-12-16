import { withAuth, admin } from '@/server/auth';
import { getSheetImport, postSheetImport } from '@/server/controllers/sheetImportController';

export const dynamic = 'force-dynamic';
// Reading a 1,000-row sheet and saving it can take a little while.
export const maxDuration = 120;

export const GET = withAuth(getSheetImport, admin);
export const POST = withAuth(postSheetImport, admin);
