'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Check, MessageSquareWarning, Ban, RefreshCw, ExternalLink } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Pagination from '@/components/Pagination';
import { FindingList, CheckStats } from '@/components/content/ContentFindings';
import { REVIEW_STATUSES, REVIEW_LABEL } from '@/data/contentRules';
import { STATUS_LABEL } from '@/data/orderStatus';
import { RESTRICTED_TOPICS } from '@/data/listingOptions';
import { money } from '@/lib/format';

// Admin → Content checks (Module 10): articles the automatic check flagged.
// A person decides; the check alone never rejects an order.

const day = (d) => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
const TONE = { open: 'warning', cleared: 'success', asked: 'brand', closed: 'danger' };

const Row = ({ o, onDone }) => {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const act = async (action, ask) => {
    let note;
    if (ask) {
      note = window.prompt(ask);
      if (note === null) return;
    }
    setBusy(action);
    setError('');
    try {
      const { data } = await api.post(`/admin/content/${o._id}`, { action, note });
      onDone(data.order, data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'That didn’t work.');
    }
    setBusy('');
  };
  const c = o.check || {};
  const status = c.review?.status || 'open';
  const finished = ['completed', 'cancelled'].includes(o.status);
  return (
    <li className="px-5 py-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
            {o.site?.domain}
            <Badge tone={TONE[status]}>{REVIEW_LABEL[status]}</Badge>
            <Badge>{STATUS_LABEL[o.status] || o.status}</Badge>
            {o.topic && <Badge tone="brand">{RESTRICTED_TOPICS.find((t) => t.key === o.topic)?.label}</Badge>}
          </p>
          <p className="mt-0.5 text-[12px] text-ink-faint">
            {day(o.createdAt)} · {money(o.price)} · buyer {o.buyer?.name || '–'} · publisher {o.seller?.name || '–'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" href={`/orders/${o._id}`}><ExternalLink size={14} /> Open order</Button>
          <Button size="sm" variant="ghost" loading={busy === 'recheck'} onClick={() => act('recheck')}><RefreshCw size={14} /> Check again</Button>
        </div>
      </div>
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_260px] [&>*]:min-w-0">
        <div className="space-y-2">
          <FindingList findings={c.findings} />
          <CheckStats stats={c.stats} />
          {c.copies?.length > 0 && (
            <p className="text-[12.5px] text-ink-soft">
              Similar articles:{' '}
              {c.copies.map((x, i) => (
                <span key={String(x.order)}>
                  {i > 0 && ', '}
                  <Link href={`/orders/${x.order}`} className="font-medium text-brand-700 hover:underline">{x.domain || 'order'}</Link> ({x.score}%{x.sameBuyer ? ', same buyer' : ''})
                </span>
              ))}
            </p>
          )}
          {c.review?.note && <p className="text-[12.5px] text-ink-soft"><span className="font-semibold text-ink">Note:</span> {c.review.note}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <Button size="sm" variant="secondary" loading={busy === 'clear'} disabled={status === 'cleared'} onClick={() => act('clear')}><Check size={14} /> Looks fine</Button>
          <Button size="sm" variant="secondary" loading={busy === 'ask'} disabled={finished} onClick={() => act('ask', 'What should the buyer fix? The buyer and the publisher get this message.')}><MessageSquareWarning size={14} /> Ask buyer to fix</Button>
          <Button size="sm" variant="ghost" loading={busy === 'cancel'} disabled={finished} onClick={() => act('cancel', 'Why is this order cancelled? The buyer and the publisher get this reason.')}><Ban size={14} /> Cancel order</Button>
          {error && <p className="text-[12.5px] text-danger">{error}</p>}
        </div>
      </div>
    </li>
  );
};

const AdminContent = () => {
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');

  const load = useCallback(() => {
    api.get(`/admin/content?status=${status}&page=${page}`)
      .then(({ data: d }) => { setData(d); setError(''); })
      .catch((err) => setError(err.response?.data?.message || 'Could not load the queue.'));
  }, [status, page]);
  useEffect(() => { load(); }, [load]);

  const done = (order, message) => {
    setFlash(message);
    setData((d) => ({ ...d, orders: d.orders.map((o) => (o._id === order._id ? { ...o, ...order } : o)) }));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Content checks</h1>
        <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">
          Buyers’ articles the automatic check flagged: possible copies, topics a site doesn’t accept, forbidden topics, or several warnings at once. The check only warns; you decide.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Review status">
        {[...REVIEW_STATUSES, 'all'].map((s) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} onClick={() => { setStatus(s); setPage(1); setFlash(''); }}
            className={`rounded-full border px-3 py-1 text-[13px] font-medium ${status === s ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-line bg-surface text-ink-soft hover:text-ink'}`}>
            {s === 'all' ? 'All' : REVIEW_LABEL[s]}{s !== 'all' && data?.counts ? ` · ${data.counts[s]}` : ''}
          </button>
        ))}
      </div>

      {flash && <p className="rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800">{flash}</p>}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        {!data ? (
          <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
        ) : data.orders.length === 0 ? (
          <p className="p-12 text-center text-[14px] text-ink-soft">Nothing here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.orders.map((o) => <Row key={o._id} o={o} onDone={done} />)}
          </ul>
        )}
      </section>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="articles" />}
    </div>
  );
};

export default AdminContent;
