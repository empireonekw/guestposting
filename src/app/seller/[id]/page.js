import { cache } from 'react';
import { notFound } from 'next/navigation';
import PublicShell from '@/components/site/PublicShell';
import SellerProfile from '@/components/seller/SellerProfile';
import connectDB from '@/server/db';
import { loadSellerProfile } from '@/server/sellerProfile';

export const dynamic = 'force-dynamic';

// The page and its title need the same data; load it once per request.
const load = cache(async (id, page) => {
  await connectDB();
  return loadSellerProfile(id, { page });
});
const pageOf = (searchParams) => Math.min(1000, Math.max(1, parseInt(searchParams?.page, 10) || 1));

export async function generateMetadata({ params, searchParams }) {
  const { id } = await params;
  const data = await load(id, pageOf(await searchParams)).catch(() => null);
  if (!data) return {};
  const { seller, stats, totalListings } = data;
  return {
    title: `${seller.name}: guest post publisher`,
    description: `${seller.name} sells guest posts on ${totalListings} site${totalListings === 1 ? '' : 's'}${stats.reviews ? `, rated ${stats.rating.toFixed(1)} from ${stats.reviews} reviews` : ''}.`,
    alternates: { canonical: `/seller/${id}` },
  };
}

export default async function Page({ params, searchParams }) {
  const { id } = await params;
  const data = await load(id, pageOf(await searchParams));
  if (!data) notFound();
  return (
    <PublicShell>
      <SellerProfile data={data} pathId={id} />
    </PublicShell>
  );
}
