'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Field, Input, Textarea } from '@/components/ui/Field';
import ArticleEditor from '@/components/editor/ArticleEditor';
import { BRIEF_FIELDS, fieldShown } from '@/data/services';

// What the buyer fills in for a package or service (Module 8): on the order
// form, and again when our team asks for more. The server checks the same
// fields (BRIEF_FIELDS in data/services.js).

const One = ({ field, values, errors, set }) => {
  const id = `sf-${field.key}`;
  const value = values[field.key] || '';
  const error = errors[field.key];
  if (field.type === 'choice') {
    return (
      <fieldset className="sm:col-span-2" id={id}>
        <legend className="text-[13px] font-medium text-ink">{field.label}{field.required && <span className="text-danger"> *</span>}</legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
          {field.choices.map(([v, label]) => (
            <label key={v} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-[14px] font-medium text-ink ${value === v ? 'border-brand-500 bg-brand-50' : 'border-line hover:bg-canvas'}`}>
              <input type="radio" name={id} checked={value === v} onChange={() => set(field.key, v)} className="accent-brand-600" /> {label}
            </label>
          ))}
        </div>
        {error && <p className="mt-1 text-[12px] font-medium text-danger">{error}</p>}
      </fieldset>
    );
  }
  const wide = field.type === 'textarea' || field.type === 'article';
  return (
    <Field label={field.label} required={field.required} htmlFor={id} hint={field.hint} error={error} className={wide ? 'sm:col-span-2' : ''}>
      {field.type === 'article' ? (
        <ArticleEditor id={id} value={value} onChange={(html) => set(field.key, html)} placeholder="Paste or write the press release here…" error={error} />
      ) : field.type === 'textarea' ? (
        <Textarea id={id} value={value} onChange={(e) => set(field.key, e.target.value)} maxLength={field.max} placeholder={field.placeholder} error={error} />
      ) : (
        <Input id={id} type={field.type === 'email' ? 'email' : 'text'} value={value} onChange={(e) => set(field.key, e.target.value)} maxLength={field.max} placeholder={field.placeholder || (field.type === 'url' ? 'https://' : undefined)} error={error} />
      )}
    </Field>
  );
};

// Where the links of a package point: one row per page.
const Targets = ({ targets, setTargets, max, error }) => {
  const change = (i, k, v) => setTargets(targets.map((t, n) => (n === i ? { ...t, [k]: v } : t)));
  return (
    <fieldset id="sf-targets">
      <legend className="text-[13px] font-medium text-ink">Where should your links point? <span className="text-danger">*</span></legend>
      <p className="text-[12px] text-ink-faint">One row per page. With fewer pages than links, our team spreads the links over them.</p>
      <ul className="mt-2 space-y-2">
        {targets.map((t, i) => (
          <li key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input value={t.url} onChange={(e) => change(i, 'url', e.target.value)} placeholder="https://yoursite.com/page" aria-label={`Target URL ${i + 1}`} />
            <Input value={t.anchor} onChange={(e) => change(i, 'anchor', e.target.value)} placeholder="Anchor text" maxLength={200} aria-label={`Anchor text ${i + 1}`} />
            <button type="button" onClick={() => setTargets(targets.filter((_, n) => n !== i))} disabled={targets.length === 1} aria-label={`Remove row ${i + 1}`} className="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-faint hover:text-danger disabled:opacity-40"><Trash2 size={15} /></button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-1 text-[12px] font-medium text-danger">{error}</p>}
      {targets.length < max && (
        <button type="button" onClick={() => setTargets([...targets, { url: '', anchor: '' }])} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:underline"><Plus size={14} /> Add another page</button>
      )}
    </fieldset>
  );
};

const BriefFields = ({ kind, values, set, errors, targets, setTargets, max }) => (
  <div className="space-y-5">
    {kind === 'link_package' && <Targets targets={targets} setTargets={setTargets} max={max} error={errors.targets} />}
    <div className="grid gap-4 sm:grid-cols-2">
      {BRIEF_FIELDS[kind].filter((f) => fieldShown(f, values)).map((f) => <One key={f.key} field={f} values={values} errors={errors} set={set} />)}
    </div>
  </div>
);

// Quick checks before sending; the server has the final say.
export const checkBrief = (kind, values, targets) => {
  const errors = {};
  BRIEF_FIELDS[kind].forEach((f) => {
    if (!fieldShown(f, values)) return;
    const text = String(values[f.key] || '').trim();
    if (f.required && !text) errors[f.key] = f.type === 'choice' ? 'Choose one.' : 'Please fill this in.';
    else if (f.min && text && text.length < f.min) errors[f.key] = `Please write at least ${f.min} characters.`;
  });
  if (kind === 'link_package') {
    const rows = targets.filter((t) => t.url.trim() || t.anchor.trim());
    if (!rows.length) errors.targets = 'Add at least one page for your links to point to.';
    else if (rows.some((t) => !t.url.trim() || !t.anchor.trim())) errors.targets = 'Each row needs a page and an anchor text.';
  }
  return errors;
};

// Scrolls to the first field with a problem.
export const showFirst = (errors) => {
  const key = Object.keys(errors)[0];
  if (key) document.getElementById(`sf-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

export default BriefFields;
