'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search, Loader2, Boxes, ChevronRight, Clock, MessageSquare, UserCheck,
} from 'lucide-react';
import api from '@/lib/api';
import Pagination from '@/components/Pagination';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Flag from '@/components/ui/Flag';
import { money } from '@/lib/format';
import { KIND_INFO, SERVICE_KINDS, SO_ADMIN_LABEL, SO_TONE } from '@/data/services';

// Admin → Package & service orders (Module 8): assign them and follow them.

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'new', label: 'New' },
  { key: 'mine', label: 'Mine' },
  { key: 'unassigned', label: 'Nobody assigned' },
  { key: 'needs_info', label: 'Waiting for buyer' },
  { key: 'late', label: 'Late' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
];
const short = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const AdminServiceOrders = () => {
  const [tab, setTab] = useState('open');
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);

  // ?status=late opens that tab.
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get('status');
    if (TABS.some((t) => t.key === s)) setTab(s);
  }, []);

  useEffect(() => {
    const n = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      const q = new URLSearchParams({ status: tab, page: String(page), ...(kind ? { kind } : {}), ...(search.trim() ? { search: search.trim() } : {}) });
      api.get(`/admin/service-orders?${q}`)
        .then(({ data: d }) => { if (n === seq.current) { setData(d); setError(''); } })
        .catch((err) => { if (n === seq.current) setError(err.response?.data?.message || 'Could not load orders.'); })
        .finally(() => { if (n === seq.current) setLoading(false); });
    }, 250);
    return () => clearTimeout(t);
  }, [tab, kind, search, page]);

  useEffect(() => { setPage(1); }, [tab, kind, search]);

  return (
    <div className="mx-auto max-w-7xl pb-20">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Package &amp; service orders</h1>
          <p className="mt-1 text-[14px] text-ink-soft">Link packages, press releases and citations our team or partners deliver.</p>
        </div>
        <Button href="/admin/services" variant="secondary">Services &amp; packages</Button>
      </div>
      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <div className="space-y-3 border-b border-line px-4 py-3 sm:px-6">
          <div className="flex flex-wrap gap-1" role="tablist">
            {TABS.map((t) => {
              const count = data?.counts?.[t.key];
              return (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium ${tab === t.key ? 'bg-brand-50 text-brand-800' : 'text-ink-soft hover:bg-line-soft hover:text-ink'}`}>
                  {t.label}
                  {count !== undefined && <span className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${count && ['late', 'new', 'unassigned'].includes(t.key) ? 'bg-red-50 text-red-700' : 'bg-line-soft text-ink-soft'}`}>{count}</span>}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type" className="h-9 cursor-pointer rounded-lg border border-line bg-surface px-2.5 text-[13px] text-ink outline-none focus:border-brand-500 sm:w-48">
              <option value="">All types</option>
              {SERVICE_KINDS.map((k) => <option key={k} value={k}>{KIND_INFO[k].plural}</option>)}
            </select>
            <label className="relative flex-1 sm:max-w-sm">
              <span className="sr-only">Search orders</span>
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buyer, business, service, partner or order id…" className="h-9 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-[13px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
            </label>
          </div>
        </div>

        {error ? (
          <p className="p-12 text-center text-[14px] text-danger">{error}</p>
        ) : !data ? (
          <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
        ) : data.orders.length === 0 ? (
          <div className="p-16 text-center text-ink-faint">
            <Boxes size={32} className="mx-auto mb-3 opacity-50" strokeWidth={1.5} />
            <p className="text-[14px] font-medium">No orders here.</p>
          </div>
        ) : (
          <ul className={`divide-y divide-line ${loading ? 'opacity-60' : ''}`}>
            {data.orders.map((o) => (
              <li key={o._id}>
                <Link href={`/service-orders/${o._id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-canvas sm:px-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[14px] font-semibold text-ink">{o.name}</span>
                      <Badge tone={SO_TONE[o.status]}>{SO_ADMIN_LABEL[o.status]}</Badge>
                      {o.late && <Badge tone="danger"><Clock size={11} /> Late</Badge>}
                      {o.unread && o.status !== 'new' && <Badge tone="warning"><MessageSquare size={11} /> Buyer wrote</Badge>}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1 text-[12px] text-ink-faint">
                      #{String(o._id).slice(-6).toUpperCase()} · {KIND_INFO[o.kind].label} · {o.option?.name}{o.country && <> · <Flag code={o.country} /></>} · {o.buyer?.name || 'Deleted user'} · {short(o.createdAt)}
                      {o.dueAt && o.status === 'in_progress' ? ` · due ${short(o.dueAt)}` : ''}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-soft"><UserCheck size={12} /> {o.assignee ? `${o.assignee.name}${o.assignee.type === 'partner' ? ' (partner)' : ''}` : 'Nobody assigned'}</p>
                  </div>
                  <span className="hidden w-28 sm:block">
                    <span className="block text-right text-[12px] tabular-nums text-ink-soft">{o.live} / {o.option?.quantity} live</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-line-soft"><span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, (o.live / (o.option?.quantity || 1)) * 100)}%` }} /></span>
                  </span>
                  <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-ink">{money(o.price - o.discount)}</span>
                  <ChevronRight size={16} className="shrink-0 text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data && <div className="border-t border-line px-6"><Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="orders" /></div>}
      </section>
    </div>
  );
};

export default AdminServiceOrders;
