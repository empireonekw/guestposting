import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { AuthorityChecker } from '@/components/tools/FreeTools';
import BRAND from '@/data/brand';

export const metadata = {
  title: 'Free website authority checker',
  description: `Check the authority and age of up to 20 websites at once, free. ${BRAND.name}'s GP Authority is a 0–100 score from Common Crawl's open web graph.`,
  alternates: { canonical: '/tools/authority-checker' },
};

// Free tool (Module 12).
export default function Page() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={12} />
        <span className="text-ink-soft">Website authority checker</span>
      </nav>
      <h1 className="text-2xl font-medium tracking-tight text-ink sm:text-3xl">Website authority checker</h1>
      <p className="mt-2 max-w-3xl text-[15px] text-ink-soft">
        See how established a website is before you buy a link on it: its GP Authority (0–100, our own score from the free Common Crawl web graph), its age, and whether it sells guest posts here.
      </p>
      <div className="mt-6">
        <AuthorityChecker />
      </div>
      <p className="mt-6 max-w-3xl text-[12.5px] text-ink-faint">
        GP Authority is not Moz DA or Ahrefs DR: it ranks how well connected a domain is on the open web, so numbers differ from those tools. Domain age comes from the public domain registry (RDAP).
      </p>
    </div>
  );
}
