import Link from 'next/link';
import { ArrowRight, BadgeCheck } from 'lucide-react';
import { Crumbs, PageHead, Steps, ServiceCard } from '@/components/service/ServiceParts';
import { loadServices } from '@/components/service/load';
import BuyButton from '@/components/site/BuyButton';
import { buttonClass } from '@/components/ui/Button';
import connectDB from '@/server/db';
import { searchListings } from '@/server/listingSearch';
import { getTaxonomy } from '@/server/taxonomy';
import { compact, money } from '@/lib/format';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Niche edits: link insertions in existing articles',
  description: `Get your link added to articles that are already live on real websites. No article needed. Order niche edits on ${BRAND.name}.`,
  alternates: { canonical: '/services/niche-edits' },
};

const STEPS = [
  ['Choose a site', 'Every site here sells link insertions, with its price, DR and traffic.'],
  ['Send your link', 'Your page, the anchor text and, if you like, the article it should go in.'],
  ['The publisher adds it', 'Your link goes into a relevant article that is already live.'],
  ['We check it', 'When it goes live and then every month.'],
];

const load = async () => {
  try {
    await connectDB();
    return await searchListings({ linkInsertion: 'yes', sort: 'dr_desc' }, { page: 1, limit: 12 });
  } catch (error) {
    console.error('Niche edits page:', error.message);
    return { listings: [], total: 0 };
  }
};

export default async function Page() {
  const [{ listings, total }, taxonomy, packages] = await Promise.all([load(), getTaxonomy(), loadServices('link_package')]);
  const edits = packages.filter((p) => p.criteria?.product === 'link_insertion');
  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
      <div>
        <Crumbs items={[{ label: 'Services', href: '/services' }, { label: 'Niche edits' }]} />
        <PageHead
          title="Niche edits (link insertions)"
          text="A niche edit adds your link to an article that is already published. There is no article to write and the page is already known to search engines."
          action={<Link href="/sites/link-insertion" className={buttonClass({})}>All {total || ''} sites <ArrowRight size={16} /></Link>}
        />
      </div>

      <section aria-labelledby="how-h">
        <h2 id="how-h" className="mb-4 text-xl font-semibold text-ink">How it works</h2>
        <Steps steps={STEPS} />
      </section>

      <section aria-labelledby="sites-h">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="sites-h" className="text-xl font-semibold text-ink">Sites that sell link insertions</h2>
          {total > listings.length && <Link href="/sites/link-insertion" className="text-sm font-semibold text-brand-700 hover:underline">See all {total}</Link>}
        </div>
        {listings.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-ink-soft">No sites sell link insertions right now.</p>
        ) : (
          <>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((l) => (
                <li key={l._id} className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/sites/${l.domain}`} className="flex min-w-0 items-center gap-1.5 font-semibold text-ink hover:text-brand-700">
                      <span className="truncate">{l.domain}</span>
                      {l.isVerified && <BadgeCheck size={15} className="shrink-0 text-brand-600" aria-label="Verified" />}
                    </Link>
                    <span className="shrink-0 font-bold tabular-nums text-ink">{money(l.linkInsertionPrice)}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-ink-soft">DR {l.dr || '–'} · DA {l.da || '–'} · {compact(l.traffic)} traffic</p>
                  <BuyButton listing={l} product="link_insertion" variant="secondary" size="sm" className="mt-3 w-full" label="Order" />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-ink-faint">DR: Domain Rating by <a href="https://ahrefs.com/" target="_blank" rel="noopener noreferrer" className="underline">Ahrefs</a></p>
          </>
        )}
      </section>

      {edits.length > 0 && (
        <section aria-labelledby="pk-h">
          <h2 id="pk-h" className="mb-4 text-xl font-semibold text-ink">Or let us pick the sites</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{edits.map((s) => <ServiceCard key={s._id} service={s} taxonomy={taxonomy} />)}</div>
        </section>
      )}
    </div>
  );
}
