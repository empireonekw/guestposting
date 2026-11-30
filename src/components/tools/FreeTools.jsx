'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { LINK_PROBLEM_TEXT } from '@/data/orderStatus';
import { money } from '@/lib/format';

// Module 12: the free tools on /tools/authority-checker and
// /tools/link-checker. Both talk to public, rate-limited endpoints.

const post = async (url, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Something went wrong. Please try again.'), { field: data.field });
  return data;
};

const card = 'rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6';

const Meter = ({ value }) => (
  <span className="flex items-center gap-2">
    <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line-soft" aria-hidden="true">
      <span className="block h-full rounded-full bg-brand-600" style={{ width: `${value}%` }} />
    </span>
    <span className="font-semibold tabular-nums text-ink">{value}</span>
  </span>
);

export const AuthorityChecker = () => {
  const [text, setText] = useState('');
  const [state, setState] = useState({ busy: false, error: '', data: null });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', data: null });
    try {
      setState({ busy: false, error: '', data: await post('/api/tools/authority', { domains: text }) });
    } catch (err) {
      setState({ busy: false, error: err.message, data: null });
    }
  };
  const rows = state.data?.results || [];
  return (
    <div className="space-y-5">
      <form onSubmit={submit} className={card}>
        <Field label="Websites" htmlFor="auth-domains" hint="Up to 20, one per line or separated by commas." error={state.error}>
          <Textarea id="auth-domains" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={5000} placeholder={'example.com\nanother-site.org'} error={state.error} />
        </Field>
        <Button type="submit" className="mt-4" loading={state.busy}><Search size={15} /> Check authority</Button>
      </form>
      {state.data && (
        <section className={`${card} overflow-x-auto p-0 sm:p-0`}>
          {!state.data.indexReady && <p className="border-b border-line px-5 py-3 text-[13px] text-ink-soft">The authority index is being updated, so only domain ages are shown right now.</p>}
          <table className="w-full min-w-[560px] text-[13.5px]">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-faint">
                <th className="px-5 py-2.5 font-semibold">Website</th>
                <th className="px-3 py-2.5 font-semibold">GP Authority</th>
                <th className="px-3 py-2.5 font-semibold">Domain age</th>
                <th className="px-5 py-2.5 font-semibold">On our marketplace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.domain}>
                  <td className="px-5 py-3 font-medium text-ink">{r.domain}</td>
                  <td className="px-3 py-3">{r.gpScore !== null ? <Meter value={r.gpScore} /> : <span className="text-ink-faint">{r.ranked ? '–' : 'Not in the top 10 million'}</span>}</td>
                  <td className="px-3 py-3 text-ink-soft">{r.ageYears !== null ? `${r.ageYears} year${r.ageYears === 1 ? '' : 's'}` : '–'}</td>
                  <td className="px-5 py-3">
                    {r.listed
                      ? <Link href={`/sites/${r.domain}`} className="font-medium text-brand-700 hover:underline">Yes, from {money(r.price)}{r.dr ? ` · DR ${r.dr}` : ''}{r.da ? ` · DA ${r.da}` : ''}</Link>
                      : <span className="text-ink-faint">Not listed</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};

export const LinkChecker = () => {
  const [f, setF] = useState({ pageUrl: '', targetUrl: '', anchorText: '' });
  const [state, setState] = useState({ busy: false, error: '', field: '', data: null });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '', data: null });
    try {
      setState({ busy: false, error: '', field: '', data: await post('/api/tools/link-check', f) });
    } catch (err) {
      setState({ busy: false, error: err.message, field: err.field || '', data: null });
    }
  };
  const d = state.data;
  const good = d?.verdict === 'ok';
  const Icon = !d ? null : good ? CheckCircle2 : d.verdict === 'problem' ? XCircle : AlertTriangle;
  const headline = !d ? '' : d.verdict === 'unverified' ? 'We couldn’t open that page'
    : !d.linkFound ? 'No link to your page found'
    : d.dofollow ? 'Found: a dofollow link' : 'Found, but it is not dofollow';
  return (
    <div className="space-y-5">
      <form onSubmit={submit} className={`${card} space-y-4`}>
        <Field label="The page with the link" htmlFor="lc-page" required error={state.field === 'pageUrl' ? state.error : ''}>
          <Input id="lc-page" value={f.pageUrl} onChange={set('pageUrl')} placeholder="https://their-site.com/the-article" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your page (where the link points)" htmlFor="lc-target" required error={state.field === 'targetUrl' ? state.error : ''}>
            <Input id="lc-target" value={f.targetUrl} onChange={set('targetUrl')} placeholder="https://your-site.com/page" />
          </Field>
          <Field label="Anchor text (optional)" htmlFor="lc-anchor">
            <Input id="lc-anchor" value={f.anchorText} onChange={set('anchorText')} maxLength={200} placeholder="the clickable words" />
          </Field>
        </div>
        {state.error && !['pageUrl', 'targetUrl'].includes(state.field) && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <Button type="submit" loading={state.busy}><Search size={15} /> Check the link</Button>
      </form>
      {d && (
        <section className={card} aria-live="polite">
          <p className={`flex items-center gap-2 text-[16px] font-semibold ${good ? 'text-emerald-700' : d.verdict === 'problem' ? 'text-danger' : 'text-amber-700'}`}>
            <Icon size={18} /> {headline}
          </p>
          <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-[13.5px] sm:grid-cols-2">
            {d.linkFound && <><dt className="text-ink-faint">rel</dt><dd className="text-ink">{d.rel || 'none (dofollow)'}</dd></>}
            {d.linkFound && <><dt className="text-ink-faint">Anchor text</dt><dd className="text-ink">{d.anchor || '–'}</dd></>}
            {d.httpStatus && <><dt className="text-ink-faint">Page answered</dt><dd className="text-ink">HTTP {d.httpStatus}</dd></>}
            <dt className="text-ink-faint">Indexable</dt><dd className="text-ink">{d.noindex ? 'No (noindex)' : 'Yes'}</dd>
          </dl>
          {d.problems?.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-ink-soft">
              {d.problems.map((p) => <li key={p}>{LINK_PROBLEM_TEXT[p] || p}</li>)}
            </ul>
          )}
          {d.error && <p className="mt-2 text-[12.5px] text-ink-faint">{d.error}</p>}
          <p className="mt-3 text-[12px] text-ink-faint">Pages that build their links with JavaScript after loading can show the link as missing.</p>
        </section>
      )}
    </div>
  );
};
