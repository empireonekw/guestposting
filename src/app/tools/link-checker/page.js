import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { LinkChecker } from '@/components/tools/FreeTools';

export const metadata = {
  title: 'Free dofollow link checker',
  description: 'Check whether a page links to your site, and whether the link is dofollow, nofollow or sponsored. Free, no sign-up.',
  alternates: { canonical: '/tools/link-checker' },
};

// Free tool (Module 12): the same check we run on every delivered order.
export default function Page() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        <span className="text-ink-soft">Dofollow link checker</span>
      </nav>
      <h1 className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">Dofollow link checker</h1>
      <p className="mt-2 max-w-3xl text-[15px] text-ink-soft">
        Paste the page that should link to you and your own page. We open it and tell you whether the link is there, whether it is dofollow, and whether search engines may index the page. It is the same check we run on every guest post ordered here.
      </p>
      <div className="mt-6">
        <LinkChecker />
      </div>
    </div>
  );
}
