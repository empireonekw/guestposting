'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Loader2, Send, Clock, Scale, Link2Off, Hourglass, ChevronRight, Star, Check, X, Minus, ArrowUpRight, PlusSquare, MessageSquareReply,
} from 'lucide-react';
import api from '@/lib/api';
import useSession from '@/lib/useSession';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { OrderValueChart } from '@/components/admin/OverviewCharts';
import ReviewCard from '@/components/seller/ReviewCard';
import VacationCard from '@/components/seller/VacationCard';
import { badgeIcon } from '@/components/seller/SellerBadges';
import { replyTimeText, ruleText } from '@/data/badges';
import { STATUS_LABEL } from '@/data/orderStatus';
import { money } from '@/lib/format';

// The seller dashboard (Module 7): what needs doing, how sales are going, and
// the seller's record and badges.

const card = 'rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]';
const short = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : '');

const Change = ({ current, previous }) => {
  if (!previous && !current) return null;
  if (!previous) return <span className="text-[12px] text-ink-faint">none in the period before</span>;
  const pct = Math.round(((current - previous) / previous) * 100);
  return (
    <span className={`text-[12px] font-medium ${pct > 0 ? 'text-emerald-700' : pct < 0 ? 'text-red-700' : 'text-ink-faint'}`}>
      {pct === 0 ? 'same as' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}% on`} the period before
    </span>
  );
};

const Task = ({ icon: Icon, label, count, href, alert }) => (
  <Link href={href} className={`flex items-center gap-3 rounded-2xl border p-4 hover:border-brand-300 ${count && alert ? 'border-red-200 bg-red-50' : 'border-line bg-surface'}`}>
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${count && alert ? 'bg-surface text-red-700' : 'bg-brand-50 text-brand-700'}`}><Icon size={18} /></span>
    <span className="min-w-0">
      <span className="block text-xl font-bold tabular-nums text-ink">{count}</span>
      <span className="block text-[13px] leading-tight text-ink-soft">{label}</span>
    </span>
  </Link>
);

const Stat = ({ label, value, note }) => (
  <div className="rounded-2xl bg-canvas p-4">
    <p className="text-[13px] text-ink-soft">{label}</p>
    <p className={`mt-0.5 font-bold tabular-nums ${value === null ? 'text-[14px] text-ink-faint' : 'text-xl text-ink'}`}>{value === null ? 'Not enough yet' : value}</p>
    {note && <p className="text-[12px] text-ink-faint">{note}</p>}
  </div>
);

const BadgeProgress = ({ badge }) => {
  const Icon = badgeIcon(badge.key);
  return (
    <div className={`rounded-2xl border p-4 ${badge.earned ? 'border-brand-200 bg-brand-50' : 'border-line'}`}>
      <div className="flex items-center gap-2.5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${badge.earned ? 'bg-brand-600 text-on-brand' : 'bg-line-soft text-ink-faint'}`}><Icon size={17} /></span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-ink">{badge.name}{badge.earned && <span className="ml-1.5 text-[12px] font-medium text-brand-700">earned</span>}</p>
          <p className="text-[12px] leading-tight text-ink-soft">{badge.description}</p>
        </div>
      </div>
      <ul className="mt-3 space-y-1">
        {badge.rules.map((r) => (
          <li key={r.key} className="flex items-start gap-1.5 text-[12px]">
            {r.met ? <Check size={13} className="mt-0.5 shrink-0 text-emerald-600" aria-label="Met" /> : r.known ? <X size={13} className="mt-0.5 shrink-0 text-red-600" aria-label="Not met" /> : <Minus size={13} className="mt-0.5 shrink-0 text-ink-faint" aria-label="Not enough data" />}
            <span className="text-ink-soft">{ruleText(r, r.wanted)}<span className="text-ink-faint"> · you: {r.known ? `${r.current}${r.unit}` : 'not enough yet'}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const SellerDashboard = () => {
  const { user } = useSession();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const seq = useRef(0);

  useEffect(() => {
    const n = ++seq.current;
    api.get(`/seller/dashboard?days=${days}`)
      .then(({ data: d }) => { if (n === seq.current) { setData(d); setError(''); } })
      .catch((err) => { if (n === seq.current) setError(err.response?.data?.message || 'Could not load your dashboard.'); });
  }, [days]);

  if (error && !data) return <p className="mx-auto max-w-xl p-10 text-center text-[14px] text-ink-soft">{error}</p>;
  if (!data || !user) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 size={28} className="animate-spin text-brand-500" /></div>;

  const { counts, period, stats, sites } = data;
  const changeReview = (r) => setData((d) => ({
    ...d,
    reviews: d.reviews.map((x) => (x._id === r._id ? r : x)),
    unanswered: d.unanswered + (d.reviews.find((x) => x._id === r._id)?.reply ? 1 : 0) - (r.reply ? 1 : 0),
  }));

  return (
    <div className="mx-auto max-w-7xl pb-20">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Dashboard</h1>
          <p className="mt-1 text-[14px] text-ink-soft">What needs you, how sales are going, and what buyers see about you.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href={`/seller/${user._id}`} variant="secondary">My public page <ArrowUpRight size={15} /></Button>
          <Button href="/add-listing"><PlusSquare size={15} /> Add website</Button>
        </div>
      </div>

      {data.sellerStatus === 'pending' && <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-[14px] text-amber-900">Your seller account is waiting for approval. You can add your websites now; they go live after that.</p>}
      {data.sellerStatus === 'blocked' && <p className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-[14px] text-red-900">Your seller account is blocked{data.sellerStatusReason ? `: ${data.sellerStatusReason}` : ''}. Your websites are hidden from buyers. Contact support in Messages.</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Task icon={Send} label="to publish" count={counts.toPublish} href="/orders?view=sales" />
        <Task icon={Clock} label="past the deadline" count={counts.late} href="/orders?view=sales" alert />
        <Task icon={Hourglass} label="with the buyer" count={counts.withBuyer + counts.waitingForBrief} href="/orders?view=sales" />
        <Task icon={Scale} label="in dispute" count={counts.disputed} href="/orders?view=sales" alert />
        <Task icon={Link2Off} label="links to fix" count={counts.linkCases} href="/orders?view=sales" alert />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          <section className={card}>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">Orders for your sites</h2>
                <p className="text-[13px] text-ink-soft">By value, on the day they were placed. Online payments aren{'’'}t live yet, so this isn{'’'}t money received.</p>
              </div>
              <div className="inline-flex rounded-xl border border-line p-1" role="group" aria-label="Period">
                {[7, 30, 90].map((d) => (
                  <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={`rounded-lg px-3 py-1 text-[13px] font-semibold ${days === d ? 'bg-brand-600 text-on-brand' : 'text-ink-soft hover:text-ink'}`}>{d} days</button>
                ))}
              </div>
            </div>
            <div className="mb-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[13px] text-ink-soft">New orders</p>
                <p className="text-2xl font-bold tabular-nums text-ink">{money(period.orderValue.current)} <span className="text-[14px] font-medium text-ink-soft">{period.orders.current} order{period.orders.current === 1 ? '' : 's'}</span></p>
                <Change {...period.orderValue} />
              </div>
              <div>
                <p className="text-[13px] text-ink-soft">Completed</p>
                <p className="text-2xl font-bold tabular-nums text-ink">{money(period.completedValue.current)} <span className="text-[14px] font-medium text-ink-soft">{period.completed.current} order{period.completed.current === 1 ? '' : 's'}</span></p>
                <Change {...period.completedValue} />
              </div>
            </div>
            <OrderValueChart series={data.series} />
          </section>

          <section className={card}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">To do next</h2>
              <Link href="/orders?view=sales" className="text-[13px] font-semibold text-brand-700 hover:underline">All sales</Link>
            </div>
            {data.todo.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-ink-faint">Nothing needs you right now.</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.todo.map((o) => {
                  const fix = o.link?.case?.status === 'open';
                  return (
                    <li key={o._id}>
                      <Link href={`/orders/${o._id}`} className="flex items-center gap-3 py-3 hover:bg-canvas">
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-[14px] font-semibold text-ink">{o.site?.domain || 'Website'}</span>
                            {fix ? <Badge tone="danger">Fix the link</Badge> : <Badge tone={o.late ? 'danger' : 'brand'}>{o.late ? 'Late' : o.status === 'writing' ? 'Publish it' : STATUS_LABEL[o.status]}</Badge>}
                          </span>
                          <span className="block text-[12px] text-ink-faint">
                            {fix ? `Fix by ${short(o.link.case.fixBy)}` : o.dueAt ? `${o.late ? 'Was due' : 'Due'} ${short(o.dueAt)}` : `Placed ${short(o.createdAt)}`}
                            {!fix && o.contentSource === 'seller' ? ' · you write the article' : ''}
                          </span>
                        </span>
                        <span className="text-[14px] font-semibold tabular-nums">{money(o.price)}</span>
                        <ChevronRight size={15} className="shrink-0 text-ink-faint" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold text-ink">Your record</h2>
            <p className="mb-4 text-[13px] text-ink-soft">Buyers see these numbers once there are at least {data.minSample} to go by. Delivery, declined orders and replies cover the last {data.windowDays} days.</p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat label="Rating" value={stats.reviews ? `${stats.rating.toFixed(1)} of 5` : null} note={`${stats.reviews} review${stats.reviews === 1 ? '' : 's'}`} />
              <Stat label="Delivered on time" value={stats.onTimePct === null ? null : `${stats.onTimePct}%`} note={`${stats.deliveries} judged`} />
              <Stat label="Average delivery" value={stats.deliveryDays === null ? null : `${stats.deliveryDays} days`} />
              <Stat label="Usual reply time" value={replyTimeText(stats.responseHours)} note={`${stats.responses} message${stats.responses === 1 ? '' : 's'}`} />
              <Stat label="Declined or not delivered" value={stats.cancelPct === null ? null : `${stats.cancelPct}%`} note="Only you and our team see this" />
              <Stat label="Links still live" value={stats.linksLivePct === null ? null : `${stats.linksLivePct}%`} note={`${stats.linksTracked} under guarantee`} />
            </div>
          </section>

          {data.badges.length > 0 && (
            <section className={card}>
              <h2 className="text-lg font-semibold text-ink">Badges</h2>
              <p className="mb-4 text-[13px] text-ink-soft">Shown on your sites, in the publisher list and on your public page. They come and go with your numbers.</p>
              <div className="grid gap-3 md:grid-cols-2">{data.badges.map((b) => <BadgeProgress key={b.key} badge={b} />)}</div>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <VacationCard vacation={data.vacation} openOrders={counts.toPublish + counts.waitingForBrief} onChange={(v) => setData((d) => ({ ...d, vacation: v }))} />

          <section className={card}>
            <h2 className="mb-3 text-lg font-semibold text-ink">Your websites</h2>
            <dl className="space-y-2 text-[14px]">
              {[['Live', sites.live], ['Waiting for review', sites.pending], ['Changes requested', sites.changes], ['Rejected', sites.rejected]].map(([label, n]) => (
                <div key={label} className="flex justify-between"><dt className="text-ink-soft">{label}</dt><dd className="font-semibold tabular-nums text-ink">{n}</dd></div>
              ))}
            </dl>
            <Link href="/my-listings" className="mt-3 inline-block text-[13px] font-semibold text-brand-700 hover:underline">My websites</Link>
          </section>

          <section className={card}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><Star size={17} className="text-amber-500" /> Latest reviews</h2>
              <Link href="/reviews" className="text-[13px] font-semibold text-brand-700 hover:underline">All</Link>
            </div>
            {data.unanswered > 0 && <p className="mb-3 flex items-center gap-1.5 text-[13px] text-ink-soft"><MessageSquareReply size={14} /> {data.unanswered} review{data.unanswered === 1 ? '' : 's'} without a reply</p>}
            {data.reviews.length === 0 ? <p className="py-4 text-center text-[13px] text-ink-faint">No reviews yet.</p> : (
              <div className="space-y-4 divide-y divide-line [&>*:not(:first-child)]:pt-4">
                {data.reviews.map((r) => <div key={r._id}><ReviewCard review={r} role="seller" onChange={changeReview} plain /></div>)}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default SellerDashboard;
