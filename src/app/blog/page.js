import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import connectDB from '@/server/db';
import { publishedPosts } from '@/server/controllers/postController';
import BRAND from '@/data/brand';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Blog: guest posting and link building guides',
  description: `Guides from the ${BRAND.name} team on guest posting, link building and choosing good publishers.`,
  alternates: { canonical: '/blog' },
};

const day = (d) => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
const minutes = (words) => Math.max(1, Math.round((words || 0) / 220));

// The blog (Module 12): posts written in Admin → Blog.
export default async function Page({ searchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp?.page, 10) || 1);
  const tag = typeof sp?.tag === 'string' ? sp.tag.toLowerCase().slice(0, 30) : '';
  await connectDB();
  const { posts, pages } = await publishedPosts({ page, tag });
  const qs = (p) => `/blog?${new URLSearchParams({ ...(tag ? { tag } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        {tag ? <><Link href="/blog" className="hover:text-ink">Blog</Link><ChevronRight size={12} /><span className="text-ink-soft">{tag}</span></> : <span className="text-ink-soft">Blog</span>}
      </nav>
      <h1 className="text-3xl font-medium tracking-tight text-ink sm:text-4xl">{tag ? <>Posts about <span className="marker">{tag}</span></> : 'Blog'}</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">Practical guides on guest posting, link building and picking publishers that are worth it.</p>

      {posts.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-line bg-surface p-12 text-center text-[15px] text-ink-soft">No posts yet. Check back soon.</p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 [&>*]:min-w-0">
          {posts.map((p) => (
            <li key={p._id}>
              <Link href={`/blog/${p.slug}`} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-brand-200">
                <p className="text-[12px] text-ink-faint">{day(p.publishedAt)} · {minutes(p.words)} min read</p>
                <h2 className="mt-2 text-xl font-medium leading-snug text-ink group-hover:text-brand-700">{p.title}</h2>
                {p.excerpt && <p className="mt-2 line-clamp-3 text-[14px] text-ink-soft">{p.excerpt}</p>}
                {p.tags?.length > 0 && (
                  <p className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    {p.tags.map((t) => <span key={t} className="rounded-md bg-line-soft px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft">{t}</span>)}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-3 text-[14px]">
          {page > 1 && <Link href={qs(page - 1)} className="font-medium text-brand-700 hover:underline">← Newer</Link>}
          <span className="text-ink-faint">Page {page} of {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="font-medium text-brand-700 hover:underline">Older →</Link>}
        </nav>
      )}
    </div>
  );
}
