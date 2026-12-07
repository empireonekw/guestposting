'use client';

import { useState } from 'react';
import { Store, ShoppingBag, Globe, ShieldCheck, Wallet } from 'lucide-react';
import api from '@/lib/api';
import useSession from '@/lib/useSession';
import Button from '@/components/ui/Button';

// A buyer turns their account into a seller account (POST
// /users/become-seller). Sellers can still buy, so nothing is lost.

const POINTS = [
  [ShoppingBag, 'Keep everything you have', 'Your orders, cart, saved sites, messages and balance stay. You can still buy guest posts; your purchases move to a “Purchases” tab next to your sales.'],
  [Globe, 'List your websites', 'Add a website by its domain and we fetch its numbers automatically. Set your price and you’re ready.'],
  [ShieldCheck, 'A quick check by our team', 'New sellers are approved by our team first. You can add your websites right away; they go live after approval.'],
  [Wallet, 'Get paid for each post', 'Buyers order from your sites, you publish the post, and you’re paid when the order is completed.'],
];

const StartSelling = () => {
  const { user } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/users/become-seller');
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('userInfo')) || {}; } catch { /* start fresh */ }
      localStorage.setItem('userInfo', JSON.stringify({ ...saved, ...data }));
      // A full load, so the menus switch to the seller ones.
      window.location.assign('/add-listing');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not switch your account. Please try again.');
      setBusy(false);
    }
  };

  if (user && user.role !== 'buyer') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-10 text-center shadow-[var(--shadow-card)]">
        <p className="text-[15px] text-ink">{user.role === 'seller' ? 'Your account is already a seller account.' : 'Team accounts can already add websites.'}</p>
        <Button href={user.role === 'seller' ? '/dashboard' : '/my-listings'} className="mt-5">Go to {user.role === 'seller' ? 'your dashboard' : 'websites'}</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-20">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-medium tracking-tight text-ink"><Store size={22} className="text-brand-600" /> Start selling</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-ink-soft">Own a website? Turn this account into a seller account and earn from guest posts. It takes one click.</p>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
        <ul className="space-y-5">
          {POINTS.map(([Icon, title, text]) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={17} /></span>
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold text-ink">{title}</span>
                <span className="mt-0.5 block text-[13.5px] text-ink-soft">{text}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] text-ink-faint">You can’t switch back to a buyer-only account, but you never need to: sellers can buy too.</p>
          <Button onClick={start} loading={busy} disabled={!user}>Switch to a seller account</Button>
        </div>
        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-danger" role="alert">{error}</p>}
      </section>
    </div>
  );
};

export default StartSelling;
