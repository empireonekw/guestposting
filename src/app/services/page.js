import Link from 'next/link';
import { ArrowRight, FileText, Link2, Boxes, Megaphone, MapPin } from 'lucide-react';
import { Crumbs, PageHead } from '@/components/service/ServiceParts';
import { loadServices } from '@/components/service/load';
import { money } from '@/lib/format';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Link building, press release and local SEO services',
  description: `Guest posts, niche edits, link packages, press releases and local citations from ${BRAND.name}.`,
  alternates: { canonical: '/services' },
};

export default async function Page() {
  const services = await loadServices();
  const from = (kind) => {
    const prices = services.filter((s) => s.kind === kind).map((s) => s.priceFrom);
    return prices.length ? Math.min(...prices) : null;
  };
  const cards = [
    { icon: FileText, title: 'Guest posts', text: 'Choose a website and get a new article with your link published on it.', href: '/sites' },
    { icon: Link2, title: 'Niche edits (link insertions)', text: 'Your link added to an article that is already live on a site you choose.', href: '/services/niche-edits' },
    { icon: Boxes, title: 'Link packages', text: 'Tell us the size and we pick the sites: by authority or by niche.', href: '/packages', kind: 'link_package' },
    { icon: Megaphone, title: 'Press releases', text: 'Your news written and sent to news sites, with a report.', href: '/services/press-releases', kind: 'press_release' },
    { icon: MapPin, title: 'Local citations', text: 'Your business listed in directories for the country you choose.', href: '/services/local-citations', kind: 'citations' },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <Crumbs items={[{ label: 'Services' }]} />
      <PageHead title="Services" text="Pick your own websites from the publisher list, or let our team do the work with a package." />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ icon: Icon, title, text, href, kind }) => {
          const price = kind ? from(kind) : null;
          return (
            <Link key={title} href={href} className="group flex flex-col rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-brand-200">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon size={18} /></span>
              <span className="mt-4 text-lg font-semibold text-ink group-hover:text-brand-700">{title}</span>
              <span className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</span>
              <span className="mt-auto flex items-center justify-between pt-5 text-sm">
                <span className="text-ink-soft">{kind ? (price === null ? 'Ask us for a quote' : <>From <span className="font-semibold tabular-nums text-ink">{money(price)}</span></>) : 'You choose the site'}</span>
                <ArrowRight size={16} className="text-brand-700" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
