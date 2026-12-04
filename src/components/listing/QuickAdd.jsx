'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Search, Plus, X, AlertTriangle, CheckCircle2, Wand2 } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { MAX_NICHES } from '@/data/listingOptions';

// Add websites by domain: the seller pastes domains (with a price), we fetch
// what we can for free and suggest niche, language and country, the seller
// checks the table and adds them. Sent in batches of 10, so any number of
// sites can be added.

const BATCH = 10;
const input = 'h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-[13px] text-ink';

const QuickAdd = () => {
  const [text, setText] = useState('');
  const [rows, setRows] = useState([]);
  const [progress, setProgress] = useState(null);
  const [taxonomy, setTaxonomy] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', done: '' });

  useEffect(() => { api.get('/taxonomy').then(({ data }) => setTaxonomy(data)).catch(() => {}); }, []);
  const allNiches = taxonomy ? taxonomy.niches.flatMap((n) => [n, ...n.children.map((c) => ({ ...c, name: `${n.name} › ${c.name}` }))]) : [];

  const fetchData = async () => {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) { setState({ busy: false, error: 'Paste at least one website.', done: '' }); return; }
    setState({ busy: true, error: '', done: '' });
    setRows([]);
    const out = [];
    for (let i = 0; i < lines.length; i += BATCH) {
      setProgress({ done: i, total: lines.length });
      try {
        // eslint-disable-next-line no-await-in-loop
        const { data } = await api.post('/listings/quick/preview', { domains: lines.slice(i, i + BATCH).join('\n') });
        out.push(...data.results.map((r) => ({
          ...r, include: r.ok && !r.warning?.includes('can’t be sold'), price: r.price ?? '', linkType: 'dofollow', linkInsertionPrice: '',
        })));
        setRows([...out]);
      } catch (err) {
        setState({ busy: false, error: err.response?.data?.message || 'Checking stopped. Try again in a minute.', done: '' });
        setProgress(null);
        return;
      }
    }
    setProgress(null);
    setState({ busy: false, error: '', done: '' });
  };

  const update = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch, rowError: undefined } : r)));
  const chosen = rows.filter((r) => r.include);

  const add = async () => {
    const missing = chosen.findIndex((r) => !(Number(r.price) >= 1) || !r.niches?.length);
    if (missing > -1) {
      setRows((rs) => rs.map((r) => (r.include && (!(Number(r.price) >= 1) || !r.niches?.length) ? { ...r, rowError: !r.niches?.length ? 'Choose a niche' : 'Add a price' } : r)));
      setState({ busy: false, error: 'Some websites still need a price or a niche.', done: '' });
      return;
    }
    setState({ busy: true, error: '', done: '' });
    try {
      const { data } = await api.post('/listings/quick', {
        sites: chosen.map((r) => ({
          domain: r.domain, price: r.price, niches: r.niches, language: r.language, country: r.country, linkType: r.linkType, linkInsertionPrice: r.linkInsertionPrice || undefined, description: r.description,
        })),
      });
      const failed = new Map((data.errors || []).map((e) => [e.domain, e.message]));
      setRows((rs) => rs.filter((r) => !r.include || failed.has(r.domain)).map((r) => (failed.has(r.domain) ? { ...r, rowError: failed.get(r.domain) } : r)));
      setState({ busy: false, error: '', done: data.message });
      if (!failed.size) setText('');
    } catch (err) {
      const d = err.response?.data;
      const failed = new Map((d?.errors || []).map((e) => [e.domain, e.message]));
      setRows((rs) => rs.map((r) => (failed.has(r.domain) ? { ...r, rowError: failed.get(r.domain) } : r)));
      setState({ busy: false, error: d?.message || 'Could not add the websites.', done: '' });
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Wand2 size={16} className="text-brand-600" /> Paste your websites</h2>
        <p className="mt-1 text-[13px] text-ink-soft">
          One per line, with the guest post price after it if you like: <code className="rounded bg-line-soft px-1">mysite.com, 120</code>. We check each site for free: authority, traffic size, domain age, language, country, ad networks, guest post page and a suggested niche. You confirm, then add.
        </p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={50000} placeholder={'mysite.com, 120\nanother-site.org, 80\nthird-site.net'} className="mt-3 font-mono text-[13px]" aria-label="Websites, one per line" />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={fetchData} loading={state.busy && !!progress}><Search size={15} /> Check the websites</Button>
          {progress && <span className="text-[13px] text-ink-soft">Checked {progress.done} of {progress.total}…</span>}
        </div>
      </section>

      {state.done && <p className="flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800"><CheckCircle2 size={15} /> {state.done} <Link href="/my-listings" className="font-semibold underline">See my websites</Link></p>}
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}

      {rows.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
            <h2 className="text-[15px] font-semibold text-ink">Check and add ({chosen.length} chosen)</h2>
            <Button onClick={add} loading={state.busy && !progress} disabled={!chosen.length}><Plus size={15} /> Add {chosen.length} website{chosen.length === 1 ? '' : 's'}</Button>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((r, i) => (
              <li key={`${r.domain || r.input}-${i}`} className={`px-5 py-4 ${r.include ? '' : 'opacity-60'}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <input type="checkbox" checked={!!r.include} disabled={!r.ok} onChange={(e) => update(i, { include: e.target.checked })} aria-label={`Add ${r.domain || r.input}`} className="mt-1 h-4 w-4 accent-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-ink">{r.domain || r.input}{r.title && <span className="ml-2 font-normal text-ink-faint">{r.title}</span>}</p>
                    {r.ok ? (
                      <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-ink-soft">
                        {r.dr != null && <span>DR {Math.round(r.dr)}</span>}
                        <span>GP Authority {r.gpScore ?? '–'}</span>
                        <span>{r.traffic || 'Not in the top 1M sites'}</span>
                        {r.rd != null && <span>{r.rd.toLocaleString()} referring domains</span>}
                        {r.ageYears != null && <span>{r.ageYears} yr old</span>}
                        {r.language && <span>{r.language.toUpperCase()}</span>}
                        {r.adNetworks?.length > 0 && <span>Ads: {r.adNetworks.join(', ')}</span>}
                        {r.writeForUs && <span>Guest post page found</span>}
                      </p>
                    ) : <p className="mt-0.5 text-[12.5px] text-danger">{r.error}</p>}
                    {r.warning && <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-amber-800"><AlertTriangle size={13} /> {r.warning}</p>}
                  </div>
                </div>
                {r.ok && (
                  <div className="mt-3 grid gap-2 pl-7 sm:grid-cols-[1.6fr_100px_110px_1fr_1fr] [&>*]:min-w-0">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Niches
                      <div className="mt-1 flex flex-wrap gap-1">
                        {(r.niches || []).map((slug) => (
                          <span key={slug} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-1.5 py-0.5 text-[12px] font-medium normal-case tracking-normal text-brand-800">
                            {allNiches.find((n) => n.slug === slug)?.name || slug}
                            <button type="button" aria-label="Remove niche" onClick={() => update(i, { niches: r.niches.filter((s) => s !== slug) })}><X size={11} /></button>
                          </span>
                        ))}
                        {(r.niches || []).length < MAX_NICHES && (
                          <select value="" onChange={(e) => e.target.value && update(i, { niches: [...(r.niches || []), e.target.value] })} className="h-7 max-w-[11rem] rounded-md border border-line bg-surface px-1 text-[12px] normal-case tracking-normal text-ink" aria-label="Add a niche">
                            <option value="">+ niche</option>
                            {allNiches.filter((n) => !(r.niches || []).includes(n.slug)).map((n) => <option key={n.slug} value={n.slug}>{n.name}</option>)}
                          </select>
                        )}
                      </div>
                    </label>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Price ($)
                      <input type="number" min="1" value={r.price} onChange={(e) => update(i, { price: e.target.value })} className={`${input} mt-1`} />
                    </label>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Link
                      <select value={r.linkType} onChange={(e) => update(i, { linkType: e.target.value })} className={`${input} mt-1`}>
                        <option value="dofollow">Dofollow</option>
                        <option value="nofollow">Nofollow</option>
                      </select>
                    </label>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Language
                      <select value={r.language || 'en'} onChange={(e) => update(i, { language: e.target.value })} className={`${input} mt-1`}>
                        {(taxonomy?.languages || []).map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                      </select>
                    </label>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Country
                      <select value={r.country || ''} onChange={(e) => update(i, { country: e.target.value })} className={`${input} mt-1`}>
                        <option value="">International</option>
                        {(taxonomy?.countries || []).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                      </select>
                    </label>
                  </div>
                )}
                {r.rowError && <p className="mt-2 pl-7 text-[12.5px] font-medium text-danger">{r.rowError}</p>}
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-[12px] text-ink-faint">
            DA, exact traffic and keywords can’t be fetched for free yet. Add them later from My websites, or our team adds them when we check the site. Every site is reviewed before buyers see it.
          </p>
        </section>
      )}
    </div>
  );
};

export default QuickAdd;
