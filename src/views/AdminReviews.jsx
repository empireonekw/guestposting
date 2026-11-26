'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, Loader2, Star, EyeOff, Eye, Flag, CornerDownRight, AlertTriangle, CheckCircle2, MessageSquareX } from 'lucide-react';
import api from '@/lib/api';
import Pagination from '@/components/Pagination';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import { Field, Textarea } from '@/components/ui/Field';
import Stars from '@/components/seller/Stars';

// Admin -> Reviews (Module 7): reported reviews, and hiding what breaks the
// rules. A bad review that is honest stays.

const TABS = [
  { key: 'reported', label: 'Reported' },
  { key: 'all', label: 'All' },
  { key: 'low', label: '1–2 stars' },
  { key: 'hidden', label: 'Hidden' },
];
const ASK = {
  hide: { title: 'Hide this review', label: 'Why is it hidden?', confirm: 'Hide review', hint: 'The buyer and the seller see this. It stops counting in the rating.' },
  remove_reply: { title: 'Remove the seller’s reply', label: 'Why is it removed?', confirm: 'Remove reply', hint: 'The seller sees this. The review itself stays.' },
};
const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const AdminReviews = () => {
  const [view, setView] = useState('reported');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [asking, setAsking] = useState(null); // { id, action }
  const [reason, setReason] = useState('');
  const [askError, setAskError] = useState('');
  const [busy, setBusy] = useState('');
  const seq = useRef(0);

  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(() => {
      const params = new URLSearchParams({ view, page: String(page) });
      if (search.trim()) params.set('search', search.trim());
      api.get(`/admin/reviews?${params}`)
        .then(({ data: d }) => { if (n === seq.current) { setData(d); setError(''); } })
        .catch((err) => { if (n === seq.current) setError(err.response?.data?.message || 'Could not load reviews.'); });
    }, 250);
    return () => clearTimeout(t);
  }, [view, search, page, tick]);

  const act = async (id, action, why) => {
    setBusy(id);
    try {
      await api.patch(`/admin/reviews/${id}`, { action, ...(why ? { reason: why } : {}) });
      setAsking(null);
      setTick((x) => x + 1);
    } catch (err) {
      const message = err.response?.data?.message || 'That didn’t work.';
      if (why !== undefined) setAskError(message);
      else setError(message);
    } finally {
      setBusy('');
    }
  };
  const ask = (id, action) => { setAsking({ id, action }); setReason(''); setAskError(''); };
  const submit = (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) { setAskError('Please write at least 5 characters.'); return; }
    act(asking.id, asking.action, reason.trim());
  };
  const a = asking ? ASK[asking.action] : null;

  return (
    <div className="mx-auto max-w-5xl pb-20">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Reviews</h1>
        <p className="mt-1 text-[14px] text-ink-soft">Check what was reported and hide what is abusive, fake or off-topic. An honest bad review should stay.</p>
      </div>
      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1" role="tablist">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={view === t.key} onClick={() => { setView(t.key); setPage(1); }}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium ${view === t.key ? 'bg-brand-50 text-brand-800' : 'text-ink-soft hover:bg-line-soft hover:text-ink'}`}>
                {t.label}
                {data && <span className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${t.key === 'reported' && data.counts.reported ? 'bg-red-50 text-red-700' : 'bg-line-soft text-ink-soft'}`}>{data.counts[t.key]}</span>}
              </button>
            ))}
          </div>
          <label className="relative lg:ml-auto lg:w-72">
            <span className="sr-only">Search reviews</span>
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Text, website, buyer or seller…"
              className="h-9 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-[13px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
          </label>
        </div>
        {error && <p className="border-b border-line bg-red-50 px-6 py-3 text-[13px] text-red-800">{error}</p>}
        {!data ? (
          !error && <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
        ) : data.reviews.length === 0 ? (
          <div className="p-16 text-center text-ink-faint">
            <Star size={30} className="mx-auto mb-3 opacity-50" strokeWidth={1.5} />
            <p className="text-[14px] font-medium">{view === 'reported' ? 'No open reports.' : 'No reviews here.'}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.reviews.map((r) => (
              <li key={r._id} className="px-4 py-4 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars rating={r.rating} />
                  <span className="text-[12px] text-ink-faint">{day(r.createdAt)}</span>
                  {r.hidden && <Badge tone="danger"><EyeOff size={11} /> Hidden</Badge>}
                  {r.report && <Badge tone="warning"><Flag size={11} /> Reported by the {r.report.role}</Badge>}
                </div>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-[14px] text-ink">{r.comment}</p>
                <p className="mt-1 text-[12px] text-ink-faint">
                  by {r.buyer.name}{r.buyer.email ? ` (${r.buyer.email})` : ''} about {r.seller.name}{r.site ? ` · ${r.site}` : ''}
                  {r.order && <> · <Link href={`/orders/${r.order}`} className="font-medium text-brand-700 hover:underline">order</Link></>}
                </p>
                {r.reply && (
                  <p className="mt-2 flex gap-2 rounded-xl bg-canvas p-3 text-[13px] text-ink-soft"><CornerDownRight size={14} className="mt-0.5 shrink-0 text-ink-faint" /><span className="min-w-0 whitespace-pre-wrap break-words"><span className="font-semibold text-ink">{r.seller.name}: </span>{r.reply.text}</span></p>
                )}
                {r.report && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900"><span className="font-semibold">Report: </span>{r.report.reason}</p>}
                {r.hidden && <p className="mt-2 rounded-xl bg-red-50 p-3 text-[13px] text-red-800"><span className="font-semibold">Hidden because: </span>{r.hidden.reason}</p>}
                {r.signals.length > 0 && (
                  <p className="mt-2 flex gap-1.5 text-[12px] text-amber-800"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> Worth a look: {r.signals.join('; ')}.</p>
                )}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {r.hidden
                    ? <Button size="sm" variant="secondary" loading={busy === r._id} onClick={() => act(r._id, 'show')}><Eye size={14} /> Show again</Button>
                    : <Button size="sm" variant="secondary" className="text-danger" disabled={busy === r._id} onClick={() => ask(r._id, 'hide')}><EyeOff size={14} /> Hide review</Button>}
                  {r.reply && <Button size="sm" variant="secondary" disabled={busy === r._id} onClick={() => ask(r._id, 'remove_reply')}><MessageSquareX size={14} /> Remove reply</Button>}
                  {r.report && <Button size="sm" variant="secondary" loading={busy === r._id} onClick={() => act(r._id, 'dismiss')}><CheckCircle2 size={14} /> Keep it, close report</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && <div className="border-t border-line px-6"><Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="reviews" /></div>}
      </section>

      <Dialog open={!!asking} onClose={() => !busy && setAsking(null)} title={a?.title || ''}>
        {a && (
          <form onSubmit={submit} className="space-y-4">
            <Field label={a.label} hint={a.hint} htmlFor="mod-reason" required error={askError}>
              <Textarea id="mod-reason" autoFocus value={reason} maxLength={500} onChange={(e) => { setReason(e.target.value); setAskError(''); }} error={askError} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAsking(null)} disabled={!!busy}>Cancel</Button>
              <Button type="submit" variant="danger" loading={!!busy}>{a.confirm}</Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
};

export default AdminReviews;
