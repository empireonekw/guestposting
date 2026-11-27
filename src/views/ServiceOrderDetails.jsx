'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, Loader2, CheckCircle2, AlertCircle, X, Clock, Check, Play, Send, CalendarPlus, XCircle, AlertTriangle, HelpCircle, Pencil, RotateCcw,
} from 'lucide-react';
import api from '@/lib/api';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Flag from '@/components/ui/Flag';
import { Checkbox, Field, Select, Textarea } from '@/components/ui/Field';
import { NoteAction } from '@/components/order/OrderActions';
import { FileLink, FilePicker } from '@/components/order/OrderFiles';
import ArticleView from '@/components/order/ArticleView';
import BriefFields, { checkBrief, showFirst } from '@/components/service/BriefFields';
import OrderItems from '@/components/service/OrderItems';
import TeamPanel from '@/components/service/TeamPanel';
import ServiceChat from '@/components/service/ServiceChat';
import { criteriaText } from '@/components/service/ServiceParts';
import { money } from '@/lib/format';
import {
  BRIEF_FIELDS, fieldShown, KIND_INFO, SO_LABEL, SO_ADMIN_LABEL, SO_TONE, unitText,
} from '@/data/services';

// One package or service order (Module 8), for its buyer and for our team.

const when = (d) => (d ? new Date(d).toLocaleString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const dayOf = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : '');

const EVENT_TEXT = {
  ordered: 'Order placed',
  details_sent: 'Details sent',
  started: 'Our team started',
  resumed: 'Back in progress',
  info_requested: 'We asked for details',
  extended: 'Deadline moved',
  late: 'Deadline passed',
  delivered: 'Delivered',
  fix_requested: 'Fix requested',
  reopened: 'Back in progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  link_lost: 'Link problem found',
  assigned: 'Assigned',
  cost_set: 'Cost set',
  partner_emailed: 'Brief emailed to the partner',
  site_ordered: 'Website ordered',
};
const WHO = { buyer: 'Buyer', team: 'Our team', system: 'Automatic' };

const Row = ({ label, children }) => (
  <div className="grid gap-1 py-2.5 sm:grid-cols-[170px_1fr] sm:gap-4">
    <dt className="text-[13px] text-ink-faint">{label}</dt>
    <dd className="min-w-0 break-words text-[14px] text-ink">{children}</dd>
  </div>
);

const Tracker = ({ order }) => {
  const steps = [['Ordered', order.createdAt], ['Started', order.startedAt], ['Delivered', order.deliveredAt], ['Completed', order.completedAt]];
  const current = steps.findIndex(([, at]) => !at);
  return (
    <ol className="flex items-start" aria-label="Order progress">
      {steps.map(([label, at], i) => {
        const done = !!at;
        const active = order.status !== 'cancelled' && i === current;
        return (
          <li key={label} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
            {i > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${done ? 'bg-brand-500' : 'bg-line'}`} />}
            <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-[12px] font-semibold ${done ? 'border-brand-600 bg-brand-600 text-on-brand' : active ? 'border-brand-600 bg-surface text-brand-700' : 'border-line bg-surface text-ink-faint'}`}>
              {done ? <Check size={14} strokeWidth={3} /> : i + 1}
            </span>
            <span className={`mt-2 text-[12px] font-medium ${done || active ? 'text-ink' : 'text-ink-faint'}`}>{label}</span>
            <span className="text-[11px] text-ink-faint">{dayOf(at)}</span>
          </li>
        );
      })}
    </ol>
  );
};

const statusLine = (o) => {
  const team = !o.viewer.isBuyer;
  switch (o.status) {
    case 'new': return team ? 'New order. Check the details, then start it or ask the buyer for more.' : 'Our team checks your order and starts it. You can still change the details or cancel.';
    case 'needs_info': return team ? `Waiting for the buyer: ${o.infoRequest || ''}` : `We need something from you: ${o.infoRequest || ''}`;
    case 'in_progress': {
      const due = o.dueAt ? ` ${o.late ? 'Was expected' : 'Expected'} by ${dayOf(o.dueAt)}.` : '';
      return team ? `In progress.${due}` : `Our team is working on it.${due}`;
    }
    case 'delivered': return team ? `Delivered. The buyer is checking it; it is approved automatically on ${dayOf(o.reviewBy)}.` : `Delivered. Please check it by ${dayOf(o.reviewBy)}, or it is approved automatically.`;
    case 'completed': return `Completed ${dayOf(o.completedAt)}${o.completedBy === 'auto' ? ' (approved automatically)' : ''}.${o.guaranteeUntil ? ` Links are checked every month until ${new Date(o.guaranteeUntil).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}.` : ''}`;
    case 'cancelled': return `Cancelled ${dayOf(o.cancelledAt)}${o.cancelReason ? `: ${o.cancelReason}` : '.'}`;
    default: return '';
  }
};

const InfoForm = ({ order, onAct, busy }) => {
  const [open, setOpen] = useState(order.status === 'needs_info');
  const [values, setValues] = useState(order.brief || {});
  const [targets, setTargets] = useState(order.targets?.length ? order.targets.map(({ url, anchor }) => ({ url, anchor })) : [{ url: '', anchor: '' }]);
  const [errors, setErrors] = useState({});
  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}><Pencil size={15} /> Change the details</Button>;
  const submit = async (e) => {
    e.preventDefault();
    const err = checkBrief(order.kind, values, targets);
    setErrors(err);
    if (Object.keys(err).length) { showFirst(err); return; }
    const res = await onAct('send_info', { brief: values, targets });
    if (res?.field) { setErrors({ [res.field]: res.message }); showFirst({ [res.field]: res.message }); }
    if (!res) setOpen(false);
  };
  return (
    <form onSubmit={submit} noValidate className="w-full space-y-4 rounded-xl border border-line bg-canvas p-4">
      <BriefFields kind={order.kind} values={values} set={(k, v) => { setValues((x) => ({ ...x, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); }} errors={errors} targets={targets} setTargets={setTargets} max={order.option.quantity} />
      <div className="flex justify-end gap-2">
        {order.status === 'new' && <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>}
        <Button type="submit" loading={busy}><Send size={15} /> {order.status === 'needs_info' ? 'Send details' : 'Save details'}</Button>
      </div>
    </form>
  );
};

const DeliverForm = ({ order, onAct, busy }) => {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [file, setFile] = useState(null);
  const [short, setShort] = useState(false);
  const [error, setError] = useState('');
  const total = order.option.quantity;
  const missing = order.live < total;
  if (!open) return <Button onClick={() => setOpen(true)}><CheckCircle2 size={16} /> Deliver to the buyer</Button>;
  const submit = async (e) => {
    e.preventDefault();
    const res = await onAct('deliver', { note: note.trim() || undefined, fileId: file?.fileId, short });
    if (res) setError(res.message);
  };
  return (
    <form onSubmit={submit} className="w-full space-y-3 rounded-xl border border-line bg-canvas p-4">
      <p className="text-[14px] font-medium text-ink">{order.live} of {unitText(order.kind, total)} live</p>
      <Field label="Note to the buyer" htmlFor="dl-n" required={missing}><Textarea id="dl-n" value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} maxLength={3000} /></Field>
      <FilePicker orderId={order._id} base="service-orders" kind="report" value={file} onChange={setFile} label="Attach a report" />
      {missing && <Checkbox label={`Deliver now with ${order.live} of ${total}`} description="Explain what is missing in the note." checked={short} onChange={(e) => { setShort(e.target.checked); setError(''); }} />}
      {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={busy}>Deliver</Button></div>
    </form>
  );
};

const ExtendForm = ({ onAct, busy }) => {
  const [days, setDays] = useState('3');
  return (
    <div className="flex items-center gap-2">
      <Select value={days} onChange={(e) => setDays(e.target.value)} aria-label="Extra days" className="h-10 w-28">{[1, 2, 3, 5, 7, 14, 30].map((d) => <option key={d} value={d}>{d} day{d === 1 ? '' : 's'}</option>)}</Select>
      <Button variant="secondary" loading={busy} onClick={() => onAct('extend', { days: Number(days) })}><CalendarPlus size={15} /> Move deadline</Button>
    </div>
  );
};

const NextStep = ({ order, onAct, busy }) => {
  const has = (a) => order.actions.includes(a);
  const noteAct = (action) => async ({ text }) => (await onAct(action, { reason: text || undefined, note: text || undefined }))?.message;
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <h2 className="text-[15px] font-medium text-ink">Next step</h2>
      <p className={`mt-1 whitespace-pre-wrap text-[14px] ${order.late || order.status === 'needs_info' ? 'font-medium text-amber-700' : 'text-ink-soft'}`}>{statusLine(order)}</p>
      {order.deliveryNote && ['delivered', 'completed'].includes(order.status) && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-canvas p-3.5 text-[14px] text-ink">{order.deliveryNote}</p>}
      {order.report?.fileId && <FileLink file={order.report} className="mt-3" />}
      <div className="mt-4 flex flex-wrap items-start gap-2">
        {has('start') && <Button loading={busy} onClick={() => onAct('start')}><Play size={15} /> Start work</Button>}
        {has('resume') && <Button variant="secondary" loading={busy} onClick={() => onAct('resume')}><RotateCcw size={15} /> Carry on without it</Button>}
        {has('deliver') && <DeliverForm order={order} onAct={onAct} busy={busy} />}
        {has('ask_info') && <NoteAction label="Ask the buyer" icon={HelpCircle} field="What do you need?" hint="The buyer gets an email." onSubmit={noteAct('ask_info')} busy={busy} submitLabel="Send question" />}
        {has('approve') && <Button loading={busy} onClick={() => onAct('approve')}><CheckCircle2 size={16} /> Approve and complete</Button>}
        {has('request_fix') && <NoteAction label={'Something’s wrong'} icon={AlertTriangle} field="What needs fixing?" hint={`Our team fixes it within ${order.rules.fixDays} days.`} onSubmit={noteAct('request_fix')} busy={busy} submitLabel="Ask for a fix" />}
        {has('complete') && !has('approve') && <Button variant="secondary" loading={busy} onClick={() => onAct('complete')}><CheckCircle2 size={15} /> Mark completed</Button>}
        {has('reopen') && <Button variant="secondary" loading={busy} onClick={() => onAct('reopen')}><RotateCcw size={15} /> Back to work</Button>}
        {has('extend') && <ExtendForm onAct={onAct} busy={busy} />}
        {has('send_info') && <InfoForm key={`${order.status}-${order.infoRequest || ''}`} order={order} onAct={onAct} busy={busy} />}
        {has('cancel') && <NoteAction label="Cancel order" icon={XCircle} variant="ghost" field="Reason (optional)" required={false} min={0} onSubmit={noteAct('cancel')} busy={busy} submitLabel="Cancel order" />}
        {has('team_cancel') && !has('cancel') && <NoteAction label="Cancel order (team)" icon={XCircle} variant="ghost" field="Reason" hint="The buyer sees this." onSubmit={noteAct('team_cancel')} busy={busy} submitLabel="Cancel order" />}
      </div>
    </section>
  );
};

const ServiceOrderDetails = () => {
  const { id } = useParams();
  const router = useRouter();
  const [order, setOrder] = useState(null);
  const [taxonomy, setTaxonomy] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast((t) => (t?.message === message ? null : t)), 6000);
  };

  const load = async () => {
    try {
      const { data } = await api.get(`/service-orders/${id}`);
      setOrder(data);
    } catch (err) {
      if (err.response?.status === 404) router.push('/service-orders');
      else setError(err.response?.data?.message || 'Could not load the order.');
    }
  };
  useEffect(() => {
    load();
    api.get('/taxonomy').then(({ data }) => setTaxonomy(data)).catch(() => {});
    // New messages and progress, while the tab is open.
    const t = setInterval(() => {
      if (document.hidden) return;
      api.get(`/service-orders/${id}`).then(({ data }) => setOrder((o) => (o && JSON.stringify(o) === JSON.stringify(data) ? o : data))).catch(() => {});
    }, 15000);
    return () => clearInterval(t);
  }, [id]);

  // Runs one action. Returns { message, field } when it failed.
  const act = async (action, fields = {}, { quiet = false } = {}) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/service-orders/${id}/action`, { action, ...fields });
      setOrder(data.order);
      if (!quiet) notify('success', data.message);
      return undefined;
    } catch (err) {
      const res = { message: err.response?.data?.message || 'That didn’t work. Please try again.', field: err.response?.data?.field };
      notify('error', res.message);
      if (err.response?.status === 409) load();
      return res;
    } finally {
      setBusy(false);
    }
  };

  if (error) return <p className="mx-auto max-w-xl p-10 text-center text-[14px] text-ink-soft">{error}</p>;
  if (!order) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 size={28} className="animate-spin text-brand-500" /></div>;

  const team = order.viewer.isTeam;
  const label = order.viewer.isBuyer ? SO_LABEL : SO_ADMIN_LABEL;
  const country = taxonomy?.countries?.find((c) => c.code === order.country);

  return (
    <div className="mx-auto max-w-7xl pb-20">
      {toast && (
        <div role="status" className={`fixed left-1/2 top-6 z-[110] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-start gap-3 rounded-xl border p-4 shadow-[var(--shadow-pop)] ${toast.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <AlertCircle size={18} className="mt-0.5 shrink-0" />}
          <p className="flex-1 text-[13px] font-medium">{toast.message}</p>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100"><X size={16} /></button>
        </div>
      )}
      <Link href={team && !order.viewer.isBuyer ? '/admin/service-orders' : '/service-orders'} className="mb-5 inline-flex items-center gap-2 text-[13px] font-medium text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> {team && !order.viewer.isBuyer ? 'All package & service orders' : 'Packages & services'}
      </Link>

      <header className="mb-5 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-medium tracking-tight text-ink sm:text-2xl">{order.name}</h1>
              <Badge tone={SO_TONE[order.status]}>{label[order.status]}</Badge>
              {order.late && <Badge tone="warning"><Clock size={11} /> Late</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[13px] text-ink-faint">
              Order #{String(order._id).slice(-6).toUpperCase()} · {KIND_INFO[order.kind].label} · {order.option.name} ·
              {order.country && <><Flag code={order.country} name={country?.name} /> {country?.name} ·</>} placed {when(order.createdAt)}
              {order.clientName && <> · client <span className="text-ink-soft">{order.clientName}</span></>}
              {order.project?.name && <> · project {order.viewer.isBuyer ? <Link href={`/agency/projects/${order.project._id}`} className="text-brand-700 hover:underline">{order.project.name}</Link> : <span className="text-ink-soft">{order.project.name}</span>}</>}
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            {order.discount > 0 && (
              <p className="text-[13px] tabular-nums text-ink-faint">
                <span className="line-through">{money(order.price)}</span>
                {order.discount - (order.agencyDiscount || 0) > 0.001 && <> · coupon {order.coupon?.code} −{money(Math.round((order.discount - (order.agencyDiscount || 0)) * 100) / 100)}</>}
                {order.agencyDiscount > 0 && <> · agency pricing −{money(order.agencyDiscount)}</>}
              </p>
            )}
            <p className="text-2xl font-bold tabular-nums text-ink">{money(order.price - order.discount)}</p>
            <p className="text-[12px] text-ink-faint">{order.paymentStatus === 'paid' ? 'Paid' : 'Payment not taken yet'}</p>
          </div>
        </div>
        <div className="mt-6"><Tracker order={order} /></div>
      </header>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-8">
          <NextStep order={order} onAct={act} busy={busy} />
          <OrderItems order={order} onAct={act} busy={busy} />

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <h2 className="mb-1 text-[15px] font-medium text-ink">Order details</h2>
            <dl className="divide-y divide-line">
              {order.criteria && <Row label="What the package promises">{criteriaText(order.criteria, taxonomy).join(' · ')}</Row>}
              {order.targets.map((t, i) => <Row key={i} label={`Link ${i + 1}`}><span className="block">{t.anchor}</span><a href={t.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-[13px] text-brand-700 hover:underline">{t.url}</a></Row>)}
              {BRIEF_FIELDS[order.kind].filter((f) => fieldShown(f, order.brief) && order.brief[f.key]).map((f) => (
                <Row key={f.key} label={f.label.replace(/\?$/, '')}>
                  {f.type === 'article' ? <ArticleView html={order.brief[f.key]} domain={order.brief.companyName} />
                    : f.type === 'choice' ? f.choices.find(([v]) => v === order.brief[f.key])?.[1]
                      : <span className="whitespace-pre-wrap">{order.brief[f.key]}</span>}
                </Row>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <h2 className="mb-3 text-[15px] font-medium text-ink">History</h2>
            <ol className="relative space-y-3 border-l border-line pl-5">
              {[...order.events].reverse().map((ev, i) => (
                <li key={i} className="relative">
                  <span className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${ev.internal ? 'bg-amber-400' : 'bg-brand-500'}`} aria-hidden="true" />
                  <p className="text-[14px] text-ink">{EVENT_TEXT[ev.type] || ev.type}{ev.internal && <span className="ml-1.5 text-[11px] text-amber-700">team only</span>}</p>
                  <p className="text-[12px] text-ink-faint">{WHO[ev.role] || ev.role} · {when(ev.at)}</p>
                  {ev.note && <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-ink-soft">{ev.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-4">
          {team && order.money && <TeamPanel order={order} onAct={act} busy={busy} />}
          <ServiceChat order={order} busy={busy} onSend={(body) => act('message', body, { quiet: true })} />
        </div>
      </div>
    </div>
  );
};

export default ServiceOrderDetails;
