'use client';

import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, RotateCcw, Users } from 'lucide-react';
import api from '@/lib/api';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { Field, Input, Checkbox } from '@/components/ui/Field';
import { badgeIcon } from '@/components/seller/SellerBadges';

// Admin -> Seller badges (Module 7): the rules sellers must meet for each one.

const toForm = (b, fields) => ({
  name: b.name,
  description: b.description || '',
  enabled: b.enabled,
  rules: Object.fromEntries(fields.map((f) => [f.key, b.rules?.[f.key] ?? ''])),
});

const BadgeEditor = ({ badge, fields, onSaved }) => {
  const [f, setF] = useState(() => toForm(badge, fields));
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState(null);
  const [saved, setSaved] = useState('');
  const Icon = badgeIcon(badge.key);
  const setRule = (k, v) => { setF((x) => ({ ...x, rules: { ...x.rules, [k]: v } })); setPreview(null); setSaved(''); setErrors({}); };

  const call = async (kind, request, then) => {
    setBusy(kind);
    setErrors({});
    setSaved('');
    try {
      const { data } = await request();
      then(data);
    } catch (err) {
      const d = err.response?.data;
      setErrors({ [d?.field || 'form']: d?.message || 'That didn’t work. Please try again.' });
    } finally {
      setBusy('');
    }
  };
  const look = () => call('preview', () => api.post(`/admin/badges/${badge.key}/preview`, { rules: f.rules }), setPreview);
  const save = (e) => {
    e.preventDefault();
    call('save', () => api.put(`/admin/badges/${badge.key}`, f), (d) => {
      setSaved(`Saved. ${d.changed} seller${d.changed === 1 ? '' : 's'} gained or lost it.`);
      onSaved();
    });
  };
  const reset = () => { setF(toForm({ ...badge.defaults, enabled: f.enabled }, fields)); setPreview(null); setSaved(''); setErrors({}); };
  const known = new Set(['name', 'description', ...fields.map((x) => x.key)]);
  const other = Object.entries(errors).find(([k]) => !known.has(k))?.[1];

  return (
    <form onSubmit={save} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-full ${f.enabled ? 'bg-brand-600 text-on-brand' : 'bg-line-soft text-ink-faint'}`}><Icon size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold text-ink">{badge.name} {!badge.enabled && <Badge>Off</Badge>}</p>
          <p className="flex items-center gap-1 text-[12px] text-ink-faint"><Users size={12} /> {badge.holders} seller{badge.holders === 1 ? ' has' : 's have'} it</p>
        </div>
        <Checkbox label="On" checked={f.enabled} onChange={(e) => { setF((x) => ({ ...x, enabled: e.target.checked })); setSaved(''); }} />
      </div>
      <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
        <Field label="Name" htmlFor={`${badge.key}-name`} error={errors.name}><Input id={`${badge.key}-name`} value={f.name} maxLength={40} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} error={errors.name} /></Field>
        <Field label="What buyers read" htmlFor={`${badge.key}-desc`} error={errors.description}><Input id={`${badge.key}-desc`} value={f.description} maxLength={160} onChange={(e) => setF((x) => ({ ...x, description: e.target.value }))} error={errors.description} /></Field>
      </div>
      <p className="mb-2 mt-5 text-[13px] font-medium text-ink">A seller needs all of these <span className="font-normal text-ink-faint">(empty = not a rule)</span></p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((r) => (
          <Field key={r.key} label={`${r.label}${r.unit ? ` (${r.unit.trim()})` : ''}`} htmlFor={`${badge.key}-${r.key}`} hint={r.dir === 'min' ? 'At least' : 'At most'} error={errors[r.key]}>
            <Input id={`${badge.key}-${r.key}`} type="number" min="0" max={r.max} step={r.integer ? 1 : 0.1} value={f.rules[r.key]} onChange={(e) => setRule(r.key, e.target.value)} error={errors[r.key]} />
          </Field>
        ))}
      </div>
      {other && <p className="mt-3 text-[13px] font-medium text-danger">{other}</p>}
      {preview && (
        <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-[13px] text-ink-soft">
          With these rules <strong className="text-ink">{preview.count}</strong> of {preview.of} sellers would have it{preview.names.length ? `: ${preview.names.join(', ')}${preview.count > preview.names.length ? '…' : ''}` : '.'}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        {saved && <span role="status" className="mr-auto text-[13px] font-medium text-emerald-700">{saved}</span>}
        <Button variant="ghost" size="sm" onClick={reset}><RotateCcw size={14} /> Starting values</Button>
        <Button variant="secondary" size="sm" onClick={look} loading={busy === 'preview'}>Who would have it?</Button>
        <Button type="submit" size="sm" loading={busy === 'save'}>Save</Button>
      </div>
    </form>
  );
};

const AdminBadges = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [note, setNote] = useState('');

  const load = () => api.get('/admin/badges')
    .then(({ data: d }) => { setData(d); setError(''); })
    .catch((err) => setError(err.response?.data?.message || 'Could not load the badges.'));
  useEffect(() => { load(); }, []);

  const refresh = async () => {
    setRefreshing(true);
    setNote('');
    try {
      const { data: d } = await api.post('/admin/badges/refresh');
      setNote(d.message);
      await load();
    } catch (err) {
      setNote(err.response?.data?.message || 'That didn’t work.');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl pb-20">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Seller badges</h1>
          <p className="mt-1 max-w-2xl text-[14px] text-ink-soft">
            Sellers get and lose badges automatically from their real numbers, updated every 6 hours and after each order or review.
            {data ? ` Percentages and averages need at least ${data.minSample} to go by; delivery and replies cover ${data.windowDays} days.` : ''}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {note && <span role="status" className="text-[13px] text-ink-soft">{note}</span>}
          <Button variant="secondary" onClick={refresh} loading={refreshing}><RefreshCw size={15} /> Update now</Button>
        </div>
      </div>
      {error && <p className="rounded-xl bg-red-50 p-4 text-[14px] text-red-800">{error}</p>}
      {!data && !error && <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>}
      {data && <div className="space-y-4">{data.badges.map((b) => <BadgeEditor key={b.key} badge={b} fields={data.fields} onSaved={load} />)}</div>}
    </div>
  );
};

export default AdminBadges;
