import { notFound } from 'next/navigation';
import connectDB from '@/server/db';
import { publishedOne } from '@/server/controllers/postController';

export const dynamic = 'force-dynamic';

const load = async (slug) => { await connectDB(); return publishedOne('page', slug); };

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) return { title: 'Page not found' };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || page.excerpt || undefined,
    alternates: { canonical: `/pages/${page.slug}` },
  };
}

// A simple page written in Admin → Pages (Module 12).
export default async function Page({ params }) {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-medium leading-tight tracking-tight text-ink sm:text-4xl">{page.title}</h1>
      {page.excerpt && <p className="mt-4 text-[17px] leading-relaxed text-ink-soft">{page.excerpt}</p>}
      <div className="article-body mt-8 text-[16px] leading-[1.75] text-ink" dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
    </article>
  );
}
