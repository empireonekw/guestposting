import { cache } from 'react';
import { notFound } from 'next/navigation';
import { Check, ShieldCheck, Globe } from 'lucide-react';
import { Crumbs, Steps, STEPS, criteriaText } from '@/components/service/ServiceParts';
import OrderBox from '@/components/service/OrderBox';
import Badge from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/Button';
import connectDB from '@/server/db';
import { getService, countMatching } from '@/server/services';
import { getTaxonomy } from '@/server/taxonomy';
import { money } from '@/lib/format';
import { KIND_INFO } from '@/data/services';
import JsonLd from '@/components/seo/JsonLd';
import { breadcrumbLd, abs } from '@/lib/seo';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

const load = cache(async (slug) => {
  await connectDB();
  return getService(slug);
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const service = await load(slug).catch(() => null);
  if (!service) return {};
  return {
    title: service.name,
    description: `${service.summary} From ${money(service.priceFrom)}.`,
    alternates: { canonical: `/packages/${service.slug}` },
  };
}

export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const { country } = await searchParams;
  const service = await load(slug);
  if (!service) notFound();
  const taxonomy = await getTaxonomy();
  const info = KIND_INFO[service.kind];
  const isPackage = service.kind === 'link_package';
  const matching = isPackage ? await countMatching(service.criteria).catch(() => 0) : 0;
  const countries = taxonomy.countries.filter((c) => service.countries.includes(c.code)).map(({ code, name }) => ({ code, name }));
  const url = abs(`/packages/${service.slug}`);
  const prices = service.options.map((o) => o.price);
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: service.name,
      description: service.summary,
      sku: service.slug,
      category: info.label,
      brand: { '@type': 'Brand', name: BRAND.name },
      url,
      offers: prices.length > 1
        ? { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: String(Math.min(...prices)), highPrice: String(Math.max(...prices)), offerCount: prices.length, url, availability: 'https://schema.org/InStock' }
        : { '@type': 'Offer', priceCurrency: 'USD', price: String(service.priceFrom), url, availability: 'https://schema.org/InStock' },
    },
    breadcrumbLd([{ name: 'Home', path: '/' }, ...(isPackage ? [] : [{ name: 'Services', path: '/services' }]), { name: info.plural, path: info.path }, { name: service.name, path: `/packages/${service.slug}` }]),
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <JsonLd data={ld} />
      <Crumbs items={[...(isPackage ? [] : [{ label: 'Services', href: '/services' }]), { label: info.plural, href: info.path }, { label: service.name }]} />
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-8">
          <div>
            <Badge tone="brand">{info.label}</Badge>
            <h1 className="mt-2 text-2xl font-medium tracking-tight text-ink sm:text-3xl">{service.name}</h1>
            <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-soft">{service.summary}</p>
            {isPackage && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {criteriaText(service.criteria, taxonomy).map((t) => <span key={t} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[13px] font-medium text-brand-800">{t}</span>)}
              </div>
            )}
            {isPackage && matching > 0 && (
              <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-soft"><Globe size={14} className="text-brand-600" /> {matching.toLocaleString('en-US')} site{matching === 1 ? '' : 's'} in our list match{matching === 1 ? 'es' : ''} this today</p>
            )}
            {isPackage && service.criteria?.minDR > 0 && <p className="mt-1 text-[11px] text-ink-faint">DR: Domain Rating by <a href="https://ahrefs.com/" target="_blank" rel="noopener noreferrer" className="underline">Ahrefs</a></p>}
            <a href="#sizes" className={buttonClass({ className: 'mt-5 w-full lg:hidden' })}>Sizes and prices, from {money(service.priceFrom)}</a>
          </div>

          {service.features.length > 0 && (
            <section aria-labelledby="inc-h">
              <h2 id="inc-h" className="mb-3 text-lg font-medium text-ink">What&rsquo;s included</h2>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {service.features.map((f) => <li key={f} className="flex items-start gap-2 text-[14px] text-ink-soft"><Check size={16} className="mt-0.5 shrink-0 text-brand-600" /> {f}</li>)}
              </ul>
            </section>
          )}

          {service.description && (
            <section aria-labelledby="about-h">
              <h2 id="about-h" className="mb-2 text-lg font-medium text-ink">About this {isPackage ? 'package' : 'service'}</h2>
              <p className="max-w-3xl whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{service.description}</p>
            </section>
          )}

          <section aria-labelledby="how-h">
            <h2 id="how-h" className="mb-4 text-lg font-medium text-ink">How it works</h2>
            <div className="[&>ol]:lg:grid-cols-2"><Steps steps={STEPS[service.kind]} /></div>
          </section>

          <p className="flex items-start gap-2 text-[13px] text-ink-faint"><ShieldCheck size={15} className="mt-0.5 shrink-0" /> Our team delivers this, not a single publisher. We don&rsquo;t promise rankings, traffic or sales.</p>
        </div>

        <aside id="sizes" className="scroll-mt-20 lg:sticky lg:top-24 lg:self-start">
          <OrderBox service={service} countries={countries} initialCountry={typeof country === 'string' ? country : ''} />
        </aside>
      </div>
    </div>
  );
}
