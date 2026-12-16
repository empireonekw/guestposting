'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet, RefreshCw, Search, CheckCircle2, AlertCircle, X, ExternalLink } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Field, Input } from '@/components/ui/Field';

// Admin → Sheet import: add our own websites from the Google Sheet. "Check
// sheet" shows what would change; "Import now" adds new rows and updates
// DR, DA, spam score and niches of sites imported before.

const errorOf = (err, fallback) => err.response?.data?.message || fallback;
const FIELD_LABEL = { dr: 'DR', da: 'DA', spamScore: 'spam score', niches: 'niches', price: 'price' };
const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString() : '–');
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

const Stat = ({ label, value, tone = '' }) => (
  <div className="rounded-xl border border-line bg-surface px-4 py-3">
    <p className="text-[12px] text-ink-faint">{label}</p>
    <p className={`mt-0.5 text-xl font-semibold tabular-nums ${tone}`}>{fmt(value)}</p>
  </div>
);

const Section = ({ title, hint, children }) => (
  <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
    <div className="border-b border-line-soft px-5 py-3">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {hint && <p className="text-[12px] text-ink-faint">{hint}</p>}
    </div>
    <div className="max-h-[420px] overflow-auto">{children}</div>
  </section>
);

const AdminSheetImport = () => {
  const [settings, setSettings] = useState(null);
  const [url, setUrl] = useState('');
  const [price, setPrice] = useState('');
  const [priceAll, setPriceAll] = useState(false);
  const [busy, setBusy] = useState(null);
  const [alert, setAlert] = useState(null);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);

  const load = async () => {
    try {
      const { data } = await api.get('/admin/sheet-import');
      setSettings(data);
      setUrl((u) => u || data.url || '');
      setPrice((p) => p || (data.price ? String(data.price) : ''));
      if (data.priceAll) setPriceAll(true);
    } catch (err) {
      setAlert({ type: 'error', message: errorOf(err, 'Could not load the sheet settings.') });
    }
  };
  useEffect(() => { load(); }, []);

  const run = async (action) => {
    setBusy(action);
    setAlert(null);
    setErrors({});
    try {
      const { data } = await api.post('/admin/sheet-import', { url, price, priceAll, action }, { timeout: 180000 });
      if (action === 'save') {
        setAlert({ type: 'success', message: 'Saved.' });
      } else {
        setResult(data);
        const s = data.summary;
        setAlert({
          type: 'success',
          message: action === 'import'
            ? `Done: ${fmt(s.added)} new site(s) added, ${fmt(s.updated)} updated, ${fmt(s.unchanged)} unchanged, ${fmt(s.skipped)} skipped.`
            : `Checked ${fmt(s.rows)} rows: ${fmt(s.added)} new, ${fmt(s.updated)} to update, ${fmt(s.unchanged)} unchanged, ${fmt(s.skipped)} skipped. Nothing saved yet.${s.needPrice ? ` Enter a price for new sites before importing.` : ''}`,
        });
      }
      await load();
    } catch (err) {
      const field = err.response?.data?.field;
      const message = errorOf(err, 'Something went wrong. Try again.');
      if (field) setErrors({ [field]: message });
      setAlert({ type: 'error', message });
    } finally {
      setBusy(null);
    }
  };

  const last = settings?.lastRun;
  const s = result?.summary;

  return (
    <div className="mx-auto max-w-5xl pb-20">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-medium tracking-tight text-ink"><FileSpreadsheet size={22} /> Sheet import</h1>
        <p className="mt-1 text-[14px] text-ink-soft">
          Adds our own websites from the Google Sheet. New domains go live straight away under your account; sites added before get the sheet’s latest
          DR, DA, spam score and niches. Only Domain, Niche Categories, DR, DA and Spam Score are used; the indexing columns are ignored.
        </p>
      </div>

      {alert && (
        <div role="status" className={`mb-5 flex items-start gap-3 rounded-xl border p-4 ${alert.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {alert.type === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" /> : <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />}
          <p className="flex-1 text-[13px] font-medium">{alert.message}</p>
          <button type="button" onClick={() => setAlert(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100"><X size={16} /></button>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <Field label="Google Sheet link" htmlFor="sheet-url" error={errors.url} hint="The sheet must be shared as “Anyone with the link can view”. The tab in the link is the one imported.">
            <Input id="sheet-url" value={url} onChange={(e) => setUrl(e.target.value)} error={errors.url} placeholder="https://docs.google.com/spreadsheets/d/…" />
          </Field>
          <Field label="Guest post price ($)" htmlFor="sheet-price" required error={errors.price} hint="Your sheet has no prices, so every new site gets this price. A Price column in the sheet wins.">
            <Input id="sheet-price" type="number" min="1" prefix="$" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.price} placeholder="e.g. 50" />
          </Field>
        </div>
        <label className="mt-4 flex items-start gap-2 text-[13px] text-ink">
          <input type="checkbox" checked={priceAll} onChange={(e) => setPriceAll(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
          <span>
            Also set this price on all sites imported before
            <span className="block text-[12px] text-ink-faint">Leave it off to keep prices you changed by hand on single sites.</span>
          </span>
        </label>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button onClick={() => run('import')} loading={busy === 'import'} disabled={!!busy}>
            {busy !== 'import' && <RefreshCw size={16} />} Import now
          </Button>
          <Button variant="secondary" onClick={() => run('check')} loading={busy === 'check'} disabled={!!busy}>
            {busy !== 'check' && <Search size={16} />} Check sheet first
          </Button>
          <Button variant="ghost" onClick={() => run('save')} loading={busy === 'save'} disabled={!!busy}>Save settings</Button>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-[13px] text-ink-soft underline hover:text-ink">
              Open sheet <ExternalLink size={13} />
            </a>
          )}
        </div>
        <p className="mt-4 text-[13px] text-ink-faint">
          {fmt(settings?.total)} site(s) on the marketplace came from the sheet.
          {last && <> Last import {when(last.at)}: {fmt(last.added)} added, {fmt(last.updated)} updated, {fmt(last.skipped)} skipped.</>}
          {' '}Removing a row from the sheet doesn’t remove the site; delete it in Listings.
        </p>
      </div>

      {s && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label={s.applied ? 'Added' : 'New'} value={s.added} tone="text-emerald-700" />
            <Stat label={s.applied ? 'Updated' : 'To update'} value={s.updated} tone="text-brand-700" />
            <Stat label="Unchanged" value={s.unchanged} />
            <Stat label="Skipped" value={s.skipped} tone={s.skipped ? 'text-amber-700' : ''} />
            <Stat label="On site, not in sheet" value={s.notInSheet} />
          </div>

          {result.newSites.length > 0 && (
            <Section title={s.applied ? 'Added' : 'New sites'} hint="Our niches come from the sheet’s categories.">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-canvas text-left text-[12px] text-ink-faint">
                  <tr><th className="px-5 py-2 font-medium">Domain</th><th className="px-2 py-2 font-medium">Sheet categories</th><th className="px-2 py-2 font-medium">Our niches</th><th className="px-2 py-2 font-medium">DR</th><th className="px-2 py-2 font-medium">DA</th><th className="px-2 py-2 font-medium">Spam</th><th className="px-5 py-2 font-medium">Price</th></tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {result.newSites.map((r) => (
                    <tr key={r.domain}>
                      <td className="px-5 py-2 font-medium text-ink">{r.domain}</td>
                      <td className="px-2 py-2 text-ink-soft">{r.categories.join(' · ')}</td>
                      <td className="px-2 py-2"><div className="flex flex-wrap gap-1">{r.niches.map((n) => <Badge key={n} tone="brand">{n}</Badge>)}</div></td>
                      <td className="px-2 py-2 tabular-nums">{r.dr ?? '–'}</td>
                      <td className="px-2 py-2 tabular-nums">{r.da ?? '–'}</td>
                      <td className="px-2 py-2 tabular-nums">{r.spamScore ?? '–'}%</td>
                      <td className="px-5 py-2 tabular-nums">{r.price ? `$${r.price}` : <span className="text-amber-700">no price</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {s.added > result.newSites.length && <p className="px-5 py-2 text-[12px] text-ink-faint">and {fmt(s.added - result.newSites.length)} more</p>}
            </Section>
          )}

          {result.changes.length > 0 && (
            <Section title={s.applied ? 'Updated' : 'Will be updated'}>
              <ul className="divide-y divide-line-soft text-[13px]">
                {result.changes.map((c) => (
                  <li key={c.domain} className="flex items-center justify-between px-5 py-2"><span className="font-medium">{c.domain}</span><span className="text-ink-soft">{c.fields.map((f) => FIELD_LABEL[f] || f).join(', ')}</span></li>
                ))}
              </ul>
            </Section>
          )}

          {result.skipped.length > 0 && (
            <Section title="Skipped">
              <ul className="divide-y divide-line-soft text-[13px]">
                {result.skipped.map((k) => (
                  <li key={`${k.line}-${k.domain}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2">
                    <span><span className="mr-2 text-ink-faint">Row {k.line}</span><span className="font-medium">{k.domain}</span></span>
                    <span className="text-amber-700">{k.why}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {result.unmatched.length > 0 && (
            <Section title="Categories with no matching niche" hint="These words didn’t match one of our niches. The site still gets niches from its other categories, or General if none match. Add a niche in Niches & countries if one is missing.">
              <div className="flex flex-wrap gap-1.5 p-5">
                {result.unmatched.map((u) => <Badge key={u.name}>{u.name} · {u.sites}</Badge>)}
              </div>
            </Section>
          )}
        </>
      )}
    </div>
  );
};

export default AdminSheetImport;
