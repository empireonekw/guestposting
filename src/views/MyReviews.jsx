'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Star } from 'lucide-react';
import api from '@/lib/api';
import useSession from '@/lib/useSession';
import Pagination from '@/components/Pagination';
import Button from '@/components/ui/Button';
import ReviewCard from '@/components/seller/ReviewCard';

// Reviews of my sites (Module 7): read, answer and report them.

const MyReviews = () => {
  const { user } = useSession();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const seq = useRef(0);

  useEffect(() => {
    const n = ++seq.current;
    api.get(`/reviews/mine?filter=${filter}&page=${page}`)
      .then(({ data: d }) => { if (n === seq.current) { setData(d); setError(''); } })
      .catch(() => { if (n === seq.current) setError('Could not load your reviews.'); });
  }, [filter, page]);

  const pick = (f) => { setFilter(f); setPage(1); setData(null); };
  const change = (updated) => setData((d) => ({
    ...d,
    reviews: d.reviews.map((r) => {
      if (r._id !== updated._id) return r;
      return updated;
    }),
    unanswered: d.unanswered + (d.reviews.find((r) => r._id === updated._id)?.reply ? 1 : 0) - (updated.reply ? 1 : 0),
  }));

  return (
    <div className="mx-auto max-w-3xl pb-20">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Reviews</h1>
          <p className="mt-1 text-[14px] text-ink-soft">What buyers said after their orders. Your replies are public.</p>
        </div>
        {user && <Button href={`/seller/${user._id}`} variant="secondary">My public page</Button>}
      </div>

      <div className="mb-4 flex gap-1" role="tablist">
        {[['all', 'All'], ['unanswered', 'Not answered']].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => pick(key)}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium ${filter === key ? 'bg-brand-50 text-brand-800' : 'text-ink-soft hover:bg-line-soft hover:text-ink'}`}>
            {label}
            {key === 'unanswered' && data?.unanswered > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-on-brand">{data.unanswered}</span>}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-4 text-[14px] text-red-800">{error}</p>}
      {!data && !error && <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>}
      {data && data.reviews.length === 0 && (
        <div className="rounded-2xl border border-line bg-surface p-14 text-center text-ink-faint">
          <Star size={30} className="mx-auto mb-3 opacity-50" strokeWidth={1.5} />
          <p className="text-[14px] font-medium">{filter === 'unanswered' ? 'You answered every review.' : 'No reviews yet. Buyers can leave one after a completed order.'}</p>
        </div>
      )}
      {data && data.reviews.length > 0 && (
        <>
          <div className="space-y-3">
            {data.reviews.map((r) => <ReviewCard key={r._id} review={r} role="seller" onChange={change} showOrder />)}
          </div>
          <div className="mt-2"><Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="reviews" /></div>
        </>
      )}
    </div>
  );
};

export default MyReviews;
