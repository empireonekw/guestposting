import HomePage from '@/components/home/HomePage';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import connectDB from '@/server/db';
import Listing from '@/server/models/Listing';
import { MANUAL_KIND_KEYS } from '@/data/linkKinds';
import { getTaxonomy } from '@/server/taxonomy';
import { getServiceMenu } from '@/server/services';
import { countByNicheAndCountry, searchListings } from '@/server/listingSearch';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: { absolute: 'Buy Guest Posts on Real Sites | Guest Posting Marketplace' },
  description: 'Buy guest posts and link insertions on real, checked publisher sites. Compare DR, DA, traffic, spam score and sample posts by niche and country, then order in minutes.',
  alternates: { canonical: '/' },
};

// Live numbers for the hero and the browse sections. The page still renders
// (with zeros) if the database can't be reached.
// Kept for a minute: the same for every visitor, and counting every
// listing on each visit made the page slow.
const homeCache = globalThis.__lrHome || (globalThis.__lrHome = { at: 0, data: null });
const loadCounts = async () => {
  if (homeCache.data && Date.now() - homeCache.at < 60_000) return homeCache.data;
  const data = await loadCountsNow();
  if (data.sites) { homeCache.data = data; homeCache.at = Date.now(); }
  return data;
};

const loadCountsNow = async () => {
  try {
    await connectDB();
    const [counts, sites, top] = await Promise.all([
      countByNicheAndCountry(),
      Listing.countDocuments({ status: 'approved', isDeleted: { $ne: true }, linkKind: { $nin: MANUAL_KIND_KEYS } }),
      // Real publishers for the sliding row: highest DR, publishers who are
      // away left out.
      searchListings({ sort: 'dr_desc' }, { page: 1, limit: 16 }),
    ]);
    return { counts, sites, fresh: top.listings.filter((l) => !l.seller?.vacation).slice(0, 12) };
  } catch (error) {
    console.error('Home page counts:', error.message);
    return { counts: { niches: {}, countries: {} }, sites: 0, fresh: [] };
  }
};

export default async function Page() {
  const [taxonomy, { counts, sites, fresh }, services] = await Promise.all([getTaxonomy(), loadCounts(), getServiceMenu()]);
  const stats = { sites, countries: taxonomy.countries.length, niches: taxonomy.niches.length };
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader taxonomy={taxonomy} services={services} />
      <main className="flex-1">
        <HomePage taxonomy={taxonomy} counts={counts} stats={stats} services={services} fresh={fresh} />
      </main>
      <SiteFooter taxonomy={taxonomy} />
    </div>
  );
}
