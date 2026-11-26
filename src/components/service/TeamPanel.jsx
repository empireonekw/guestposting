'use client';

import { useEffect, useState } from 'react';
import { UserCheck, Mail, StickyNote } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { NoteAction } from '@/components/order/OrderActions';
import { money } from '@/lib/format';

// Only our team sees this: who does the work, what it costs, and notes.

const day = (d) => (d ? new Date(d).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

const TeamPanel = ({ order, onAct, busy }) => {
  const [people, setPeople] = useState({ team: [], partners: [] });
  const [cost, setCost] = useState(order.partnerCost ?? '');
  const [note, setNote] = useState('');
  const has = (a) => order.actions.includes(a);

  useEffect(() => {
    api.get('/admin/service-orders/people').then(({ data }) => setPeople(data)).catch(() => {});
  }, []);

  const value = order.assignee ? `${order.assignee.type}:${order.assignee.id}` : 'nobody:';
  const assign = (e) => {
    const [type, id] = e.target.value.split(':');
    onAct('assign', { type, id: id || undefined });
  };
  // Partners who do this kind of work come first.
  const partners = [...people.partners].sort((a, b) => Number(b.kinds?.includes(order.kind)) - Number(a.kinds?.includes(order.kind)));
  const addNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    if (!(await onAct('note', { text: note.trim() }))) setNote('');
  };

  return (
    <section className="rounded-2xl border border-brand-200 bg-surface p-5 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><UserCheck size={16} className="text-brand-600" /> Team only</h2>
      <p className="text-[12px] text-ink-faint">Buyer: {order.buyer?.name} ({order.buyer?.email})</p>

      <Field label="Who does it" htmlFor="tp-who" className="mt-4">
        <Select id="tp-who" value={value} onChange={assign} disabled={busy || !has('assign')}>
          <option value="nobody:">Nobody yet</option>
          {order.assignee && ![...people.team.map((p) => `team:${p._id}`), ...people.partners.map((p) => `partner:${p._id}`)].includes(value) && <option value={value}>{order.assignee.name}</option>}
          <optgroup label="Our team">{people.team.map((p) => <option key={p._id} value={`team:${p._id}`}>{p.name}</option>)}</optgroup>
          {partners.length > 0 && <optgroup label="Partners">{partners.map((p) => <option key={p._id} value={`partner:${p._id}`}>{p.name}</option>)}</optgroup>}
        </Select>
      </Field>
      {order.assignee?.type === 'partner' && has('email_partner') && (
        <div className="mt-2">
          {order.partnerEmailedAt && <p className="mb-1 text-[12px] text-ink-faint">Brief emailed {day(order.partnerEmailedAt)}</p>}
          {order.assignee.email
            ? <NoteAction label={order.partnerEmailedAt ? 'Email the brief again' : 'Email the brief'} icon={Mail} field="Note for the partner (optional)" required={false} min={0} hint={`Sent to ${order.assignee.email} with the order details, without the buyer’s name or account email.`} submitLabel="Send email" busy={busy} onSubmit={async ({ text }) => (await onAct('email_partner', { note: text || undefined }))?.message} />
            : <p className="text-[12px] text-amber-700">This partner has no email address.</p>}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); onAct('set_cost', { cost }); }} className="mt-4 flex items-end gap-2">
        <Field label={order.kind === 'link_package' ? 'Other costs' : 'What it costs us'} htmlFor="tp-cost" className="flex-1"><Input id="tp-cost" type="number" min="0" step="0.01" prefix="$" value={cost} onChange={(e) => setCost(e.target.value)} disabled={!has('set_cost')} /></Field>
        <Button type="submit" variant="secondary" loading={busy} disabled={!has('set_cost')}>Save</Button>
      </form>
      <dl className="mt-3 space-y-1 rounded-xl bg-canvas p-3 text-[13px]">
        <div className="flex justify-between"><dt className="text-ink-soft">Buyer pays</dt><dd className="tabular-nums">{money(order.money.paid)}</dd></div>
        {order.kind === 'link_package' && <div className="flex justify-between"><dt className="text-ink-soft">Websites ordered</dt><dd className="tabular-nums">−{money(order.money.siteCost)}</dd></div>}
        {order.money.partnerCost > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Costs</dt><dd className="tabular-nums">−{money(order.money.partnerCost)}</dd></div>}
        <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt>Left for us</dt><dd className={`tabular-nums ${order.money.margin < 0 ? 'text-danger' : 'text-ink'}`}>{order.money.margin < 0 ? '−' : ''}{money(Math.abs(order.money.margin))}</dd></div>
      </dl>

      <div className="mt-4">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink"><StickyNote size={14} /> Notes</h3>
        {order.internalNotes?.length > 0 && (
          <ul className="mt-2 space-y-2">
            {[...order.internalNotes].reverse().map((n, i) => (
              <li key={i} className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-950">
                <p className="whitespace-pre-wrap break-words">{n.text}</p>
                <p className="mt-0.5 text-[11px] text-amber-800">{n.by?.name || 'Team'} · {day(n.at)}</p>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addNote} className="mt-2 space-y-2">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="A note only our team sees" aria-label="Internal note" className="min-h-16" />
          <div className="flex justify-end"><Button type="submit" size="sm" variant="secondary" disabled={!note.trim()} loading={busy}>Add note</Button></div>
        </form>
      </div>
    </section>
  );
};

export default TeamPanel;
