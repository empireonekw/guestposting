import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import connectDB from '@/server/db';
import { publishedOne } from '@/server/controllers/postController';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

const SITE = (process.env.FRONTEND_URL || 'https://guestposting.live').replace(/\/$/, '');
const load = async (slug) => { await connectDB(); return publishedOne('post', slug); };

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await load(slug);
  if (!post) return { title: 'Post not found' };
  const description = post.seoDescription || post.excerpt || undefined;
  return {
    title: post.seoTitle || post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: 'article', title: post.seoTitle || post.title, description, url: `/blog/${post.slug}`, publishedTime: post.publishedAt, images: [BRAND.logo.share] },
  };
}

const day = (d) => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

// One blog post. The body was cleaned on the server when it was saved.
export default async function Page({ params }) {
  const { slug } = await params;
  const post = await load(slug);
  if (!post) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    description: post.seoDescription || post.excerpt || undefined,
    url: `${SITE}/blog/${post.slug}`,
    author: { '@type': 'Organization', name: BRAND.name },
    publisher: { '@type': 'Organization', name: BRAND.name, logo: { '@type': 'ImageObject', url: `${SITE}${BRAND.logo.favicon}` } },
  };
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        <Link href="/blog" className="hover:text-ink">Blog</Link>
      </nav>
      <h1 className="text-3xl font-medium leading-tight tracking-tight text-ink sm:text-[2.6rem]">{post.title}</h1>
      <p className="mt-3 text-[13px] text-ink-faint">{day(post.publishedAt)}{post.author?.name ? ` · ${BRAND.name} team` : ''} · {Math.max(1, Math.round((post.words || 0) / 220))} min read</p>
      {post.excerpt && <p className="mt-5 text-[17px] leading-relaxed text-ink-soft">{post.excerpt}</p>}
      <div className="article-body mt-8 text-[16px] leading-[1.75] text-ink" dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />
      {post.tags?.length > 0 && (
        <p className="mt-10 flex flex-wrap gap-2 border-t border-line pt-5">
          {post.tags.map((t) => <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-md bg-line-soft px-2 py-1 text-[12px] font-semibold text-ink-soft hover:text-ink">{t}</Link>)}
        </p>
      )}
      <aside className="mt-10 rounded-2xl bg-aurora p-6 text-mist">
        <p className="text-xl font-medium text-white">Ready to get links on real sites?</p>
        <p className="mt-1 text-[14px]">Browse checked publishers by niche, country and authority.</p>
        <Link href="/sites" className="mt-4 inline-flex rounded-xl bg-white px-4 py-2 text-[14px] font-semibold text-ink">Find websites</Link>
      </aside>
    </article>
  );
}
