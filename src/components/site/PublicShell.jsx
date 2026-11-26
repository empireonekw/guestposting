import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import { getTaxonomy } from '@/server/taxonomy';
import { getServiceMenu } from '@/server/services';

// The public site frame: header with mega menus, the page, and the footer.
// Used by /sites, /services, /packages, /compare and /tools.
export default async function PublicShell({ children }) {
  const [taxonomy, services] = await Promise.all([getTaxonomy(), getServiceMenu()]);
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader taxonomy={taxonomy} services={services} />
      <main className="flex-1">{children}</main>
      <SiteFooter taxonomy={taxonomy} />
    </div>
  );
}
