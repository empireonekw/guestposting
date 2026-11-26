import { Crumbs, PageHead, Steps, ServiceCard, NothingYet, STEPS } from '@/components/service/ServiceParts';
import { loadServices } from '@/components/service/load';
import { getTaxonomy } from '@/server/taxonomy';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Press release packages',
  description: `Press release writing and distribution from ${BRAND.name}, with a report of every publication.`,
  alternates: { canonical: '/services/press-releases' },
};

export default async function Page() {
  const [services, taxonomy] = await Promise.all([loadServices('press_release'), getTaxonomy()]);
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <div>
        <Crumbs items={[{ label: 'Services', href: '/services' }, { label: 'Press releases' }]} />
        <PageHead title="Press release packages" text="Send us your news, or let our team write it. We distribute it to news sites and give you a link to every publication." />
      </div>
      {services.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{services.map((s) => <ServiceCard key={s._id} service={s} taxonomy={taxonomy} />)}</div>
      ) : <NothingYet what="press release packages" />}
      <section aria-labelledby="how-h">
        <h2 id="how-h" className="mb-4 text-xl font-semibold text-ink">How it works</h2>
        <Steps steps={STEPS.press_release} />
      </section>
    </div>
  );
}
