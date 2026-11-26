'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CornerDownRight, Flag, MessageSquareReply, Pencil, Trash2, EyeOff } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Textarea } from '@/components/ui/Field';
import Stars from './Stars';

// One review for the people in it. role 'seller': answer it, edit or delete
// the answer, report the review. role 'buyer': report the seller's answer.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const Box = ({ label, value, onSave, onCancel, busy, min, max, error, placeholder, submit }) => {
  const [text, setText] = useState(value || '');
  const [own, setOwn] = useState('');
  const save = (e) => {
    e.preventDefault();
    if (text.trim().length < min) { setOwn(`Please write at least ${min} characters.`); return; }
    onSave(text.trim());
  };
  return (
    <form onSubmit={save} className="mt-3 space-y-2">
      <Textarea value={text} onChange={(e) => { setText(e.target.value); setOwn(''); }} maxLength={max} autoFocus aria-label={label} placeholder={placeholder} error={own || error} className="min-h-20" />
      {(own || error) && <p className="text-[12px] font-medium text-danger">{own || error}</p>}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button size="sm" type="submit" loading={busy}>{submit}</Button>
      </div>
    </form>
  );
};

const ReviewCard = ({ review, role, onChange, showOrder = false, plain = false }) => {
  const [mode, setMode] = useState(null); // 'reply' | 'report' | 'delete'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = (m) => { setMode(m); setError(''); };

  const run = async (request) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await request();
      onChange({ ...review, ...data });
      setMode(null);
    } catch (err) {
      setError(err.response?.data?.message || 'That didn’t work. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const saveReply = (text) => run(() => api.put(`/reviews/${review._id}/reply`, { text }));
  const removeReply = () => run(() => api.delete(`/reviews/${review._id}/reply`));
  const report = (reason) => run(() => api.post(`/reviews/${review._id}/report`, { reason }));

  const hidden = !!review.hidden;
  const canReport = !hidden && !review.report && (role === 'seller' || review.reply);

  return (
    <article className={plain ? '' : 'rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <Stars rating={review.rating} />
          {hidden && <Badge tone="danger"><EyeOff size={11} /> Hidden by our team</Badge>}
          {review.report && <Badge tone="warning"><Flag size={11} /> Reported, we{'’'}re looking at it</Badge>}
        </span>
        <span className="text-[12px] text-ink-faint">{day(review.createdAt)}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-[14px] text-ink">{review.comment}</p>
      <p className="mt-1.5 text-[12px] text-ink-faint">
        {role === 'buyer' ? 'Your review' : review.buyer?.name}{review.site ? ` · ${review.site}` : ''}
        {showOrder && review.order && <> · <Link href={`/orders/${review.order}`} className="font-medium text-brand-700 hover:underline">Open the order</Link></>}
      </p>
      {hidden && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">Not shown to anyone else and not counted in the rating. Reason: {review.hidden.reason}</p>}

      {review.reply && mode !== 'reply' && (
        <div className="mt-3 flex gap-2 rounded-xl bg-canvas p-3">
          <CornerDownRight size={15} className="mt-0.5 shrink-0 text-ink-faint" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-ink">{role === 'seller' ? 'Your reply' : 'The publisher replied'} <span className="font-normal text-ink-faint">{day(review.reply.at)}{review.reply.editedAt ? ' · edited' : ''}</span></p>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-ink-soft">{review.reply.text}</p>
          </div>
        </div>
      )}

      {mode === 'reply' && <Box label="Your reply" value={review.reply?.text} onSave={saveReply} onCancel={() => setMode(null)} busy={busy} min={2} max={1000} error={error} placeholder="Everyone can read your reply." submit={review.reply ? 'Save' : 'Post reply'} />}
      {mode === 'report' && <Box label="What is wrong" onSave={report} onCancel={() => setMode(null)} busy={busy} min={10} max={500} error={error} placeholder={role === 'seller' ? 'What is wrong with this review? Only our team reads this.' : 'What is wrong with the reply? Only our team reads this.'} submit="Send report" />}
      {mode === 'delete' && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-[13px] text-ink-soft">
          {error && <span className="mr-auto text-danger">{error}</span>}
          <span>Delete your reply?</span>
          <Button size="sm" variant="ghost" onClick={() => setMode(null)} disabled={busy}>Keep it</Button>
          <Button size="sm" variant="danger" onClick={removeReply} loading={busy}>Delete</Button>
        </div>
      )}

      {!mode && (
        <div className="mt-2 flex flex-wrap gap-1">
          {role === 'seller' && !hidden && !review.reply && <Button size="sm" variant="secondary" onClick={() => open('reply')}><MessageSquareReply size={14} /> Reply</Button>}
          {role === 'seller' && !hidden && review.reply && <Button size="sm" variant="ghost" onClick={() => open('reply')}><Pencil size={13} /> Edit reply</Button>}
          {role === 'seller' && review.reply && <Button size="sm" variant="ghost" onClick={() => open('delete')}><Trash2 size={13} /> Delete reply</Button>}
          {canReport && <Button size="sm" variant="ghost" onClick={() => open('report')}><Flag size={13} /> {role === 'seller' ? 'Report review' : 'Report reply'}</Button>}
        </div>
      )}
    </article>
  );
};

export default ReviewCard;
