'use client';

import { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, RefreshCw, Search, CheckCircle2, AlertCircle, X, ExternalLink } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Field, Input } from '@/components/ui/Field';

// Admin → Sheet import: add our own websites from the Google spreadsheet's
// tabs. "Check sheet first" shows what would change; "Import now" adds new
// rows and updates DR, DA, spam score and niches of sites imported before.
// Both run on the server in the background; this page asks how far it got.

const errorOf = (err, fallback) => err.response?.data?.message || fallback;
const FIELD_LABEL = { dr: 'DR', da: 'DA', spamScore: 'spam score', niches: 'niches', price: 'price' };
const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString() : '–');
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

const KIND = {
  manual: { label: 'Manual links', tone: 'brand', hint: 'Profile, forum, Web 2.0 or comment links: listed under Services → Manual link building, not as guest posts.' },
};
const STEP = {
  read: (p) => `Reading tab ${p.done + 1} of ${p.total}: ${p.tab}`,
  compare: () => 'Comparing with sites already on the marketplace',
  add: (p) => `Adding sites: ${fmt(p.done)} of ${fmt(p.total)}`,
  update: (p) => `Updating sites: ${fmt(p.done)} of ${fmt(p.total)}`,
};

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
  const [manualPrice, setManualPrice] = useState('');
  const [busy, setBusy] = useState(null);
  const [alert, setAlert] = useState(null);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [tabs, setTabs] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [job, setJob] = useState(null);
  const poll = useRef(null);

  // A finished check or import: show its result once.
  const finish = (j) => {
    if (j.error) {
      if (j.errorField) setErrors({ [j.errorField]: j.error });
      setAlert({ type: 'error', message: j.error });
      return;
    }
    if (!j.result) return;
    setResult(j.result);
    const s = j.result.summary;
    setAlert({
      type: 'success',
      message: j.action === 'import'
        ? `Done: ${fmt(s.added)} new site(s) added, ${fmt(s.updated)} updated, ${fmt(s.unchanged)} unchanged, ${fmt(s.skipped)} skipped.`
        : `Checked ${fmt(s.rows)} rows in ${fmt(s.tabs)} tabs: ${fmt(s.added)} new, ${fmt(s.updated)} to update, ${fmt(s.unchanged)} unchanged, ${fmt(s.skipped)} skipped, ${fmt(s.duplicates)} in more than one tab. Nothing saved yet.${s.needPrice ? ' Enter a price before importing.' : ''}`,
    });
  };

  const load = async ({ quiet = false } = {}) => {
    try {
      const { data } = await api.get('/admin/sheet-import');
      setSettings(data);
      setJob(data.job);
      return data;
    } catch (err) {
      if (!quiet) setAlert({ type: 'error', message: errorOf(err, 'Could not load the sheet settings.') });
      return null;
    }
  };

  const watch = () => {
    clearInterval(poll.current);
    poll.current = setInterval(async () => {
      const data = await load({ quiet: true });
      if (data && !data.job.running) {
        clearInterval(poll.current);
        setBusy(null);
        finish(data.job);
      }
    }, 2000);
  };

  const loadTabs = async (link, saved) => {
    setBusy('tabs');
    try {
      const { data } = await api.post('/admin/sheet-import', { action: 'tabs', url: link });
      setTabs(data.tabs);
      const usable = data.tabs.filter((t) => t.kind !== 'restricted').map((t) => t.gid);
      setPicked(new Set(saved?.length ? saved.filter((g) => usable.includes(g)) : data.tabs.filter((t) => t.kind === 'sites').map((t) => t.gid)));
      setErrors((e) => ({ ...e, url: undefined }));
    } catch (err) {
      setErrors({ url: errorOf(err, 'Couldn’t read the tabs of this sheet.') });
    } finally {
      setBusy((b) => (b === 'tabs' ? null : b));
    }
  };

  useEffect(() => {
    (async () => {
      const data = await load();
      if (!data) return;
      setUrl(data.url || '');
      setPrice(data.price ? String(data.price) : '');
      setPriceAll(!!data.priceAll);
      setManualPrice(data.manualPrice ? String(data.manualPrice) : '');
      if (data.job?.running) { setBusy(data.job.action); watch(); }
      loadTabs(data.url, data.tabs);
    })();
    return () => clearInterval(poll.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (action) => {
    setBusy(action);
    setAlert(null);
    setErrors({});
    try {
      const body = { url, price, manualPrice, priceAll, tabs: [...picked], action };
      const { data } = await api.post('/admin/sheet-import', body);
      if (action === 'save') {
        setAlert({ type: 'success', message: 'Saved.' });
        setBusy(null);
        await load();
        return;
      }
      setResult(null);
      setJob(data.job);
      watch();
    } catch (err) {
      const field = err.response?.data?.field;
      const message = errorOf(err, 'Something went wrong. Try again.');
      if (field) setErrors({ [field]: message });
      setAlert({ type: 'error', message });
      setBusy(null);
    }
  };

  const toggle = (gid) => setPicked((p) => {
    const next = new Set(p);
    if (next.has(gid)) next.delete(gid); else next.add(gid);
    return next;
  });
  const running = !!job?.running;

  const last = settings?.lastRun;
  const s = result?.summary;

  return (
    <div className="mx-auto max-w-5xl pb-20">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-medium tracking-tight text-ink"><FileSpreadsheet size={22} /> Sheet import</h1>
        <p className="mt-1 text-[14px] text-ink-soft">
          Adds our own websites from the Google spreadsheet, one or many tabs at a time. New domains go live straight away under your account; sites added
          before get the sheet’s latest DR, DA, spam score and niches. Only Domain, Niche Categories, DR, DA and Spam Score are used; the indexing columns are ignored.
          Country tabs (.de, .co.uk…) also set the site’s country.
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
        <div className="grid gap-4 sm:grid-cols-[1fr_180px_180px]">
          <Field label="Google Sheet link" htmlFor="sheet-url" error={errors.url} hint="The sheet must be shared as “Anyone with the link can view”.">
            <Input id="sheet-url" value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => url && url !== settings?.url && loadTabs(url)} error={errors.url} placeholder="https://docs.google.com/spreadsheets/d/…" />
          </Field>
          <Field label="Guest post price ($)" htmlFor="sheet-price" required error={errors.price} hint="Your sheet has no prices, so every new site gets this price. A Price column in the sheet wins.">
            <Input id="sheet-price" type="number" min="1" prefix="$" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.price} placeholder="e.g. 50" />
          </Field>
          <Field label="Manual link price ($)" htmlFor="sheet-manual-price" error={errors.manualPrice} hint="Per link, for profile, forum, Web 2.0 and comment tabs. Empty: the guest post price.">
            <Input id="sheet-manual-price" type="number" min="1" prefix="$" value={manualPrice} onChange={(e) => setManualPrice(e.target.value)} error={errors.manualPrice} placeholder="e.g. 10" />
          </Field>
        </div>
        <label className="mt-4 flex items-start gap-2 text-[13px] text-ink">
          <input type="checkbox" checked={priceAll} onChange={(e) => setPriceAll(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
          <span>
            Also set these prices on all sites imported before
            <span className="block text-[12px] text-ink-faint">Leave it off to keep prices you changed by hand on single sites.</span>
          </span>
        </label>
        <div className="mt-5">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <p className="text-[13px] font-medium text-ink">Tabs to import {tabs && <span className="font-normal text-ink-faint">· {picked.size} of {tabs.length} chosen</span>}</p>
            {tabs && (
              <>
                <button type="button" className="text-[12px] text-brand-700 underline" onClick={() => setPicked(new Set(tabs.filter((t) => t.kind === 'sites').map((t) => t.gid)))}>Guest post tabs</button>
                <button type="button" className="text-[12px] text-brand-700 underline" onClick={() => setPicked(new Set(tabs.filter((t) => t.kind !== 'restricted').map((t) => t.gid)))}>All allowed</button>
                <button type="button" className="text-[12px] text-brand-700 underline" onClick={() => setPicked(new Set())}>None</button>
              </>
            )}
            <button type="button" className="ml-auto text-[12px] text-ink-soft underline disabled:opacity-50" disabled={busy === 'tabs'} onClick={() => loadTabs(url)}>{busy === 'tabs' ? 'Loading tabs…' : 'Reload tabs'}</button>
          </div>
          {!tabs ? (
            <p className="text-[13px] text-ink-faint">{busy === 'tabs' ? 'Loading the sheet’s tabs…' : 'Enter the sheet link to see its tabs.'}</p>
          ) : (
            <div className="grid max-h-72 gap-1 overflow-auto rounded-xl border border-line-soft p-2 sm:grid-cols-2 lg:grid-cols-3">
              {tabs.map((t) => {
                const k = KIND[t.kind];
                const blocked = t.kind === 'restricted';
                return (
                  <label key={t.gid} title={k?.hint} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] ${blocked ? 'cursor-not-allowed text-ink-faint' : 'cursor-pointer hover:bg-canvas'}`}>
                    <input type="checkbox" disabled={blocked || running} checked={!blocked && picked.has(t.gid)} onChange={() => toggle(t.gid)} className="h-4 w-4 accent-brand-600" />
                    <span className="min-w-0 flex-1 truncate">{t.name}</span>
                    {k && <Badge tone={k.tone}>{k.label}</Badge>}
                  </label>
                );
              })}
            </div>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button onClick={() => run('import')} loading={busy === 'import'} disabled={!!busy || running || !picked.size}>
            {busy !== 'import' && <RefreshCw size={16} />} Import now
          </Button>
          <Button variant="secondary" onClick={() => run('check')} loading={busy === 'check'} disabled={!!busy || running || !picked.size}>
            {busy !== 'check' && <Search size={16} />} Check sheet first
          </Button>
          <Button variant="ghost" onClick={() => run('save')} loading={busy === 'save'} disabled={!!busy || running}>Save settings</Button>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-[13px] text-ink-soft underline hover:text-ink">
              Open sheet <ExternalLink size={13} />
            </a>
          )}
        </div>
        {running && (
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800" role="status">
            <RefreshCw size={14} className="animate-spin" />
            {job.action === 'import' ? 'Importing' : 'Checking'}… {job.progress ? STEP[job.progress.step]?.(job.progress) : 'Starting'}. You can leave this page; it keeps running.
          </p>
        )}
        <p className="mt-4 text-[13px] text-ink-faint">
          {fmt(settings?.total)} site(s) on the marketplace came from the sheet.
          {last && <> Last import {when(last.at)}{last.tabs ? ` (${last.tabs} tabs)` : ''}: {fmt(last.added)} added, {fmt(last.updated)} updated, {fmt(last.skipped)} skipped.</>}
          {' '}Removing a row from the sheet doesn’t remove the site; delete it in Listings.
        </p>
      </div>

      {s && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-6">
            <Stat label={s.applied ? 'Added' : 'New'} value={s.added} tone="text-emerald-700" />
            <Stat label={s.applied ? 'Updated' : 'To update'} value={s.updated} tone="text-brand-700" />
            <Stat label="Unchanged" value={s.unchanged} />
            <Stat label="Skipped" value={s.skipped} tone={s.skipped ? 'text-amber-700' : ''} />
            <Stat label="In 2+ tabs (counted once)" value={s.duplicates} />
            <Stat label="On site, not in these tabs" value={s.notInSheet} />
          </div>

          {result.perTab?.length > 0 && (
            <Section title="By tab">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-canvas text-left text-[12px] text-ink-faint">
                  <tr><th className="px-5 py-2 font-medium">Tab</th><th className="px-2 py-2 text-right font-medium">Rows</th><th className="px-2 py-2 text-right font-medium">Sites</th><th className="px-2 py-2 text-right font-medium">Already in another tab</th><th className="px-5 py-2 text-right font-medium">Skipped</th></tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {result.perTab.map((t) => (
                    <tr key={t.gid}>
                      <td className="px-5 py-2">{t.name}{t.note && <span className="ml-2 text-[12px] text-amber-700">{t.note}</span>}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt(t.rows)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt(t.sites)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{fmt(t.duplicates)}</td>
                      <td className="px-5 py-2 text-right tabular-nums">{fmt(t.skipped)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}

          {result.newSites.length > 0 && (
            <Section title={s.applied ? 'Added' : 'New sites'} hint="Our niches come from the sheet’s categories.">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-canvas text-left text-[12px] text-ink-faint">
                  <tr><th className="px-5 py-2 font-medium">Domain</th><th className="px-2 py-2 font-medium">Tab</th><th className="px-2 py-2 font-medium">Sheet categories</th><th className="px-2 py-2 font-medium">Our niches</th><th className="px-2 py-2 font-medium">DR</th><th className="px-2 py-2 font-medium">DA</th><th className="px-2 py-2 font-medium">Spam</th><th className="px-5 py-2 font-medium">Price</th></tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {result.newSites.map((r) => (
                    <tr key={r.domain}>
                      <td className="px-5 py-2 font-medium text-ink">{r.domain}{r.country && <span className="ml-1 text-[11px] uppercase text-ink-faint">{r.country}</span>}</td>
                      <td className="px-2 py-2 text-ink-soft">{r.tab}</td>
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
                  <li key={c.domain} className="flex items-center justify-between px-5 py-2"><span className="font-medium">{c.domain}</span><span className="text-ink-soft">{c.fields.map((f) => FIELD_LABEL[f] || (f.startsWith('allowed.') ? `accepts ${f.slice(8)}` : f)).join(', ')}</span></li>
                ))}
              </ul>
            </Section>
          )}

          {result.skipped.length > 0 && (
            <Section title="Skipped">
              <ul className="divide-y divide-line-soft text-[13px]">
                {result.skipped.map((k) => (
                  <li key={`${k.tab}-${k.line}-${k.domain}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2">
                    <span><span className="mr-2 text-ink-faint">{k.tab} · row {k.line}</span><span className="font-medium">{k.domain}</span></span>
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
