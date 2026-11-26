'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, ShoppingCart } from 'lucide-react';
import Button from '@/components/ui/Button';
import Flag from '@/components/ui/Flag';
import useSession from '@/lib/useSession';
import { money } from '@/lib/format';
import { unitText, KIND_INFO } from '@/data/services';

// Choosing a size (and a country) on a package page, then on to the order
// form. Signed-out visitors sign in first and come back to the form.
const OrderBox = ({ service, countries, initialCountry }) => {
  const router = useRouter();
  const { user } = useSession();
  const [option, setOption] = useState(service.options[0]?._id);
  const [country, setCountry] = useState(countries.some((c) => c.code === initialCountry) ? initialCountry : countries.length === 1 ? countries[0].code : '');
  const [error, setError] = useState('');
  const chosen = service.options.find((o) => o._id === option);

  const start = () => {
    if (countries.length && !country) { setError('Choose a country first.'); return; }
    const q = new URLSearchParams({ option, ...(country ? { country } : {}) });
    const target = `/order/service/${service.slug}?${q}`;
    router.push(user ? target : `/login?next=${encodeURIComponent(target)}`);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-pop)]">
      <fieldset>
        <legend className="text-[15px] font-semibold text-ink">Choose a size</legend>
        <div className="mt-3 space-y-2">
          {service.options.map((o) => (
            <label key={o._id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 ${option === o._id ? 'border-brand-500 bg-brand-50' : 'border-line hover:bg-canvas'}`}>
              <input type="radio" name="option" value={o._id} checked={option === o._id} onChange={() => setOption(o._id)} className="accent-brand-600" />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-ink">{o.name}</span>
                <span className="block text-[12px] text-ink-soft">
                  {unitText(service.kind, o.quantity)} · {money(Math.round((o.price / o.quantity) * 100) / 100)} per {KIND_INFO[service.kind].unit}
                </span>
              </span>
              <span className="text-[16px] font-bold tabular-nums text-ink">{money(o.price)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {countries.length > 1 && (
        <fieldset className="mt-4">
          <legend className="text-[13px] font-medium text-ink">Country</legend>
          <div className="mt-1.5 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
            {countries.map((c) => (
              <label key={c.code} className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] focus-within:ring-2 focus-within:ring-brand-500/40 ${country === c.code ? 'border-brand-500 bg-brand-50 font-semibold text-brand-800' : 'border-line text-ink-soft hover:bg-canvas'}`}>
                <input type="radio" name="country" value={c.code} checked={country === c.code} onChange={() => { setCountry(c.code); setError(''); }} className="sr-only" />
                <Flag code={c.code} name={c.name} /> {c.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {error && <p className="mt-1.5 text-[12px] font-medium text-danger">{error}</p>}
      <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
        <span className="text-[14px] text-ink-soft">Total</span>
        <span className="text-3xl font-bold tabular-nums text-ink">{money(chosen?.price)}</span>
      </div>
      <Button size="lg" className="mt-4 w-full" onClick={start} disabled={!chosen}><ShoppingCart size={16} /> Order</Button>
      {chosen && <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-soft"><Clock size={14} className="text-brand-600" /> Delivered within about {chosen.days} day{chosen.days === 1 ? '' : 's'} after our team starts</p>}
    </div>
  );
};

export default OrderBox;
