'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save, Send, RotateCcw, Eye, Sparkles, ArrowRight } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Pagination from '@/components/Pagination';
import { Field, Input, Textarea, Checkbox } from '@/components/ui/Field';
import { money } from '@/lib/format';

// Module 12 admin screens: the announcement bar, email templates and the
// referral program.

const card = 'rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6';
const Loading = () => <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>;
const Flash = ({ ok, error }) => (
  <>
    {ok && <p className="rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800">{ok}</p>}
    {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
  </>
);

// ---------- Announcement bar ----------

export const AdminAnnouncement = () => {
  const [f, setF] = useState(null);
  const [state, setState] = useState({ busy: false, ok: '', error: '', field: '' });
  useEffect(() => {
    api.get('/admin/announcement').then(({ data }) => setF(data)).catch((err) => setState((s) => ({ ...s, error: err.response?.data?.message || 'Could not load.' })));
  }, []);
  if (!f) return state.error ? <div className="mx-auto max-w-3xl"><Flash error={state.error} /></div> : <Loading />;
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setState({ busy: false, ok: '', error: '', field: '' }); };
  const save = async () => {
    setState({ busy: true, ok: '', error: '', field: '' });
    try {
      const { data } = await api.put('/admin/announcement', f);
      setF(data);
      setState({ busy: false, ok: data.enabled ? 'Saved. Visitors see it now (a changed message shows again to those who closed the old one).' : 'Saved. The bar is hidden.', error: '', field: '' });
    } catch (err) {
      const d = err.response?.data;
      setState({ busy: false, ok: '', error: d?.message || 'Could not save.', field: d?.field || '' });
    }
  };
  const err = (k) => (state.field === k ? state.error : '');
  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Announcement bar</h1>
        <p className="mt-1 text-[14px] text-ink-soft">The thin line above the menu on every public page. Use it for news, an offer or a new service.</p>
      </div>
      <div className="bg-aurora overflow-hidden rounded-xl text-[13px] text-mist/90" aria-label="Preview">
        <div className={`flex h-9 items-center justify-center gap-2 px-4 ${f.enabled ? '' : 'opacity-40'}`}>
          <Sparkles size={14} className="shrink-0 text-accent-300" />
          <span className="truncate">
            {f.label && <span className="font-semibold text-white">{f.label}</span>} {f.text || 'Your message'}{' '}
            {f.linkText && <span className="font-semibold text-accent-300">{f.linkText}</span>}
            {f.href && <ArrowRight size={13} className="ml-1 inline" />}
          </span>
        </div>
      </div>
      <section className={`${card} space-y-4`}>
        <Checkbox label="Show the announcement bar" checked={!!f.enabled} onChange={(e) => set('enabled', e.target.checked)} />
        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <Field label="Label" htmlFor="an-label" hint="Bold, e.g. “New:”" error={err('label')}>
            <Input id="an-label" value={f.label} onChange={(e) => set('label', e.target.value)} maxLength={20} />
          </Field>
          <Field label="Message" htmlFor="an-text" required={f.enabled} error={err('text')} hint={`${(f.text || '').length}/120`}>
            <Input id="an-text" value={f.text} onChange={(e) => set('text', e.target.value)} maxLength={120} error={err('text')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Link text" htmlFor="an-lt" hint="Optional, shown on wider screens" error={err('linkText')}>
            <Input id="an-lt" value={f.linkText} onChange={(e) => set('linkText', e.target.value)} maxLength={50} />
          </Field>
          <Field label="Link" htmlFor="an-href" hint="A page here (/packages) or https://…" error={err('href')}>
            <Input id="an-href" value={f.href} onChange={(e) => set('href', e.target.value)} maxLength={300} error={err('href')} />
          </Field>
        </div>
        {state.error && !['label', 'text', 'linkText', 'href'].includes(state.field) && <Flash error={state.error} />}
        {state.ok && <Flash ok={state.ok} />}
        <Button loading={state.busy} onClick={save}><Save size={15} /> Save</Button>
      </section>
    </div>
  );
};

// ---------- Email templates ----------

const TemplateEditor = ({ t, onSaved }) => {
  const [f, setF] = useState({ subject: t.subject, body: t.body });
  const [preview, setPreview] = useState(null);
  const [state, setState] = useState({ busy: '', ok: '', error: '' });
  useEffect(() => { setF({ subject: t.subject, body: t.body }); setPreview(null); setState({ busy: '', ok: '', error: '' }); }, [t.key, t.subject, t.body]);
  const call = async (key, fn) => {
    setState({ busy: key, ok: '', error: '' });
    try {
      const { data } = await fn();
      return data;
    } catch (err) {
      const d = err.response?.data;
      if (d?.html) setPreview(d);
      setState({ busy: '', ok: '', error: d?.message || 'That didn’t work.' });
      return null;
    }
  };
  const save = async () => {
    const data = await call('save', () => api.put('/admin/email-templates', { key: t.key, ...f }));
    if (data) { onSaved(data.templates); setState({ busy: '', ok: 'Saved. New emails use it now.', error: '' }); }
  };
  const reset = async () => {
    if (!window.confirm('Go back to the original text for this email?')) return;
    const data = await call('reset', () => api.put('/admin/email-templates', { key: t.key, reset: true }));
    if (data) { onSaved(data.templates); setState({ busy: '', ok: 'Back to the original text.', error: '' }); }
  };
  const show = async (send) => {
    const data = await call(send ? 'send' : 'preview', () => api.post('/admin/email-templates/preview', { key: t.key, ...f, send }));
    if (data) { setPreview(data); setState({ busy: '', ok: data.message || '', error: '' }); }
  };
  return (
    <section className={`${card} space-y-4`}>
      <div>
        <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">{t.label} {t.edited ? <Badge tone="brand">Edited</Badge> : <Badge>Original</Badge>}</p>
        <p className="mt-0.5 text-[13px] text-ink-soft">{t.when}</p>
      </div>
      {t.key !== 'notification' && (
        <Field label="Subject" htmlFor="tp-subject">
          <Input id="tp-subject" value={f.subject} onChange={(e) => setF((x) => ({ ...x, subject: e.target.value }))} maxLength={200} />
        </Field>
      )}
      <Field label="Email text" htmlFor="tp-body" hint="Plain text. A blank line starts a new paragraph.">
        <Textarea id="tp-body" value={f.body} onChange={(e) => setF((x) => ({ ...x, body: e.target.value }))} rows={9} maxLength={5000} className="font-mono text-[13px]" />
      </Field>
      <div className="rounded-xl bg-canvas p-3 text-[12.5px] text-ink-soft">
        <p className="mb-1 font-semibold text-ink">You can use</p>
        <ul className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
          {Object.entries(t.vars).map(([k, label]) => (
            <li key={k}><code className="rounded bg-line-soft px-1 text-ink">{`{{${k}}}`}</code> {label}{t.required.includes(k) ? ' (required)' : ''}</li>
          ))}
        </ul>
      </div>
      <Flash ok={state.ok} error={state.error} />
      <div className="flex flex-wrap gap-2">
        <Button loading={state.busy === 'save'} onClick={save}><Save size={15} /> Save</Button>
        <Button variant="secondary" loading={state.busy === 'preview'} onClick={() => show(false)}><Eye size={15} /> Preview</Button>
        <Button variant="secondary" loading={state.busy === 'send'} onClick={() => show(true)}><Send size={15} /> Send me a test</Button>
        {t.edited && <Button variant="ghost" loading={state.busy === 'reset'} onClick={reset}><RotateCcw size={15} /> Original text</Button>}
      </div>
      {preview?.html && (
        <div>
          <p className="mb-1.5 text-[12.5px] text-ink-faint">Subject: <span className="font-semibold text-ink">{preview.subject}</span> (sample values)</p>
          <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="h-[460px] w-full rounded-xl border border-line bg-white" />
        </div>
      )}
    </section>
  );
};

export const AdminEmails = () => {
  const [list, setList] = useState(null);
  const [key, setKey] = useState('welcome');
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/admin/email-templates').then(({ data }) => setList(data.templates)).catch((err) => setError(err.response?.data?.message || 'Could not load.'));
  }, []);
  if (!list) return error ? <div className="mx-auto max-w-3xl"><Flash error={error} /></div> : <Loading />;
  const t = list.find((x) => x.key === key) || list[0];
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Email templates</h1>
        <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">The words in the emails the site sends. They go into our branded email frame; you only edit the text.</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[260px_1fr] [&>*]:min-w-0">
        <nav aria-label="Templates" className="h-fit overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <ul className="divide-y divide-line">
            {list.map((x) => (
              <li key={x.key}>
                <button type="button" onClick={() => setKey(x.key)} className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-[13.5px] ${x.key === t.key ? 'bg-brand-50 font-semibold text-brand-800' : 'text-ink hover:bg-canvas'}`}>
                  {x.label}{x.edited && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-label="Edited" />}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <TemplateEditor t={t} onSaved={setList} />
      </div>
    </div>
  );
};

// ---------- Referrals ----------

const R_STATUS = { signed_up: ['Signed up', 'neutral'], earned: ['Earned', 'warning'], paid: ['Paid', 'success'], void: ['Cancelled', 'danger'] };

export const AdminReferrals = () => {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [state, setState] = useState({ busy: '', ok: '', error: '' });

  const load = useCallback(() => {
    api.get(`/admin/referrals?page=${page}${status ? `&status=${status}` : ''}`)
      .then(({ data: d }) => { setData(d); setSettings((s) => s || d.settings); })
      .catch((err) => setState({ busy: '', ok: '', error: err.response?.data?.message || 'Could not load.' }));
  }, [status, page]);
  useEffect(() => { load(); }, [load]);

  if (!data || !settings) return state.error ? <div className="mx-auto max-w-3xl"><Flash error={state.error} /></div> : <Loading />;
  const saveSettings = async () => {
    setState({ busy: 'settings', ok: '', error: '' });
    try {
      const { data: d } = await api.put('/admin/referrals', settings);
      setSettings(d.settings);
      setState({ busy: '', ok: 'Saved.', error: '' });
    } catch (err) {
      setState({ busy: '', ok: '', error: err.response?.data?.message || 'Could not save.' });
    }
  };
  const act = async (r, action) => {
    const body = { action };
    if (action === 'void') {
      const reason = window.prompt('Why cancel this referral? (for example the same person twice)');
      if (!reason) return;
      body.reason = reason;
    } else if (!window.confirm(`Add ${money(r.reward)} to ${r.referrer?.name}’s balance?`)) return;
    setState({ busy: r._id, ok: '', error: '' });
    try {
      const { data: d } = await api.post(`/admin/referrals/${r._id}`, body);
      setState({ busy: '', ok: d.message, error: '' });
      load();
    } catch (err) {
      setState({ busy: '', ok: '', error: err.response?.data?.message || 'That didn’t work.' });
    }
  };
  const count = (s) => data.counts.find((c) => c._id === s);

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Referrals</h1>
        <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">
          Everyone has a referral link on their Refer a friend page. The referrer earns the reward when the friend’s first <strong>paid</strong> order is completed, so nothing is earned until card payments are live. Paying a reward adds it to their balance.
        </p>
      </div>
      <section className={`${card} grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end`}>
        <Checkbox label="Referral program is on" description="Off: links still open the site, but nobody new is linked or rewarded." checked={!!settings.enabled} onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))} />
        <Field label="Reward per friend" htmlFor="ref-reward">
          <Input id="ref-reward" type="number" min="0" max="1000" prefix="$" value={settings.reward} onChange={(e) => setSettings((s) => ({ ...s, reward: e.target.value }))} />
        </Field>
        <Button loading={state.busy === 'settings'} onClick={saveSettings}><Save size={15} /> Save</Button>
      </section>
      <Flash ok={state.ok} error={state.error} />
      <div className="flex flex-wrap gap-2">
        {[['', 'All'], ...Object.entries(R_STATUS).map(([k, [label]]) => [k, label])].map(([s, label]) => (
          <button key={s || 'all'} type="button" onClick={() => { setStatus(s); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-[13px] font-medium ${status === s ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-line bg-surface text-ink-soft hover:text-ink'}`}>
            {label}{s && count(s) ? ` · ${count(s).n}` : ''}
          </button>
        ))}
      </div>
      <section className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        {data.referrals.length === 0 ? <p className="p-12 text-center text-[14px] text-ink-soft">No referrals yet.</p> : (
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-faint">
                <th className="px-5 py-2.5 font-semibold">Referrer</th>
                <th className="px-3 py-2.5 font-semibold">Friend</th>
                <th className="px-3 py-2.5 font-semibold">Joined</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.referrals.map((r) => (
                <tr key={r._id}>
                  <td className="px-5 py-3"><span className="font-medium text-ink">{r.referrer?.name}</span><span className="block text-[11.5px] text-ink-faint">{r.referrer?.email}</span></td>
                  <td className="px-3 py-3"><span className="font-medium text-ink">{r.referred?.name}</span><span className="block text-[11.5px] text-ink-faint">{r.referred?.email}</span></td>
                  <td className="px-3 py-3 text-ink-soft">{new Date(r.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-3 py-3"><Badge tone={R_STATUS[r.status][1]}>{R_STATUS[r.status][0]}</Badge>{r.reward > 0 && <span className="ml-1.5 text-ink-soft">{money(r.reward)}</span>}{r.voidReason && <span className="block text-[11.5px] text-ink-faint">{r.voidReason}</span>}</td>
                  <td className="px-5 py-3 text-right">
                    <span className="inline-flex gap-1.5">
                      {r.status === 'earned' && <Button size="sm" loading={state.busy === r._id} onClick={() => act(r, 'pay')}>Pay reward</Button>}
                      {['signed_up', 'earned'].includes(r.status) && <Button size="sm" variant="ghost" onClick={() => act(r, 'void')}>Cancel</Button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="referrals" />
    </div>
  );
};
