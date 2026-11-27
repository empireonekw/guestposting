'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search, Loader2, Building2, Plus, Pencil, Trash2, Power, ExternalLink,
} from 'lucide-react';
import api from '@/lib/api';
import { money, hostOf } from '@/lib/format';
import Pagination from '@/components/Pagination';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import Flag from '@/components/ui/Flag';
import {
  Field, Input, Textarea, Checkbox,
} from '@/components/ui/Field';
import { AgencyMark } from '@/components/agency/AgencyShell';
import { STATUS_LABEL } from '@/data/orderStatus';
import {
  AGENCY_STATUS_LABEL, AGENCY_STATUS_TONE, AGENCY_ROLE_LABEL, MAX_TIER_PERCENT, SPEND_WINDOW_DAYS,
} from '@/data/agency';

// Admin → Agencies (Module 9): applications, approved agencies and the
// volume pricing tiers.

const TABS = [
  { key: 'pending', label: 'Applications' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Not approved' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'all', label: 'All' },
];
const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const AgencyDialog = ({ id, onClose, onChanged }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [asking, setAsking] = useState(null); // reject | suspend
  const [override, setOverride] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api.get(`/admin/agencies/${id}`).then(({ data: d }) => {
      setData(d);
      setOverride(d.agency.discountOverride ?? '');
      setNote(d.agency.adminNote || '');
    }).catch((err) => setError(err.response?.data?.message || 'Could not load the agency.'));
  }, [id]);

  const send = async (body, label) => {
    setBusy(label);
    setError('');
    try {
      const { data: d } = await api.put(`/admin/agencies/${id}`, body);
      setData(d);
      setAsking(null);
      setReason('');
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save.');
    }
    setBusy('');
  };

  const a = data?.agency;
  return (
    <Dialog open size="lg" onClose={onClose} title={a ? a.name : 'Agency'}>
      {!data ? (
        error ? <p className="p-6 text-center text-[13px] text-danger">{error}</p> : <div className="p-10 text-center"><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></div>
      ) : (
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          <div className="flex items-start gap-3">
            <AgencyMark agency={a} size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={AGENCY_STATUS_TONE[a.status]}>{AGENCY_STATUS_LABEL[a.status]}</Badge>
                <span className="text-[12px] text-ink-faint">Applied {day(a.appliedAt)}{a.reviewedAt ? ` · reviewed ${day(a.reviewedAt)}` : ''}</span>
              </div>
              <a href={a.website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] text-brand-700 hover:underline">{hostOf(a.website)} <ExternalLink size={12} /></a>
              {a.statusReason && <p className="mt-1 text-[12px] text-ink-soft">Reason given: {a.statusReason}</p>}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl bg-line-soft p-3 text-[13px] sm:grid-cols-4">
            <div><dt className="text-[11px] text-ink-faint">Owner</dt><dd className="truncate text-ink">{a.owner?.name}</dd><dd className="truncate text-[11px] text-ink-faint">{a.owner?.email}</dd></div>
            <div><dt className="text-[11px] text-ink-faint">Team size</dt><dd className="text-ink">{a.teamSize}</dd></div>
            <div><dt className="text-[11px] text-ink-faint">Links a month</dt><dd className="text-ink">{a.monthlyVolume}</dd></div>
            <div><dt className="text-[11px] text-ink-faint">Country</dt><dd className="flex items-center gap-1.5 text-ink">{a.country ? <><Flag code={a.country} /> {a.country.toUpperCase()}</> : '–'}</dd></div>
          </dl>
          <div>
            <p className="mb-1 text-[12px] font-semibold text-ink-faint">About</p>
            <p className="whitespace-pre-line text-[13px] text-ink">{a.about}</p>
          </div>

          {a.status !== 'pending' && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Orders', data.totals.orders],
                ['Paid in total', money(data.totals.paid)],
                [`Paid, ${SPEND_WINDOW_DAYS} days`, money(data.pricing.spend)],
                ['Agency discount given', money(data.totals.saved)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-line p-3">
                  <p className="text-[11px] text-ink-faint">{label}</p>
                  <p className="text-[15px] font-bold tabular-nums text-ink">{value}</p>
                </div>
              ))}
            </div>
          )}

          <div>
            <p className="mb-1 text-[12px] font-semibold text-ink-faint">Team ({data.members.length}) · {data.projects} projects · {data.invites} open invites</p>
            <ul className="divide-y divide-line rounded-xl border border-line text-[13px]">
              {data.members.map((m) => (
                <li key={m._id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="truncate"><span className="font-medium text-ink">{m.name}</span> <span className="text-ink-faint">{m.email}</span></span>
                  <Badge>{AGENCY_ROLE_LABEL[m.role]}</Badge>
                </li>
              ))}
            </ul>
          </div>

          {data.recent.length > 0 && (
            <div>
              <p className="mb-1 text-[12px] font-semibold text-ink-faint">Latest orders</p>
              <ul className="flex flex-wrap gap-1.5">
                {data.recent.map((o) => (
                  <li key={o._id}>
                    <Link href={`/orders/${o._id}`} className="inline-flex items-center gap-1 rounded-md bg-line-soft px-1.5 py-0.5 text-[11px] font-medium text-ink-soft hover:bg-brand-50 hover:text-brand-700">
                      {o.site} · {STATUS_LABEL[o.status] || o.status} · {money(o.paid)}{o.agencyDiscount ? ` (−${money(o.agencyDiscount)})` : ''}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <Field label="Fixed discount (%)" htmlFor="ag-ov" hint={`Empty = the tiers decide (now ${data.pricing.tier ? `${data.pricing.tier.name}, ${data.pricing.tier.percent}%` : 'no tier'}). Max ${MAX_TIER_PERCENT}%.`}>
              <Input id="ag-ov" type="number" min="0" max={MAX_TIER_PERCENT} step="0.5" value={override} onChange={(e) => setOverride(e.target.value)} placeholder="Use the tiers" />
            </Field>
            <Field label="Private note" htmlFor="ag-note" hint="Only our team sees this.">
              <Textarea id="ag-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={2} />
            </Field>
            <div className="sm:col-span-2">
              <Button size="sm" variant="secondary" loading={busy === 'save'} onClick={() => send({ discountOverride: override === '' ? null : override, adminNote: note }, 'save')}>Save pricing and note</Button>
            </div>
          </div>

          {asking && (
            <Field label={asking === 'reject' ? 'Why isn’t it approved? (the owner sees this)' : 'Why is it suspended? (the team sees this)'} htmlFor="ag-reason">
              <Textarea id="ag-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={2} autoFocus />
            </Field>
          )}
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {asking ? (
              <>
                <Button variant="danger" loading={busy === asking} disabled={!reason.trim()} onClick={() => send({ action: asking, reason }, asking)}>{asking === 'reject' ? 'Don’t approve' : 'Suspend'}</Button>
                <Button variant="secondary" onClick={() => { setAsking(null); setReason(''); }}>Cancel</Button>
              </>
            ) : (
              <>
                {['pending', 'rejected', 'suspended'].includes(a.status) && (
                  <Button loading={busy === 'approve'} onClick={() => send({ action: 'approve' }, 'approve')}>{a.status === 'suspended' ? 'Reinstate' : 'Approve'}</Button>
                )}
                {a.status === 'pending' && <Button variant="secondary" onClick={() => setAsking('reject')}>Don&rsquo;t approve…</Button>}
                {a.status === 'approved' && <Button variant="secondary" onClick={() => setAsking('suspend')}>Suspend…</Button>}
              </>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
};

const TierDialog = ({ tier, onClose, onSaved }) => {
  const [f, setF] = useState({
    name: tier?.name || '', minSpend: tier ? String(tier.minSpend) : '', percent: tier ? String(tier.percent) : '', active: tier ? tier.active : true,
  });
  const [state, setState] = useState({ busy: false, error: '', field: '' });
  const err = (k) => (state.field === k ? state.error : '');
  const save = async (e) => {
    e?.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      if (tier) await api.put(`/admin/agency-tiers/${tier._id}`, f);
      else await api.post('/admin/agency-tiers', f);
      onSaved();
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not save the tier.', field: d?.field || '' });
    }
  };
  return (
    <Dialog open onClose={onClose} title={tier ? `Edit ${tier.name}` : 'New tier'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={state.busy}>Save</Button></>}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name" htmlFor="t-name" required error={err('name')}>
          <Input id="t-name" value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} maxLength={40} placeholder="Silver" error={err('name')} />
        </Field>
        <Field label={`Paid in the last ${SPEND_WINDOW_DAYS} days, at least`} htmlFor="t-min" required error={err('minSpend')}>
          <Input id="t-min" type="number" min="0" step="1" prefix="$" value={f.minSpend} onChange={(e) => setF((x) => ({ ...x, minSpend: e.target.value }))} error={err('minSpend')} />
        </Field>
        <Field label="Discount on every order (%)" htmlFor="t-pct" required error={err('percent')} hint={`The platform covers it; publishers earn their full price. Max ${MAX_TIER_PERCENT}%.`}>
          <Input id="t-pct" type="number" min="0.5" max={MAX_TIER_PERCENT} step="0.5" value={f.percent} onChange={(e) => setF((x) => ({ ...x, percent: e.target.value }))} error={err('percent')} />
        </Field>
        <Checkbox label="Active" checked={f.active} onChange={(e) => setF((x) => ({ ...x, active: e.target.checked }))} />
        {state.error && !state.field && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
};

const Tiers = () => {
  const [tiers, setTiers] = useState(null);
  const [editing, setEditing] = useState(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    api.get('/admin/agency-tiers').then(({ data }) => setTiers(data.tiers)).catch(() => setTiers([]));
  }, [reload]);
  const toggle = async (t) => {
    try { await api.put(`/admin/agency-tiers/${t._id}`, { active: !t.active }); setReload((r) => r + 1); } catch (err) { window.alert(err.response?.data?.message || 'Could not change the tier.'); }
  };
  const remove = async (t) => {
    if (!window.confirm(`Delete the ${t.name} tier? Orders already placed keep their discount.`)) return;
    try { await api.delete(`/admin/agency-tiers/${t._id}`); setReload((r) => r + 1); } catch (err) { window.alert(err.response?.data?.message || 'Could not delete the tier.'); }
  };
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-2 border-b border-line px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-medium text-ink">Volume pricing tiers</h2>
          <p className="text-[12px] text-ink-faint">An approved agency gets the best tier its team reached in the last {SPEND_WINDOW_DAYS} days. It comes off every order, after any coupon.</p>
        </div>
        <Button size="sm" onClick={() => setEditing('new')}><Plus size={14} /> New tier</Button>
      </div>
      {!tiers ? (
        <div className="p-10 text-center"><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></div>
      ) : tiers.length === 0 ? (
        <p className="p-8 text-center text-[13px] text-ink-faint">No tiers yet, so agencies get no automatic discount. You can still set a fixed rate per agency.</p>
      ) : (
        <ul className="divide-y divide-line">
          {tiers.map((t) => (
            <li key={t._id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13px]">
              <span className="w-28 font-semibold text-ink">{t.name}</span>
              <span className="flex-1 text-ink-soft">{money(t.minSpend)}+ in {SPEND_WINDOW_DAYS} days</span>
              <span className="font-bold tabular-nums text-ink">{t.percent}% off</span>
              {!t.active && <Badge>Off</Badge>}
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing(t)}><Pencil size={14} /> Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => toggle(t)}><Power size={14} /> {t.active ? 'Turn off' : 'Turn on'}</Button>
                <Button size="sm" variant="ghost" onClick={() => remove(t)} aria-label={`Delete ${t.name}`}><Trash2 size={14} /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <TierDialog tier={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setReload((r) => r + 1); }} />}
    </section>
  );
};

const AdminAgencies = () => {
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [reload, setReload] = useState(0);
  const seq = useRef(0);

  // ?open=<id> from a notification opens that agency.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('open');
    if (id && /^[a-f0-9]{24}$/i.test(id)) setOpen(id);
  }, []);

  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(() => {
      const q = new URLSearchParams({ status: tab, page: String(page) });
      if (search.trim()) q.set('search', search.trim());
      api.get(`/admin/agencies?${q}`)
        .then(({ data: d }) => { if (n === seq.current) { setData(d); setError(''); } })
        .catch((err) => { if (n === seq.current) setError(err.response?.data?.message || 'Could not load agencies.'); });
    }, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [tab, search, page, reload]);

  useEffect(() => { setPage(1); }, [tab, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Agencies</h1>
        <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">Agencies and resellers apply here. Approved ones get a team account, client projects, white-label reports and volume pricing.</p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1" role="tablist">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium ${tab === t.key ? 'bg-brand-50 text-brand-800' : 'text-ink-soft hover:bg-line-soft hover:text-ink'}`}>
                {t.label}
                {t.key !== 'all' && data?.counts?.[t.key] > 0 && (
                  <span className={`rounded-full px-1.5 text-[11px] font-semibold ${t.key === 'pending' ? 'bg-amber-500 text-white' : 'bg-line text-ink-soft'}`}>{data.counts[t.key]}</span>
                )}
              </button>
            ))}
          </div>
          <label className="relative lg:w-72">
            <span className="sr-only">Search agencies</span>
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Agency, website or owner…" className="h-9 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-[13px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
          </label>
        </div>
        {error ? (
          <p className="p-12 text-center text-[14px] text-danger">{error}</p>
        ) : !data ? (
          <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
        ) : data.agencies.length === 0 ? (
          <div className="p-16 text-center text-ink-faint">
            <Building2 size={32} className="mx-auto mb-3 opacity-50" strokeWidth={1.5} />
            <p className="text-[14px] font-medium">{tab === 'pending' ? 'No applications waiting.' : 'No agencies here.'}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.agencies.map((a) => (
              <li key={a._id}>
                <button type="button" onClick={() => setOpen(a._id)} className="flex w-full flex-col gap-2 px-4 py-3.5 text-left hover:bg-canvas sm:px-6 md:flex-row md:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <AgencyMark agency={a} size={36} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
                        {a.name}
                        {tab === 'all' && <Badge tone={AGENCY_STATUS_TONE[a.status]}>{AGENCY_STATUS_LABEL[a.status]}</Badge>}
                        {typeof a.discountOverride === 'number' && <Badge tone="brand">{a.discountOverride}% fixed</Badge>}
                      </p>
                      <p className="truncate text-[12px] text-ink-faint">{hostOf(a.website)} · {a.owner?.name} ({a.owner?.email}) · team {a.teamSize} · {a.monthlyVolume}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-[12px] text-ink-soft">
                    <span>{a.memberCount} {a.memberCount === 1 ? 'person' : 'people'}</span>
                    {a.status === 'approved' && <span className="tabular-nums">{money(a.spend)} / {SPEND_WINDOW_DAYS}d</span>}
                    <span>Applied {day(a.appliedAt)}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data && (
          <div className="border-t border-line px-6">
            <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="agencies" />
          </div>
        )}
      </section>

      <Tiers />

      {open && <AgencyDialog id={open} onClose={() => setOpen(null)} onChanged={() => setReload((r) => r + 1)} />}
    </div>
  );
};

export default AdminAgencies;
