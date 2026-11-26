'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink, Plus, Pencil, Trash2, RefreshCw, Globe, ListPlus,
} from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import SitePicker from './SitePicker';
import { money } from '@/lib/format';
import { KIND_INFO, ITEM_LABEL, ITEM_TONE, ITEM_STATUSES, unitText } from '@/data/services';
import { LINK_PROBLEM_TEXT, STATUS_LABEL } from '@/data/orderStatus';

// The links, publications or directory listings of one order: what the buyer
// gets, and for our team the place to record them.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : '');

const checkText = (c) => {
  if (!c?.at) return 'Not checked yet';
  if (c.verdict === 'ok') return `Checked ${day(c.at)}: fine`;
  const what = (c.problems || []).map((p) => LINK_PROBLEM_TEXT[p] || p).join('; ') || c.error || c.verdict;
  return `Checked ${day(c.at)}: ${what}`;
};

const ItemDialog = ({ order, item, onAct, onClose, busy }) => {
  const isPackage = order.kind === 'link_package';
  const t = order.targets?.[0];
  const [f, setF] = useState(item
    ? { label: item.label || '', url: item.url || '', status: item.status, note: item.note || '', targetUrl: item.targetUrl || '', anchorText: item.anchorText || '' }
    : { label: '', url: '', status: 'live', note: '', targetUrl: isPackage ? t?.url || '' : '', anchorText: isPackage ? t?.anchor || '' : '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setError(''); };
  const save = async (e) => {
    e?.preventDefault();
    const res = await onAct(item ? 'update_item' : 'add_item', { ...f, itemId: item?._id });
    if (res) setError(res.message);
    else onClose();
  };
  return (
    <Dialog open onClose={onClose} title={item ? 'Edit' : `Add a ${KIND_INFO[order.kind].unit}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy}>Save</Button></>}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Name" htmlFor="it-l" hint={isPackage ? 'The website' : 'The news site or directory'}><Input id="it-l" value={f.label} onChange={set('label')} maxLength={200} /></Field>
        <Field label="Live URL" htmlFor="it-u"><Input id="it-u" value={f.url} onChange={set('url')} placeholder="https://" /></Field>
        {isPackage && (
          <>
            {order.targets?.length > 1 && (
              <Field label="Buyer’s page" htmlFor="it-t">
                <Select id="it-t" value={order.targets.findIndex((x) => x.url === f.targetUrl && x.anchor === f.anchorText)} onChange={(e) => { const x = order.targets[Number(e.target.value)]; if (x) setF((p) => ({ ...p, targetUrl: x.url, anchorText: x.anchor })); }}>
                  <option value={-1}>Other</option>
                  {order.targets.map((x, i) => <option key={i} value={i}>{x.anchor} → {x.url}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Target URL" htmlFor="it-tu"><Input id="it-tu" value={f.targetUrl} onChange={set('targetUrl')} /></Field>
            <Field label="Anchor text" htmlFor="it-a"><Input id="it-a" value={f.anchorText} onChange={set('anchorText')} maxLength={200} /></Field>
          </>
        )}
        <Field label="Status" htmlFor="it-s" hint={f.status === 'live' ? 'We open the page now to check it.' : undefined}>
          <Select id="it-s" value={f.status} onChange={set('status')}>{ITEM_STATUSES.map((s) => <option key={s} value={s}>{ITEM_LABEL[s]}</option>)}</Select>
        </Field>
        <Field label="Note (the buyer sees it)" htmlFor="it-n"><Input id="it-n" value={f.note} onChange={set('note')} maxLength={500} /></Field>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
        <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
      </form>
    </Dialog>
  );
};

const BulkDialog = ({ order, onAct, onClose, busy }) => {
  const [lines, setLines] = useState('');
  const [status, setStatus] = useState(order.kind === 'link_package' ? 'planned' : 'live');
  const [error, setError] = useState('');
  const save = async () => {
    const res = await onAct('add_items', { lines, status });
    if (res) setError(res.message);
    else onClose();
  };
  return (
    <Dialog open size="lg" onClose={onClose} title="Paste a list" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy} disabled={!lines.trim()}>Add</Button></>}>
      <div className="space-y-3">
        <Field label="One per line" htmlFor="bl-t" hint="A URL, or “Name, URL”. URLs that are already there are skipped."><Textarea id="bl-t" value={lines} onChange={(e) => { setLines(e.target.value); setError(''); }} className="min-h-48 font-mono text-[13px]" placeholder={'Yelp, https://www.yelp.com/biz/…\nhttps://www.hotfrog.com/company/…'} /></Field>
        <Field label="Status" htmlFor="bl-s"><Select id="bl-s" value={status} onChange={(e) => setStatus(e.target.value)}>{['planned', 'submitted', ...(order.kind === 'link_package' ? [] : ['live'])].map((s) => <option key={s} value={s}>{ITEM_LABEL[s]}</option>)}</Select></Field>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
      </div>
    </Dialog>
  );
};

const OrderItems = ({ order, onAct, busy }) => {
  const [editing, setEditing] = useState(null); // item, 'new', 'bulk' or 'pick'
  const has = (a) => order.actions.includes(a);
  const team = order.viewer.isTeam;
  const total = order.option?.quantity || 0;
  const pct = total ? Math.min(100, Math.round((order.live / total) * 100)) : 0;
  const info = KIND_INFO[order.kind];
  if (!order.items.length && !has('add_item')) return null;
  const remove = (i) => { if (window.confirm(`Remove ${i.label || i.url}?`)) onAct('remove_item', { itemId: i._id }); };

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-ink">{info.units[0].toUpperCase() + info.units.slice(1)}</h2>
        <p className="text-[13px] tabular-nums text-ink-soft"><span className="font-semibold text-ink">{order.live}</span> of {unitText(order.kind, total)} live</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line-soft" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Delivered so far">
        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
      </div>

      {has('add_item') && (
        <div className="mt-4 flex flex-wrap gap-2">
          {has('place_order') && <Button size="sm" onClick={() => setEditing('pick')}><Globe size={14} /> Pick a website</Button>}
          <Button size="sm" variant="secondary" onClick={() => setEditing('new')}><Plus size={14} /> Add a {info.unit}</Button>
          <Button size="sm" variant="secondary" onClick={() => setEditing('bulk')}><ListPlus size={14} /> Paste a list</Button>
          {order.items.some((i) => !i.order && i.url) && <Button size="sm" variant="ghost" loading={busy} onClick={() => onAct('check_items')}><RefreshCw size={14} /> Check pages</Button>}
        </div>
      )}

      {order.items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-ink-faint">Nothing added yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
          {order.items.map((i) => (
            <li key={i._id} className="flex items-start gap-3 px-3.5 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-medium text-ink">
                  <span className="break-all">{i.label || i.url}</span>
                  <Badge tone={ITEM_TONE[i.status]}>{ITEM_LABEL[i.status]}</Badge>
                  {i.order && <Badge>{money(i.order.price)} · {STATUS_LABEL[i.order.status] || i.order.status || 'Order removed'}</Badge>}
                </p>
                {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex max-w-full items-center gap-1 text-[13px] text-brand-700 hover:underline"><span className="truncate">{i.url}</span><ExternalLink size={11} className="shrink-0" /></a>}
                {i.targetUrl && <p className="break-all text-[12px] text-ink-faint">{i.anchorText ? `“${i.anchorText}” → ` : 'Links to '}{i.targetUrl}</p>}
                {i.note && <p className="text-[12px] text-ink-soft">{i.note}</p>}
                {team && (i.url || i.order) && (
                  <p className={`text-[12px] ${i.check?.verdict === 'problem' ? 'font-medium text-danger' : 'text-ink-faint'}`}>
                    {i.url && checkText(i.check)}
                    {i.order && <>{i.url ? ' · ' : ''}<Link href={`/orders/${i.order._id}`} className="font-medium text-brand-700 hover:underline">Open order</Link>{i.order.seller ? ` · ${i.order.seller}` : ''}{i.order.dueAt && i.status === 'planned' ? ` · due ${day(i.order.dueAt)}` : ''}</>}
                  </p>
                )}
              </div>
              {team && has('update_item') && (
                <span className="flex shrink-0 gap-1">
                  {!i.order && i.url && <button type="button" onClick={() => onAct('check_items', { itemId: i._id })} disabled={busy} aria-label="Check this page" title="Check this page" className="rounded-lg p-2 text-ink-faint hover:bg-line-soft hover:text-ink"><RefreshCw size={14} /></button>}
                  {!i.order && <button type="button" onClick={() => setEditing(i)} aria-label="Edit" title="Edit" className="rounded-lg p-2 text-ink-faint hover:bg-line-soft hover:text-ink"><Pencil size={14} /></button>}
                  {(!i.order || !i.order.status || i.order.status === 'cancelled') && <button type="button" onClick={() => remove(i)} disabled={busy} aria-label="Remove" title="Remove" className="rounded-lg p-2 text-ink-faint hover:bg-red-50 hover:text-danger"><Trash2 size={14} /></button>}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing === 'pick' && <SitePicker order={order} onAct={onAct} busy={busy} onClose={() => setEditing(null)} />}
      {editing === 'bulk' && <BulkDialog order={order} onAct={onAct} busy={busy} onClose={() => setEditing(null)} />}
      {editing && !['pick', 'bulk'].includes(editing) && <ItemDialog order={order} item={editing === 'new' ? null : editing} onAct={onAct} busy={busy} onClose={() => setEditing(null)} />}
    </section>
  );
};

export default OrderItems;
