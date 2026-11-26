import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import { getTaxonomy } from '@/server/taxonomy';
import { getServiceMenu } from '@/server/services';

// Terms, privacy, refunds, seller terms and contact: the public header and
// footer around plain pages. Rebuilt at most once an hour, so the menus pick
// up niche and country changes without a database read on every visit.
export const revalidate = 3600;

export default async function LegalLayout({ children }) {
  const [taxonomy, services] = await Promise.all([getTaxonomy(), getServiceMenu()]);
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader taxonomy={taxonomy} services={services} />
      <main className="flex-1">{children}</main>
      <SiteFooter taxonomy={taxonomy} />
    </div>
  );
}
