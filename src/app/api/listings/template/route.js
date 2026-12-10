import { route } from '@/server/http';
import { buildTemplateWorkbook } from '@/server/listingTemplate';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

const fileSlug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// GET /api/listings/template: the bulk listing template as an Excel file
// (website, price, 2 sample posts). Public (it holds no data).
export const GET = route(async () => {
  const book = await buildTemplateWorkbook();
  const buffer = await book.xlsx.writeBuffer();
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${fileSlug(BRAND.name)}-bulk-listing-template.xlsx"`,
      'Cache-Control': 'public, max-age=300',
    },
  });
});
