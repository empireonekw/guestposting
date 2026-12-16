'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Plus, Trash2, Save, X, Globe } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Flag from '@/components/ui/Flag';
import { Field, Input, Select, Textarea, Checkbox } from '@/components/ui/Field';
import { money } from '@/lib/format';
import {
  TEMPLATES, KIND_INFO, SERVICE_KINDS, MAX_OPTIONS, MAX_FEATURES,
} from '@/data/services';

// Admin: create or edit one service or package (Module 8).

const EMPTY = {
  kind: 'link_package', name: '', slug: '', summary: '', description: '', features: [''],
  options: [{ name: '', quantity: '', price: '', days: '' }],
  criteria: { product: 'guest_post', minDR: '', minTraffic: '', niches: [], countries: [], dofollow: true, pbn: false, articleIncluded: true },
  countries: [], active: false, featured: false, order: 0,
};
const toForm = (s) => ({
  ...EMPTY, ...s,
  description: s.description || '',
  features: s.features?.length ? s.features : [''],
  criteria: { ...EMPTY.criteria, articleIncluded: false, ...s.criteria, niches: s.criteria?.niches || [], countries: s.criteria?.countries || [], minDR: s.criteria?.minDR ?? '', minTraffic: s.criteria?.minTraffic ?? '' },
  countries: s.countries || [],
});
const slugify = (v) => v.toLowerCase().replace(/\+/g, ' plus').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

const Card = ({ title, text, children }) => (
  <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
    <h2 className="text-[15px] font-medium text-ink">{title}</h2>
    {text && <p className="mt-0.5 text-[13px] text-ink-soft">{text}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

// Chosen values as removable chips, plus a list to add from.
const MultiPick = ({ id, values, options, onChange, placeholder, flags }) => {
  const byValue = new Map(options.map((o) => [o.value, o.label]));
  return (
    <div>
      {values.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {values.map((v) => (
            <span key={v} className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-1.5 text-[13px] font-medium text-brand-800">
              {flags && <Flag code={v} name={byValue.get(v)} />}{byValue.get(v) || v}
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${byValue.get(v) || v}`} className="rounded-full p-0.5 hover:bg-brand-100"><X size={13} /></button>
            </span>
          ))}
        </div>
      )}
      <Select id={id} value="" onChange={(e) => { if (e.target.value) onChange([...values, e.target.value]); }}>
        <option value="">{placeholder}</option>
        {options.filter((o) => !values.includes(o.value)).map((o) => <option key={o.value} value={o.value}>{o.indent ? '— ' : ''}{o.label}</option>)}
      </Select>
    </div>
  );
};

const AdminServiceEdit = () => {
  const { id } = useParams();
  const isNew = id === 'new';
  const router = useRouter();
  const [f, setF] = useState(isNew ? EMPTY : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [taxonomy, setTaxonomy] = useState(null);
  const [match, setMatch] = useState(null);
  const [state, setState] = useState({ saving: false, error: '', field: '' });
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    api.get('/taxonomy').then(({ data }) => setTaxonomy(data)).catch(() => {});
    if (isNew) return;
    api.get('/admin/services')
      .then(({ data }) => {
        const s = data.services.find((x) => x._id === id);
        if (s) setF(toForm(s));
        else setLoadError('This service doesn’t exist.');
      })
      .catch(() => setLoadError('Could not load this service.'));
  }, [id, isNew]);

  // How many sites match the package while it is being edited.
  const criteria = f?.kind === 'link_package' ? f.criteria : null;
  const key = criteria ? JSON.stringify(criteria) : '';
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    const t = setTimeout(() => {
      api.post('/admin/services/matching', { criteria: JSON.parse(key) })
        .then(({ data }) => { if (live) setMatch(data); })
        .catch(() => { if (live) setMatch(null); });
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [key]);

  if (loadError) return <p className="p-12 text-center text-[14px] text-ink-soft">{loadError}</p>;
  if (!f) return <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>;

  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setState((s) => ({ ...s, error: '', field: '' })); };
  const setC = (k, v) => set('criteria', { ...f.criteria, [k]: v });
  const setOpt = (i, k, v) => set('options', f.options.map((o, n) => (n === i ? { ...o, [k]: v } : o)));
  const err = (k) => (state.field === k ? state.error : '');
  const changeName = (v) => setF((x) => ({ ...x, name: v, ...(slugTouched ? {} : { slug: slugify(v) }) }));
  const fillFrom = (tk) => {
    const t = TEMPLATES.find((x) => x.key === tk);
    if (!t) return;
    setF(toForm({ ...EMPTY, ...t.values }));
    setSlugTouched(!!t.values.slug);
  };

  const save = async (e) => {
    e.preventDefault();
    setState({ saving: true, error: '', field: '' });
    const body = {
      ...f,
      features: f.features.map((x) => x.trim()).filter(Boolean),
      options: f.options.map(({ _id, name, quantity, price, days }) => ({ _id, name, quantity, price, days })),
      criteria: f.kind === 'link_package' ? f.criteria : undefined,
    };
    try {
      if (isNew) await api.post('/admin/services', body);
      else await api.put(`/admin/services/${id}`, body);
      router.push('/admin/services');
    } catch (error) {
      const d = error.response?.data;
      setState({ saving: false, error: d?.message || 'Could not save. Please try again.', field: d?.field || '' });
      if (d?.field) document.getElementById(`se-${d.field}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const info = KIND_INFO[f.kind];
  const isPackage = f.kind === 'link_package';
  const nicheOptions = (taxonomy?.niches || []).flatMap((n) => [{ value: n.slug, label: n.name }, ...n.children.map((c) => ({ value: c.slug, label: c.name, indent: true }))]);
  const countryOptions = (taxonomy?.countries || []).map((c) => ({ value: c.code, label: c.name }));
  const shown = ['name', 'slug', 'summary', 'description', 'options', 'features', 'countries', 'niches', 'criteriaCountries', 'minDR', 'minTraffic'];

  return (
    <form onSubmit={save} noValidate className="mx-auto max-w-4xl space-y-5 pb-24">
      <Link href="/admin/services" className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-soft hover:text-ink"><ArrowLeft size={16} /> Services &amp; packages</Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-2xl font-medium tracking-tight text-ink">{isNew ? 'New service or package' : `Edit ${f.name}`}</h1>
        {isNew && (
          <label className="text-[13px] text-ink-soft">Start from{' '}
            <select defaultValue="" onChange={(e) => fillFrom(e.target.value)} className="ml-1 h-9 cursor-pointer rounded-lg border border-line bg-surface px-2 text-[13px] text-ink outline-none focus:border-brand-500">
              <option value="">a template…</option>
              {TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </label>
        )}
      </div>

      <Card title="What it is">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" htmlFor="se-kind" hint={isNew ? info.text : 'The type can’t be changed later.'}>
            <Select id="se-kind" value={f.kind} disabled={!isNew} onChange={(e) => set('kind', e.target.value)}>{SERVICE_KINDS.map((k) => <option key={k} value={k}>{KIND_INFO[k].label}</option>)}</Select>
          </Field>
          <Field label="Name" required htmlFor="se-name" error={err('name')}><Input id="se-name" value={f.name} onChange={(e) => changeName(e.target.value)} maxLength={100} error={err('name')} /></Field>
          <Field label="Web address" required htmlFor="se-slug" error={err('slug')} hint={`/packages/${f.slug || '…'}`}><Input id="se-slug" value={f.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value); }} maxLength={80} error={err('slug')} /></Field>
          <Field label="Position" htmlFor="se-order" hint="Lower numbers come first"><Input id="se-order" type="number" min="0" value={f.order} onChange={(e) => set('order', e.target.value)} /></Field>
          <Field label="Short text" required htmlFor="se-summary" error={err('summary')} hint="Shown on the card and in Google" className="sm:col-span-2"><Textarea id="se-summary" value={f.summary} onChange={(e) => set('summary', e.target.value)} maxLength={240} className="min-h-16" error={err('summary')} /></Field>
          <Field label="Description" htmlFor="se-description" error={err('description')} hint="Optional, shown on its page" className="sm:col-span-2"><Textarea id="se-description" value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} className="min-h-32" /></Field>
        </div>
      </Card>

      {isPackage && (
        <Card title="Which websites count" text="Only sites that match can be used when our team fills the order.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="What buyers get" htmlFor="se-product"><Select id="se-product" value={f.criteria.product} onChange={(e) => setC('product', e.target.value)}><option value="guest_post">Guest posts</option><option value="link_insertion">Link insertions (niche edits)</option></Select></Field>
            <Field label="Minimum Ahrefs DR" htmlFor="se-minDR" error={err('minDR')}><Input id="se-minDR" type="number" min="0" max="100" value={f.criteria.minDR} onChange={(e) => setC('minDR', e.target.value)} placeholder="No minimum" error={err('minDR')} /></Field>
            <Field label="Minimum monthly visitors" htmlFor="se-minTraffic" error={err('minTraffic')}><Input id="se-minTraffic" type="number" min="0" value={f.criteria.minTraffic} onChange={(e) => setC('minTraffic', e.target.value)} placeholder="No minimum" error={err('minTraffic')} /></Field>
            <Field label="Niches" htmlFor="se-niches" error={err('niches')} hint="Empty = any topic"><MultiPick id="se-niches" values={f.criteria.niches} options={nicheOptions} onChange={(v) => setC('niches', v)} placeholder="Add a niche…" /></Field>
            <Field label="Countries of the websites" htmlFor="se-criteriaCountries" error={err('criteriaCountries')} hint="Empty = any country" className="sm:col-span-2"><MultiPick id="se-criteriaCountries" values={f.criteria.countries} options={countryOptions} onChange={(v) => setC('countries', v)} placeholder="Add a country…" flags /></Field>
            <Checkbox label="Dofollow links only" checked={f.criteria.dofollow} onChange={(e) => setC('dofollow', e.target.checked)} />
            <Checkbox label="PBN sites only" description="Only websites marked as part of a private blog network." checked={!!f.criteria.pbn} onChange={(e) => setC('pbn', e.target.checked)} />
            {f.criteria.product === 'guest_post' && <Checkbox label="The article is included" checked={f.criteria.articleIncluded} onChange={(e) => setC('articleIncluded', e.target.checked)} />}
          </div>
          {match && (
            <p className={`mt-4 flex flex-wrap items-center gap-1.5 rounded-xl p-3 text-[13px] ${match.sites ? 'bg-canvas text-ink-soft' : 'bg-amber-50 text-amber-800'}`}>
              <Globe size={14} /> {match.sites
                ? <span><strong className="text-ink">{match.sites}</strong> website{match.sites === 1 ? '' : 's'} match today. Their prices: {money(match.cheapest)} to {money(match.dearest)}, middle {money(match.middle)}. Set your price per link above that.</span>
                : 'No website matches today.'}
            </p>
          )}
        </Card>
      )}

      {!isPackage && (
        <Card title="Countries" text={f.kind === 'citations' ? 'The buyer chooses one of these. Each gets its own page.' : 'Optional. If you add some, the buyer chooses one.'}>
          <Field error={err('countries')} htmlFor="se-countries"><MultiPick id="se-countries" values={f.countries} options={countryOptions} onChange={(v) => set('countries', v)} placeholder="Add a country…" flags /></Field>
        </Card>
      )}

      <Card title="Sizes and prices" text={`Buyers choose one. Quantity is the number of ${info.units}.`}>
        <div id="se-options" className="space-y-3">
          {f.options.map((o, i) => {
            const each = Number(o.price) > 0 && Number(o.quantity) > 0 ? Number(o.price) / Number(o.quantity) : 0;
            return (
              <div key={o._id || i} className="grid grid-cols-2 gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1.5fr_1fr_1fr_1fr_auto] sm:items-end">
                <Field label="Name" htmlFor={`o-n-${i}`} className="col-span-2 sm:col-span-1"><Input id={`o-n-${i}`} value={o.name} onChange={(e) => setOpt(i, 'name', e.target.value)} maxLength={60} placeholder={`e.g. 10 ${info.units}`} /></Field>
                <Field label="Quantity" htmlFor={`o-q-${i}`}><Input id={`o-q-${i}`} type="number" min="1" value={o.quantity} onChange={(e) => setOpt(i, 'quantity', e.target.value)} /></Field>
                <Field label="Price" htmlFor={`o-p-${i}`}><Input id={`o-p-${i}`} type="number" min="1" step="0.01" prefix="$" value={o.price} onChange={(e) => setOpt(i, 'price', e.target.value)} /></Field>
                <Field label="Days" htmlFor={`o-d-${i}`}><Input id={`o-d-${i}`} type="number" min="1" value={o.days} onChange={(e) => setOpt(i, 'days', e.target.value)} /></Field>
                <button type="button" onClick={() => set('options', f.options.filter((_, n) => n !== i))} disabled={f.options.length === 1} aria-label="Remove this size" className="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-faint hover:text-danger disabled:opacity-40"><Trash2 size={15} /></button>
                {each > 0 && <p className="col-span-2 text-[12px] text-ink-faint sm:col-span-5">{money(Math.round(each * 100) / 100)} per {info.unit}{isPackage && match?.middle ? `; the middle site costs ${money(match.middle)}` : ''}{isPackage && match?.middle > each ? <span className="font-medium text-amber-700"> (you would lose money)</span> : ''}</p>}
              </div>
            );
          })}
          {err('options') && <p className="text-[12px] font-medium text-danger">{err('options')}</p>}
          {f.options.length < MAX_OPTIONS && <Button size="sm" variant="secondary" onClick={() => set('options', [...f.options, { name: '', quantity: '', price: '', days: '' }])}><Plus size={14} /> Add a size</Button>}
        </div>
      </Card>

      <Card title="What’s included" text="Short points, shown with a tick. Only promise what we really deliver.">
        <div id="se-features" className="space-y-2">
          {f.features.map((x, i) => (
            <div key={i} className="flex gap-2">
              <Input value={x} onChange={(e) => set('features', f.features.map((v, n) => (n === i ? e.target.value : v)))} maxLength={160} aria-label={`Point ${i + 1}`} />
              <button type="button" onClick={() => set('features', f.features.filter((_, n) => n !== i))} aria-label={`Remove point ${i + 1}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line text-ink-faint hover:text-danger"><Trash2 size={15} /></button>
            </div>
          ))}
          {err('features') && <p className="text-[12px] font-medium text-danger">{err('features')}</p>}
          {f.features.length < MAX_FEATURES && <Button size="sm" variant="secondary" onClick={() => set('features', [...f.features, ''])}><Plus size={14} /> Add a point</Button>}
        </div>
      </Card>

      <Card title="Selling">
        <div className="space-y-3">
          <Checkbox label="On sale" description="Buyers can see and order it. Leave off while you are still writing it." checked={f.active} onChange={(e) => set('active', e.target.checked)} />
          <Checkbox label="Mark as popular" description="Shown first, with a Popular mark." checked={f.featured} onChange={(e) => set('featured', e.target.checked)} />
        </div>
      </Card>

      {state.error && !shown.includes(state.field) && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <Button href="/admin/services" variant="secondary">Cancel</Button>
        <Button type="submit" loading={state.saving}><Save size={16} /> Save</Button>
      </div>
    </form>
  );
};

export default AdminServiceEdit;
