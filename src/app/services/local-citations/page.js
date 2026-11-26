import { Crumbs, PageHead, Steps, ServiceCard, NothingYet, CountryLinks, STEPS } from '@/components/service/ServiceParts';
import { loadServices } from '@/components/service/load';
import { getTaxonomy } from '@/server/taxonomy';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Local citation building by country',
  description: `Get your business listed in directories for your country. Local citation packages from ${BRAND.name}, with a report of every listing.`,
  alternates: { canonical: '/services/local-citations' },
};

export default async function Page() {
  const [services, taxonomy] = await Promise.all([loadServices('citations'), getTaxonomy()]);
  const codes = [...new Set(services.flatMap((s) => s.countries))];
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <div>
        <Crumbs items={[{ label: 'Services', href: '/services' }, { label: 'Local citations' }]} />
        <PageHead title="Local citation building" text="Your business added to directories for one country, with the same name, address and phone number in every listing." />
      </div>
      {services.length ? (
        <>
          <section aria-labelledby="c-h">
            <h2 id="c-h" className="mb-4 text-xl font-semibold text-ink">Choose your country</h2>
            <CountryLinks codes={codes} taxonomy={taxonomy} base="/services/local-citations" />
          </section>
          <section aria-labelledby="p-h">
            <h2 id="p-h" className="mb-4 text-xl font-semibold text-ink">All citation packages</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{services.map((s) => <ServiceCard key={s._id} service={s} taxonomy={taxonomy} />)}</div>
          </section>
        </>
      ) : <NothingYet what="citation packages" />}
      <section aria-labelledby="how-h">
        <h2 id="how-h" className="mb-4 text-xl font-semibold text-ink">How it works</h2>
        <Steps steps={STEPS.citations} />
      </section>
    </div>
  );
}
