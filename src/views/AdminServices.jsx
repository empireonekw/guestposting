'use client';

import { useEffect, useState } from 'react';
import {
  Loader2, Plus, Pencil, Power, Trash2, ExternalLink, AlertTriangle, Boxes, Users, Mail,
} from 'lucide-react';
import api from '@/lib/api';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import Flag from '@/components/ui/Flag';
import { Field, Input, Textarea, Checkbox } from '@/components/ui/Field';
import { criteriaText } from '@/components/service/ServiceParts';
import { money } from '@/lib/format';
import { KIND_INFO, SERVICE_KINDS } from '@/data/services';

// Admin → Services & packages (Module 8): what is on sale, and the partners
// who deliver some of it.

const PartnerDialog = ({ partner, onClose, onSaved }) => {
  const [f, setF] = useState(partner
    ? { name: partner.name, contactName: partner.contactName || '', email: partner.email || '', kinds: partner.kinds || [], notes: partner.notes || '', active: partner.active !== false }
    : { name: '', contactName: '', email: '', kinds: [], notes: '', active: true });
  const [state, setState] = useState({ loading: false, error: '', field: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const err = (k) => (state.field === k ? state.error : '');
  const save = async (e) => {
    e?.preventDefault();
    setState({ loading: true, error: '', field: '' });
    try {
      if (partner) await api.put(`/admin/partners/${partner._id}`, f);
      else await api.post('/admin/partners', f);
      onSaved();
    } catch (error) {
      const d = error.response?.data;
      setState({ loading: false, error: d?.message || 'Could not save the partner.', field: d?.field || '' });
    }
  };
  return (
    <Dialog open onClose={onClose} title={partner ? 'Edit partner' : 'New partner'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={state.loading}>Save</Button></>}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Name" required htmlFor="p-n" error={err('name')}><Input id="p-n" value={f.name} onChange={set('name')} maxLength={100} error={err('name')} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Contact person" htmlFor="p-c"><Input id="p-c" value={f.contactName} onChange={set('contactName')} maxLength={100} /></Field>
          <Field label="Email" htmlFor="p-e" error={err('email')} hint="Briefs are sent here"><Input id="p-e" type="email" value={f.email} onChange={set('email')} error={err('email')} /></Field>
        </div>
        <fieldset>
          <legend className="text-[13px] font-medium text-ink">What they do</legend>
          <div className="mt-1.5 space-y-1.5">
            {SERVICE_KINDS.map((k) => <Checkbox key={k} label={KIND_INFO[k].plural} checked={f.kinds.includes(k)} onChange={(e) => setF((x) => ({ ...x, kinds: e.target.checked ? [...x.kinds, k] : x.kinds.filter((v) => v !== k) }))} />)}
          </div>
        </fieldset>
        <Field label="Notes" htmlFor="p-no" hint="Prices, how to reach them… Only our team sees this."><Textarea id="p-no" value={f.notes} onChange={set('notes')} maxLength={2000} /></Field>
        <Checkbox label="Active" description="Turn off to stop assigning new work to them." checked={f.active} onChange={set('active')} />
        {state.error && !state.field && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
      </form>
    </Dialog>
  );
};

const AdminServices = () => {
  const [tab, setTab] = useState('services');
  const [data, setData] = useState(null);
  const [taxonomy, setTaxonomy] = useState(null);
  const [error, setError] = useState('');
  const [partner, setPartner] = useState(null);
  const [busy, setBusy] = useState('');

  const load = () => api.get('/admin/services')
    .then(({ data: d }) => { setData(d); setError(''); })
    .catch((err) => setError(err.response?.data?.message || 'Could not load services.'));
  useEffect(() => {
    load();
    api.get('/taxonomy').then(({ data: d }) => setTaxonomy(d)).catch(() => {});
  }, []);

  const change = async (s, fn) => {
    setBusy(s._id);
    try {
      await fn();
      await load();
    } catch (err) {
      window.alert(err.response?.data?.message || 'That didn’t work. Please try again.');
    } finally {
      setBusy('');
    }
  };
  const toggle = (s) => change(s, () => api.put(`/admin/services/${s._id}`, { active: !s.active }));
  const remove = (s) => { if (window.confirm(`Delete “${s.name}”? This cannot be undone.`)) change(s, () => api.delete(`/admin/services/${s._id}`)); };

  const groups = SERVICE_KINDS.map((k) => [k, (data?.services || []).filter((s) => s.kind === k)]);

  return (
    <div className="mx-auto max-w-7xl pb-20">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Services &amp; packages</h1>
          <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">What our team sells and delivers itself or through partners. Guest posts and link insertions on single websites are sold from the listings.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button href="/admin/service-orders" variant="secondary">Orders</Button>
          {tab === 'services' ? <Button href="/admin/services/new"><Plus size={16} /> New</Button> : <Button onClick={() => setPartner('new')}><Plus size={16} /> New partner</Button>}
        </div>
      </div>

      <div className="mb-4 inline-flex rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-card)]" role="tablist">
        {[['services', 'Services & packages', data?.services?.length], ['partners', 'Partners', data?.partners?.length]].map(([v, label, n]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`rounded-lg px-4 py-1.5 text-[13px] font-semibold ${tab === v ? 'bg-brand-600 text-on-brand' : 'text-ink-soft hover:text-ink'}`}>{label}{n !== undefined ? ` (${n})` : ''}</button>
        ))}
      </div>

      {error ? (
        <p className="rounded-2xl border border-line bg-surface p-12 text-center text-[14px] text-danger">{error}</p>
      ) : !data ? (
        <div className="rounded-2xl border border-line bg-surface p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
      ) : tab === 'services' ? (
        data.services.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-16 text-center shadow-[var(--shadow-card)]">
            <Boxes size={32} className="mx-auto mb-3 text-ink-faint opacity-60" strokeWidth={1.5} />
            <p className="text-[15px] font-semibold text-ink">Nothing on sale yet</p>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-soft">Start from a ready-made DR 50+, 60+, 70+, niche bundle, press release or citations template, add your prices and turn it on.</p>
            <Button href="/admin/services/new" className="mt-4"><Plus size={16} /> Create the first one</Button>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.filter(([, list]) => list.length).map(([kind, list]) => (
              <section key={kind} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
                <h2 className="border-b border-line px-4 py-3 text-[14px] font-semibold text-ink sm:px-6">{KIND_INFO[kind].plural}</h2>
                <ul className="divide-y divide-line">
                  {list.map((s) => {
                    const biggest = Math.max(...s.options.map((o) => o.quantity));
                    return (
                      <li key={s._id} className={`flex flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center ${busy === s._id ? 'opacity-60' : ''}`}>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[14px] font-semibold text-ink">{s.name}</span>
                            <Badge tone={s.active ? 'success' : 'neutral'}>{s.active ? 'On sale' : 'Off'}</Badge>
                            {s.featured && <Badge tone="brand">Popular</Badge>}
                          </div>
                          <p className="mt-1 text-[12px] text-ink-faint">
                            {s.options.map((o) => `${o.name} ${money(o.price)}`).join(' · ')}
                          </p>
                          {kind === 'link_package' && (
                            <p className="mt-1 flex flex-wrap items-center gap-1 text-[12px] text-ink-soft">
                              {criteriaText(s.criteria, taxonomy).join(' · ')} ·
                              <span className={s.matching < biggest ? 'inline-flex items-center gap-1 font-medium text-amber-700' : ''}>
                                {s.matching < biggest && <AlertTriangle size={12} />}{s.matching} matching site{s.matching === 1 ? '' : 's'}{s.matching < biggest ? ` for a ${biggest}-link size` : ''}
                              </span>
                            </p>
                          )}
                          {s.countries?.length > 0 && <p className="mt-1 flex flex-wrap gap-1.5">{s.countries.slice(0, 20).map((c) => <Flag key={c} code={c} name={taxonomy?.countries?.find((x) => x.code === c)?.name} />)}{s.countries.length > 20 && <span className="text-[12px] text-ink-faint">+{s.countries.length - 20}</span>}</p>}
                        </div>
                        <p className="text-[13px] tabular-nums text-ink-soft">{s.orders} order{s.orders === 1 ? '' : 's'}{s.openOrders ? `, ${s.openOrders} open` : ''} · {money(s.sales)}</p>
                        <div className="flex flex-wrap items-center gap-1">
                          {s.active && <Button size="sm" variant="ghost" href={`/packages/${s.slug}`} target="_blank"><ExternalLink size={14} /> View</Button>}
                          <Button size="sm" variant="ghost" href={`/admin/services/${s._id}`}><Pencil size={14} /> Edit</Button>
                          <Button size="sm" variant="ghost" onClick={() => toggle(s)} disabled={busy === s._id}><Power size={14} /> {s.active ? 'Turn off' : 'Turn on'}</Button>
                          {s.orders === 0 && <Button size="sm" variant="ghost" onClick={() => remove(s)} disabled={busy === s._id} aria-label={`Delete ${s.name}`} title="Delete"><Trash2 size={14} /></Button>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : data.partners.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-16 text-center shadow-[var(--shadow-card)]">
          <Users size={32} className="mx-auto mb-3 text-ink-faint opacity-60" strokeWidth={1.5} />
          <p className="text-[15px] font-semibold text-ink">No partners yet</p>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-soft">Add the citation builders and press release services you work with, then assign orders to them.</p>
          <Button className="mt-4" onClick={() => setPartner('new')}><Plus size={16} /> Add a partner</Button>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          {data.partners.map((p) => (
            <li key={p._id} className="flex flex-col gap-2 px-4 py-4 sm:px-6 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-ink">{p.name}{!p.active && <Badge>Off</Badge>}{p.kinds.map((k) => <Badge key={k} tone="brand">{KIND_INFO[k].label}</Badge>)}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12px] text-ink-faint">{p.contactName}{p.email && <><Mail size={12} /> {p.email}</>}</p>
                {p.notes && <p className="mt-0.5 truncate text-[12px] text-ink-soft">{p.notes}</p>}
              </div>
              <p className="text-[13px] tabular-nums text-ink-soft">{p.orders} order{p.orders === 1 ? '' : 's'}{p.openOrders ? `, ${p.openOrders} open` : ''} · {money(p.cost)} cost</p>
              <Button size="sm" variant="ghost" onClick={() => setPartner(p)}><Pencil size={14} /> Edit</Button>
            </li>
          ))}
        </ul>
      )}

      {partner && <PartnerDialog partner={partner === 'new' ? null : partner} onClose={() => setPartner(null)} onSaved={() => { setPartner(null); load(); }} />}
    </div>
  );
};

export default AdminServices;
