'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Users, FolderKanban, FileText, BadgePercent, Clock, XCircle, Plus, UserPlus, Globe, ChevronRight, ShoppingBag, Link2, Wallet,
} from 'lucide-react';
import api from '@/lib/api';
import { money } from '@/lib/format';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import AgencyShell, { useMyAgency, AgencyLoading } from '@/components/agency/AgencyShell';
import { STATUS_LABEL, STATUS_TONE } from '@/data/orderStatus';
import { SO_LABEL, SO_TONE } from '@/data/services';
import { DEFAULT_COUNTRIES } from '@/data/countries';
import {
  TEAM_SIZES, MONTHLY_VOLUMES, MAX_MEMBERS, canManageTeam,
} from '@/data/agency';

// Module 9: /agency. Apply, wait for review, or the agency's overview.

const PERKS = [
  { icon: Users, title: 'Your team in one account', text: `Up to ${MAX_MEMBERS} people. Owners and managers see every order; members place their own.` },
  { icon: FolderKanban, title: 'Client projects', text: 'File each order and package under a client, so nothing gets mixed up.' },
  { icon: FileText, title: 'Reports under your brand', text: 'A clean link report with your logo and colours. Save it as a PDF or send the client a private link.' },
  { icon: BadgePercent, title: 'Volume pricing', text: 'The more your team orders, the bigger the discount on every order. Publishers still earn their full price.' },
];

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const EMPTY = { name: '', website: '', country: '', teamSize: '', monthlyVolume: '', about: '' };
const toForm = (a) => (a ? {
  name: a.name, website: a.website, country: a.country, teamSize: a.teamSize, monthlyVolume: a.monthlyVolume, about: a.about,
} : EMPTY);

const ApplicationForm = ({ agency, onDone, onCancel }) => {
  const [f, setF] = useState(toForm(agency));
  const [state, setState] = useState({ busy: false, error: '', field: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const err = (k) => (state.field === k ? state.error : '');
  const again = agency?.status === 'rejected';

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      // Pending: edit it. New or not approved: apply (again).
      const { data } = agency?.status === 'pending' ? await api.put('/agency', f) : await api.post('/agency', f);
      onDone(data.agency);
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not send the application.', field: d?.field || '' });
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Agency name" htmlFor="ag-name" required error={err('name')}>
        <Input id="ag-name" value={f.name} onChange={set('name')} maxLength={80} placeholder="e.g. Northwind Digital" error={err('name')} />
      </Field>
      <Field label="Website" htmlFor="ag-site" required error={err('website')}>
        <Input id="ag-site" value={f.website} onChange={set('website')} maxLength={300} placeholder="https://northwind.agency" error={err('website')} />
      </Field>
      <Field label="Team size" htmlFor="ag-team" required error={err('teamSize')}>
        <Select id="ag-team" value={f.teamSize} onChange={set('teamSize')} error={err('teamSize')}>
          <option value="">Choose…</option>
          {TEAM_SIZES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
      </Field>
      <Field label="Links you order a month" htmlFor="ag-vol" required error={err('monthlyVolume')}>
        <Select id="ag-vol" value={f.monthlyVolume} onChange={set('monthlyVolume')} error={err('monthlyVolume')}>
          <option value="">Choose…</option>
          {MONTHLY_VOLUMES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
      </Field>
      <Field label="Country" htmlFor="ag-country" error={err('country')} className="sm:col-span-2">
        <Select id="ag-country" value={f.country} onChange={set('country')} error={err('country')}>
          <option value="">Choose…</option>
          {DEFAULT_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </Select>
      </Field>
      <Field label="About your agency" htmlFor="ag-about" required error={err('about')} hint="Who your clients are and what you do for them. Our team reads this." className="sm:col-span-2">
        <Textarea id="ag-about" value={f.about} onChange={set('about')} maxLength={1500} rows={4} error={err('about')} />
      </Field>
      {state.error && !state.field && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800 sm:col-span-2">{state.error}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" loading={state.busy}>{agency?.status === 'pending' ? 'Save changes' : again ? 'Apply again' : 'Send application'}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
};

const TierTable = ({ tiers, current }) => (
  tiers?.length ? (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-wider text-ink-faint">
          <th className="py-1.5 font-semibold">Tier</th>
          <th className="py-1.5 font-semibold">Spent in 90 days</th>
          <th className="py-1.5 text-right font-semibold">Off every order</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {tiers.map((t) => (
          <tr key={t._id} className={current === String(t._id) ? 'font-semibold text-ink' : 'text-ink-soft'}>
            <td className="py-2">{t.name}{current === String(t._id) && <Badge tone="success" className="ml-2">You</Badge>}</td>
            <td className="py-2 tabular-nums">{money(t.minSpend)}+</td>
            <td className="py-2 text-right tabular-nums">{t.percent}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  ) : <p className="text-[13px] text-ink-faint">Volume pricing is set per agency by our team.</p>
);

const Apply = ({ tiers, canApply, onDone }) => (
  <div className="mx-auto max-w-5xl pb-20">
    <div className="mb-8 max-w-3xl">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent-600">Agencies &amp; resellers</p>
      <h1 className="mt-2 text-3xl font-medium tracking-tight text-ink sm:text-4xl">Run your clients&rsquo; link building from <span className="marker">one account</span></h1>
      <p className="mt-3 text-[15px] text-ink-soft">Apply once. When our team approves your agency you get a shared team account, client projects, reports with your own logo, and volume pricing.</p>
    </div>
    <div className="mb-8 grid gap-4 sm:grid-cols-2">
      {PERKS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
          <Icon size={20} className="text-brand-600" />
          <p className="mt-3 text-[15px] font-semibold text-ink">{title}</p>
          <p className="mt-1 text-[13px] text-ink-soft">{text}</p>
        </div>
      ))}
    </div>
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] [&>*]:min-w-0">
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <h2 className="text-xl font-medium text-ink">Apply as an agency</h2>
        <p className="mb-5 mt-1 text-[13px] text-ink-soft">We usually answer within two working days. You can keep ordering as normal meanwhile.</p>
        {canApply ? <ApplicationForm onDone={onDone} /> : <p className="text-[13px] text-ink-faint">Team (admin) accounts can&rsquo;t apply.</p>}
      </section>
      <aside className="h-fit rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-lg font-medium text-ink">Volume pricing</h2>
        <TierTable tiers={tiers} />
        <p className="mt-3 text-[12px] text-ink-faint">Counted on what your whole team paid in the last 90 days, cancelled orders left out. Comes on top of coupons.</p>
      </aside>
    </div>
  </div>
);

const Review = ({ agency, onDone }) => {
  const [editing, setEditing] = useState(agency.status === 'rejected');
  const rejected = agency.status === 'rejected';
  return (
    <div className="mx-auto max-w-3xl pb-20">
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-start gap-3">
          {rejected ? <XCircle size={22} className="mt-0.5 shrink-0 text-danger" /> : <Clock size={22} className="mt-0.5 shrink-0 text-amber-600" />}
          <div>
            <h1 className="text-xl font-medium text-ink">{rejected ? `${agency.name} wasn’t approved` : `We’re reviewing ${agency.name}`}</h1>
            <p className="mt-1 text-[14px] text-ink-soft">
              {rejected
                ? <>Our team&rsquo;s reason: <span className="text-ink">{agency.statusReason || 'not given'}</span>. Update the application below and apply again.</>
                : <>You applied on {day(agency.appliedAt)}. We&rsquo;ll send you an email and a notification when it&rsquo;s decided. You can keep ordering as normal.</>}
            </p>
          </div>
        </div>
        <div className="mt-5 border-t border-line pt-5">
          {editing ? (
            <ApplicationForm agency={agency} onDone={(a) => { setEditing(false); onDone(a); }} onCancel={rejected ? undefined : () => setEditing(false)} />
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[13px]">
                <dt className="text-ink-faint">Website</dt><dd className="truncate text-ink">{agency.website}</dd>
                <dt className="text-ink-faint">Team</dt><dd className="text-ink">{agency.teamSize}</dd>
                <dt className="text-ink-faint">Links a month</dt><dd className="text-ink">{agency.monthlyVolume}</dd>
              </dl>
              <Button variant="secondary" onClick={() => setEditing(true)}>Edit application</Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

const Stat = ({ icon: Icon, label, value }) => (
  <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
    <p className="flex items-center gap-1.5 text-[12px] font-medium text-ink-faint"><Icon size={14} /> {label}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{value}</p>
  </div>
);

const Pricing = ({ pricing }) => {
  const { percent, tier, next, spend, override } = pricing;
  const progress = next ? Math.min(100, Math.round((spend / next.minSpend) * 100)) : 100;
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Your volume pricing</p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{percent}% <span className="text-[15px] font-medium text-ink-soft">off every order</span></p>
      <p className="mt-1 text-[13px] text-ink-soft">
        {override ? 'A fixed rate our team set for your agency.' : tier ? `${tier.name} tier.` : percent ? '' : 'No tier reached yet.'}
        {' '}Your team paid {money(spend)} in the last {pricing.windowDays} days.
      </p>
      {next && !override && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-line-soft" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress to ${next.name}`}>
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-[12px] text-ink-faint">{money(next.needed)} more in 90 days reaches {next.name} ({next.percent}% off).</p>
        </div>
      )}
      {pricing.tiers?.length > 0 && <div className="mt-4 border-t border-line pt-3"><TierTable tiers={pricing.tiers} current={override ? null : tier && String(tier._id)} /></div>}
    </section>
  );
};

const Dashboard = ({ data }) => {
  const { agency, role, stats, pricing, recent } = data;
  return (
    <AgencyShell
      agency={agency}
      role={role}
      actions={agency.status === 'approved' && (
        <>
          <Button href="/agency/projects?new=1" variant="secondary"><Plus size={15} /> New project</Button>
          {canManageTeam(role) && <Button href="/agency/team" variant="secondary"><UserPlus size={15} /> Invite</Button>}
          <Button href="/sites"><Globe size={15} /> Find sites</Button>
        </>
      )}
    >
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={FolderKanban} label="Active projects" value={stats.projects} />
        <Stat icon={ShoppingBag} label="Open orders" value={stats.openOrders} />
        <Stat icon={Link2} label="Live links" value={stats.liveLinks} />
        <Stat icon={Wallet} label="Paid, last 90 days" value={money(stats.spend)} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px] [&>*]:min-w-0">
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="text-lg font-medium text-ink">{role === 'member' ? 'Your latest orders' : 'Latest team orders'}</h2>
            <Link href="/orders" className="text-[13px] font-semibold text-brand-700 hover:underline">My orders</Link>
          </div>
          {recent.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-ink-faint">
              No agency orders yet. Orders your team places from now on show here.
              <div className="mt-4"><Button href="/sites">Find sites</Button></div>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((o) => (
                <li key={`${o.type}-${o._id}`}>
                  <Link href={o.type === 'order' ? `/orders/${o._id}` : `/service-orders/${o._id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-canvas">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-ink">{o.title}</p>
                      <p className="truncate text-[12px] text-ink-faint">{day(o.createdAt)}{o.by ? ` · ${o.by}` : ''}{o.project ? ` · ${o.project}` : ' · no project'}</p>
                    </div>
                    {o.type === 'order'
                      ? <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status] || o.status}</Badge>
                      : <Badge tone={SO_TONE[o.status]}>{SO_LABEL[o.status] || o.status}</Badge>}
                    <span className="w-16 text-right text-[13px] font-semibold tabular-nums text-ink">{money(o.paid)}</span>
                    <ChevronRight size={16} className="text-ink-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <Pricing pricing={pricing} />
      </div>
    </AgencyShell>
  );
};

const AgencyHome = () => {
  const { data, error, reload, setData } = useMyAgency();
  if (!data) return <AgencyLoading error={error} />;
  if (!data.agency) return <Apply tiers={data.tiers} canApply={data.canApply} onDone={() => reload()} />;
  if (['pending', 'rejected'].includes(data.agency.status)) {
    return <Review agency={data.agency} onDone={(a) => setData((d) => ({ ...d, agency: a }))} />;
  }
  return <Dashboard data={data} />;
};

export default AgencyHome;
