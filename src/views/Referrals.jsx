'use client';

import { useEffect, useState } from 'react';
import { Loader2, Copy, Check, Gift } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { money } from '@/lib/format';

// Refer a friend (Module 12): my link, and the friends who signed up with it.

const STATUS = { signed_up: ['Signed up', 'neutral'], earned: ['Reward earned', 'warning'], paid: ['Reward paid', 'success'], void: ['Cancelled', 'danger'] };

const Referrals = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    api.get('/referrals').then(({ data: d }) => setData(d)).catch((err) => setError(err.response?.data?.message || 'Could not load your referrals.'));
  }, []);
  if (!data) {
    return error
      ? <p className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-12 text-center text-[14px] text-danger">{error}</p>
      : <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>;
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your link:', data.link);
    }
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Refer a friend</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-ink-soft">
          Share your link. When a friend signs up with it and their first paid order is completed, you earn <strong className="text-ink">{money(data.reward)}</strong> credit on your balance.
        </p>
      </div>

      {!data.enabled && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">The referral program is paused at the moment. Friends who signed up earlier still count.</p>}

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <p className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-ink"><Gift size={16} className="text-brand-600" /> Your link</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input readOnly value={data.link} aria-label="Your referral link" onFocus={(e) => e.target.select()} className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-[14px] text-ink" />
          <Button onClick={copy}>{copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy link</>}</Button>
        </div>
        <p className="mt-2 text-[12.5px] text-ink-faint">Your code: <span className="font-semibold text-ink">{data.code}</span>. The link works for 30 days after your friend first opens it.</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-3 [&>*]:min-w-0">
        {[['Friends signed up', data.totals.signedUp], ['Rewards earned', money(data.totals.earned)], ['Rewards paid', money(data.totals.paid)]].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{value}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <h2 className="border-b border-line px-5 py-3 text-[15px] font-medium text-ink">Your friends</h2>
        {data.referrals.length === 0 ? <p className="p-10 text-center text-[14px] text-ink-soft">Nobody yet. Share your link to get started.</p> : (
          <ul className="divide-y divide-line">
            {data.referrals.map((r) => (
              <li key={r._id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-ink">{r.name}</span>
                  <span className="text-[12px] text-ink-faint">Joined {new Date(r.joinedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </span>
                <span className="flex items-center gap-2">
                  {r.reward > 0 && <span className="text-[13px] font-semibold tabular-nums text-ink">{money(r.reward)}</span>}
                  <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-[12px] text-ink-faint">Rules: one reward per friend, for their first completed paid order. Signing yourself up, or the same person twice, doesn’t count, and our team may cancel such referrals. See the Terms for details.</p>
    </div>
  );
};

export default Referrals;
