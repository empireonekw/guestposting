'use client';

import { useState } from 'react';
import { Palmtree } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';

// Vacation mode: pause new orders until a date.

const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const nice = (d) => new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const VacationCard = ({ vacation, openOrders = 0, onChange }) => {
  const [editing, setEditing] = useState(false);
  const [until, setUntil] = useState(iso(vacation.until));
  const [message, setMessage] = useState(vacation.message || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState({});

  const save = async (body) => {
    setBusy(true);
    setError({});
    try {
      const { data } = await api.put('/seller/vacation', body);
      onChange(data);
      setEditing(false);
      if (!data.active) { setUntil(''); setMessage(''); }
    } catch (err) {
      const d = err.response?.data;
      setError({ [d?.field === 'until' || d?.field === 'message' ? d.field : 'form']: d?.message || 'Could not save. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`rounded-3xl border p-6 shadow-[var(--shadow-card)] ${vacation.active ? 'border-amber-200 bg-amber-50' : 'border-line bg-surface'}`}>
      <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><Palmtree size={18} className={vacation.active ? 'text-amber-700' : 'text-ink-faint'} /> Vacation mode</h2>
      {vacation.active ? (
        <p className="mt-1 text-[14px] text-amber-900">
          On{vacation.until ? <> until <strong>{nice(vacation.until)}</strong></> : ', until you turn it off'}. Your sites stay visible but can{'’'}t be ordered.
        </p>
      ) : (
        <p className="mt-1 text-[14px] text-ink-soft">Going away? Pause new orders. Your sites stay visible with the date you{'’'}re back.</p>
      )}
      {openOrders > 0 && (
        <p className="mt-2 text-[13px] text-ink-soft">You have {openOrders} open order{openOrders === 1 ? '' : 's'}. Their deadlines don{'’'}t change: publish or decline them before you go.</p>
      )}

      {editing ? (
        <form onSubmit={(e) => { e.preventDefault(); save({ on: true, until: until || undefined, message: message.trim() || undefined }); }} className="mt-4 space-y-3">
          <Field label="Back on" htmlFor="vac-until" hint="Leave empty to switch it off yourself" error={error.until}>
            <Input id="vac-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} error={error.until} />
          </Field>
          <Field label="Message for buyers" htmlFor="vac-msg" hint="Optional" error={error.message}>
            <Textarea id="vac-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={200} className="min-h-16" placeholder="e.g. Back soon, orders open again on Monday." error={error.message} />
          </Field>
          {error.form && <p className="text-[13px] font-medium text-danger">{error.form}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setEditing(false); setError({}); }} disabled={busy}>Cancel</Button>
            <Button type="submit" loading={busy}>{vacation.active ? 'Save' : 'Turn on'}</Button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {vacation.active ? (
            <>
              <Button onClick={() => save({ on: false })} loading={busy}>I{'’'}m back</Button>
              <Button variant="secondary" onClick={() => setEditing(true)} disabled={busy}>Change</Button>
            </>
          ) : <Button variant="secondary" onClick={() => setEditing(true)}>Turn on</Button>}
          {error.form && <p className="w-full text-[13px] font-medium text-danger">{error.form}</p>}
        </div>
      )}
    </section>
  );
};

export default VacationCard;
