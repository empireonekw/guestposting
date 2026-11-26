import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Crumbs, PageHead, Steps, ServiceCard, NothingYet, STEPS } from '@/components/service/ServiceParts';
import { loadServices } from '@/components/service/load';
import { buttonClass } from '@/components/ui/Button';
import { getTaxonomy } from '@/server/taxonomy';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Link building packages: DR 50+, 60+, 70+ and niche bundles',
  description: `Link packages from ${BRAND.name}: choose a size, our team picks websites that match, and every link is checked.`,
  alternates: { canonical: '/packages' },
};

export default async function Page() {
  const [services, taxonomy] = await Promise.all([loadServices('link_package'), getTaxonomy()]);
  const isNiche = (s) => s.criteria?.niches?.length > 0;
  const isEdit = (s) => s.criteria?.product === 'link_insertion';
  const groups = [
    ['By authority', 'Guest posts on sites above a Domain Rating.', services.filter((s) => !isNiche(s) && !isEdit(s))],
    ['Niche bundles', 'Guest posts only on sites about your topic.', services.filter((s) => isNiche(s) && !isEdit(s))],
    ['Niche edits', 'Links added to articles that are already live.', services.filter(isEdit)],
  ].filter(([, , list]) => list.length);
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <div>
        <Crumbs items={[{ label: 'Packages' }]} />
        <PageHead
          title="Link building packages"
          text="Choose a size and tell us where the links should point. Our team picks the sites, and you see every live link on your order page."
          action={<Link href="/sites" className={buttonClass({ variant: 'secondary' })}>Pick sites yourself <ArrowRight size={16} /></Link>}
        />
      </div>
      {groups.length === 0 && <NothingYet what="link packages" />}
      {groups.map(([title, text, list]) => (
        <section key={title} aria-label={title}>
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          <p className="mb-4 mt-0.5 text-sm text-ink-soft">{text}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <ServiceCard key={s._id} service={s} taxonomy={taxonomy} />)}</div>
        </section>
      ))}
      <section aria-labelledby="how-h">
        <h2 id="how-h" className="mb-4 text-xl font-semibold text-ink">How it works</h2>
        <Steps steps={STEPS.link_package} />
      </section>
    </div>
  );
}
