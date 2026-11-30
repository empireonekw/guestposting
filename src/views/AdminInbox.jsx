'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Send, Search, Mail } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Pagination from '@/components/Pagination';
import { Textarea, Input } from '@/components/ui/Field';

// Admin → Contact inbox (Module 12): every contact form message is a
// ticket. Replies go to the sender by email ("Reply to a contact message"
// template) and are kept here.

const STATUS = { new: ['New', 'warning'], open: ['Open', 'brand'], replied: ['Replied', 'success'], closed: ['Closed', 'neutral'] };
const TOPIC = { general: 'General', buying: 'Buying', selling: 'Selling', billing: 'Billing', partnership: 'Partnership', other: 'Other' };
const when = (d) => new Date(d).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const Thread = ({ id, onChange }) => {
  const [data, setData] = useState(null);
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [state, setState] = useState({ busy: '', error: '', ok: '' });

  useEffect(() => {
    setData(null);
    setReply('');
    api.get(`/admin/inbox/${id}`).then(({ data: d }) => { setData(d); setNote(d.ticket.note || ''); onChange(d.ticket); })
      .catch((err) => setState({ busy: '', error: err.response?.data?.message || 'Could not open it.', ok: '' }));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (body, key) => {
    setState({ busy: key, error: '', ok: '' });
    try {
      const { data: d } = await api.post(`/admin/inbox/${id}`, body);
      setData((x) => ({ ...x, ticket: d.ticket }));
      onChange(d.ticket);
      if (key === 'reply') setReply('');
      setState({ busy: '', error: '', ok: d.message });
    } catch (err) {
      const d = err.response?.data;
      if (d?.ticket) { setData((x) => ({ ...x, ticket: d.ticket })); onChange(d.ticket); }
      setState({ busy: '', error: d?.message || 'That didn’t work.', ok: '' });
    }
  };

  if (!data) return <div className="p-16 text-center"><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></div>;
  const t = data.ticket;
  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-ink">{t.name} <span className="font-normal text-ink-faint">#{t.ref}</span></p>
          <p className="truncate text-[12.5px] text-ink-soft">
            <a href={`mailto:${t.email}`} className="text-brand-700 hover:underline">{t.email}</a> · {TOPIC[t.topic] || 'General'} · {when(t.createdAt)}
            {t.user ? ` · signed in as a ${t.user.role}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {t.status !== 'closed'
            ? <Button size="sm" variant="ghost" loading={state.busy === 'close'} onClick={() => act({ action: 'status', status: 'closed' }, 'close')}>Close</Button>
            : <Button size="sm" variant="ghost" loading={state.busy === 'reopen'} onClick={() => act({ action: 'status', status: 'open' }, 'reopen')}>Reopen</Button>}
        </div>
      </div>
      <p className="whitespace-pre-wrap rounded-xl bg-canvas p-4 text-[14px] text-ink">{t.message}</p>
      {t.replies?.map((r, i) => (
        <div key={i} className="ml-6 rounded-xl border border-line p-4">
          <p className="mb-1 text-[12px] text-ink-faint">{r.by?.name || 'Our team'} · {when(r.at)}{r.sent === false ? ' · email not sent' : ''}</p>
          <p className="whitespace-pre-wrap text-[14px] text-ink">{r.text}</p>
        </div>
      ))}
      <div>
        <label htmlFor="inbox-reply" className="mb-1 block text-[13px] font-semibold text-ink">Reply by email</label>
        <Textarea id="inbox-reply" value={reply} onChange={(e) => setReply(e.target.value)} rows={5} maxLength={5000} placeholder={`Hi ${String(t.name || '').split(' ')[0]},…`} />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button loading={state.busy === 'reply'} disabled={reply.trim().length < 2} onClick={() => act({ action: 'reply', text: reply }, 'reply')}><Send size={14} /> Send reply</Button>
          <span className="text-[12px] text-ink-faint">Sent from the “Reply to a contact message” email template.</span>
        </div>
      </div>
      <div>
        <label htmlFor="inbox-note" className="mb-1 block text-[13px] font-semibold text-ink">Private note (our team only)</label>
        <div className="flex gap-2">
          <Input id="inbox-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          <Button variant="secondary" loading={state.busy === 'note'} onClick={() => act({ action: 'note', text: note }, 'note')}>Save</Button>
        </div>
      </div>
      {state.ok && <p className="rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800">{state.ok}</p>}
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
      {data.earlier?.length > 0 && (
        <p className="text-[12px] text-ink-faint">Earlier messages from this address: {data.earlier.map((e) => `#${e.ref} (${e.status})`).join(', ')}</p>
      )}
    </div>
  );
};

const AdminInbox = () => {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('open');
    if (id) setOpen(id);
  }, []);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), ...(status ? { status } : {}), ...(query ? { q: query } : {}) });
    api.get(`/admin/inbox?${params}`).then(({ data: d }) => setData(d)).catch((err) => setError(err.response?.data?.message || 'Could not load the inbox.'));
  }, [status, query, page]);
  useEffect(() => { load(); }, [load]);

  const changed = (ticket) => setData((d) => (d ? { ...d, messages: d.messages.map((m) => (m._id === ticket._id ? { ...m, ...ticket } : m)) } : d));
  const tabs = [['', 'Not closed'], ['new', 'New'], ['open', 'Open'], ['replied', 'Replied'], ['closed', 'Closed'], ['all', 'All']];

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Contact inbox</h1>
        <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">Messages from the contact form. Each one has a reference number; replying sends an email and marks it replied.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(([s, label]) => (
          <button key={s || 'active'} type="button" onClick={() => { setStatus(s); setPage(1); }}
            className={`rounded-full border px-3 py-1 text-[13px] font-medium ${status === s ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-line bg-surface text-ink-soft hover:text-ink'}`}>
            {label}{data?.counts?.[s] !== undefined ? ` · ${data.counts[s]}` : ''}
          </button>
        ))}
        <form onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); setPage(1); }} className="ml-auto flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, #ref or text" aria-label="Search messages" className="w-56" />
          <Button type="submit" variant="secondary"><Search size={14} /></Button>
        </form>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-[360px_1fr] [&>*]:min-w-0">
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          {!data ? <div className="p-12 text-center"><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></div>
            : data.messages.length === 0 ? <p className="p-10 text-center text-[14px] text-ink-soft">No messages.</p>
            : (
              <ul className="divide-y divide-line">
                {data.messages.map((m) => (
                  <li key={m._id}>
                    <button type="button" onClick={() => setOpen(m._id)} className={`block w-full px-4 py-3 text-left hover:bg-canvas ${open === m._id ? 'bg-brand-50' : ''}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-semibold text-ink">{m.name}</span>
                        <Badge tone={STATUS[m.status][1]}>{STATUS[m.status][0]}</Badge>
                      </span>
                      <span className="mt-0.5 block truncate text-[12.5px] text-ink-soft">{m.message}</span>
                      <span className="mt-0.5 block text-[11.5px] text-ink-faint">#{m.ref} · {when(m.lastActivityAt || m.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </section>
        <section className="rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          {open ? <Thread id={open} onChange={changed} /> : (
            <div className="flex flex-col items-center gap-2 p-16 text-center text-[14px] text-ink-soft"><Mail size={22} className="text-ink-faint" /> Pick a message to read and reply.</div>
          )}
        </section>
      </div>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} label="messages" />}
    </div>
  );
};

export default AdminInbox;
