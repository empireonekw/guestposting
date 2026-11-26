import { notFound } from 'next/navigation';
import { Crumbs, PageHead, Steps, ServiceCard, STEPS } from '@/components/service/ServiceParts';
import { loadServices } from '@/components/service/load';
import Flag from '@/components/ui/Flag';
import { getTaxonomy } from '@/server/taxonomy';

export const dynamic = 'force-dynamic';

const find = async (slug) => {
  const [services, taxonomy] = await Promise.all([loadServices('citations'), getTaxonomy()]);
  const country = taxonomy.countries.find((c) => c.slug === slug);
  return { taxonomy, country, services: country ? services.filter((s) => s.countries.includes(country.code)) : [] };
};

export async function generateMetadata({ params }) {
  const { country: slug } = await params;
  const { country, services } = await find(slug);
  if (!services.length) return {};
  return {
    title: `Local citations in ${country.name}`,
    description: `Get your business listed in directories in ${country.name}. Citation packages with a report of every listing.`,
    alternates: { canonical: `/services/local-citations/${slug}` },
  };
}

export default async function Page({ params }) {
  const { country: slug } = await params;
  const { country, services, taxonomy } = await find(slug);
  if (!services.length) notFound();
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <div>
        <Crumbs items={[{ label: 'Services', href: '/services' }, { label: 'Local citations', href: '/services/local-citations' }, { label: country.name }]} />
        <PageHead
          title={<span className="inline-flex items-center gap-3"><Flag code={country.code} name={country.name} /> Local citations in {country.name}</span>}
          text={`Your business added to directories in ${country.name}, with the same name, address and phone number in every listing.`}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => <ServiceCard key={s._id} service={s} taxonomy={taxonomy} href={`/packages/${s.slug}?country=${country.code}`} />)}
      </div>
      <section aria-labelledby="how-h">
        <h2 id="how-h" className="mb-4 text-xl font-semibold text-ink">How it works</h2>
        <Steps steps={STEPS.citations} />
      </section>
    </div>
  );
}
