'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Send, Clock, Users } from 'lucide-react';
import api from '@/lib/api';
import useSession from '@/lib/useSession';
import Button from '@/components/ui/Button';
import Flag from '@/components/ui/Flag';
import { Field, Input, Select } from '@/components/ui/Field';
import CouponField from '@/components/buying/CouponField';
import { useAgencyCheckout, agencyOff, ProjectSelect, AgencyDiscountLine } from '@/components/agency/AgencyCheckout';
import BriefFields, { checkBrief, showFirst } from '@/components/service/BriefFields';
import { money } from '@/lib/format';
import { unitText } from '@/data/services';

// The one-form order page for a package or service (Module 8).

const PlaceServiceOrder = () => {
  const { slug } = useParams();
  const router = useRouter();
  const { user } = useSession();
  const [service, setService] = useState(null);
  const [countries, setCountries] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [optionId, setOptionId] = useState('');
  const [country, setCountry] = useState('');
  const [values, setValues] = useState({});
  const [targets, setTargets] = useState([{ url: '', anchor: '' }]);
  const [clientName, setClientName] = useState('');
  const [coupon, setCoupon] = useState(null);
  const agency = useAgencyCheckout();
  const [projectId, setProjectId] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    Promise.all([api.get(`/services/${slug}`), api.get('/taxonomy').catch(() => ({ data: {} }))])
      .then(([{ data }, { data: tax }]) => {
        setService(data);
        setOptionId(data.options.some((o) => o._id === q.get('option')) ? q.get('option') : data.options[0]?._id);
        setCountries((tax.countries || []).filter((c) => data.countries.includes(c.code)));
        setCountry(data.countries.includes(q.get('country')) ? q.get('country') : data.countries.length === 1 ? data.countries[0] : '');
      })
      .catch((err) => setLoadError(err.response?.data?.message || 'Could not load this package.'));
  }, [slug]);

  const set = (k, v) => { setValues((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); setFormError(''); };
  const changeTargets = (t) => { setTargets(t); setErrors((e) => ({ ...e, targets: undefined })); };

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <p className="text-[15px] text-ink-soft">{loadError}</p>
        <Button href="/packages" variant="secondary" className="mt-4">See all packages</Button>
      </div>
    );
  }
  if (!service) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 size={26} className="animate-spin text-brand-500" /></div>;

  const option = service.options.find((o) => o._id === optionId) || service.options[0];
  const forOthers = user && user.role !== 'buyer';
  const countryName = countries.find((c) => c.code === country)?.name;

  const changeOption = (id) => {
    setOptionId(id);
    setCoupon(null);
    const max = service.options.find((o) => o._id === id)?.quantity || 1;
    if (targets.length > max) setTargets(targets.slice(0, max));
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = checkBrief(service.kind, values, targets);
    if (service.countries.length && !country) err.country = 'Choose a country.';
    setErrors(err);
    if (Object.keys(err).length) { showFirst(err); return; }
    setSending(true);
    try {
      const { data } = await api.post('/service-orders', {
        serviceId: service._id,
        optionId: option._id,
        country: country || undefined,
        brief: values,
        ...(service.kind === 'link_package' ? { targets } : {}),
        clientName: clientName.trim() || undefined,
        projectId: projectId || undefined,
        ...(coupon ? { couponCode: coupon.code } : {}),
      });
      router.push(`/service-orders/${data._id}`);
    } catch (e2) {
      const message = e2.response?.data?.message || 'Could not place the order. Please try again.';
      const field = e2.response?.data?.field;
      if (field && document.getElementById(`sf-${field}`)) { setErrors({ [field]: message }); showFirst({ [field]: message }); } else setFormError(message);
      if (field === 'couponCode') setCoupon(null);
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl pb-20">
      <Link href={`/packages/${service.slug}`} className="mb-5 inline-flex items-center gap-2 text-[13px] font-medium text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> Back to {service.name}
      </Link>
      <h1 className="text-2xl font-medium tracking-tight text-ink">Order: {service.name}</h1>
      <p className="mt-1 text-[14px] text-ink-soft">Fill in this one form. Our team checks it and starts the work.</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <form id="service-form" onSubmit={submit} noValidate className="min-w-0 space-y-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
          <BriefFields kind={service.kind} values={values} set={set} errors={errors} targets={targets} setTargets={changeTargets} max={option.quantity} />
          <ProjectSelect info={agency} value={projectId} onChange={setProjectId} id="sf-project" />
          <Field label={agency ? 'Client name (optional)' : 'Client or project (optional)'} htmlFor="sf-clientName" hint={agency && projectId ? 'Leave empty to use the project’s client name.' : forOthers ? 'Ordering for a client? Only you and our team see this.' : 'For your own records.'}>
            <Input id="sf-clientName" value={clientName} onChange={(e) => setClientName(e.target.value)} maxLength={120} />
          </Field>
        </form>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-[15px] font-medium text-ink">Your order</h2>
            <Field label="Size" htmlFor="so-size" className="mt-3">
              <Select id="so-size" value={option._id} onChange={(e) => changeOption(e.target.value)}>
                {service.options.map((o) => <option key={o._id} value={o._id}>{o.name} · {money(o.price)}</option>)}
              </Select>
            </Field>
            {countries.length > 0 && (
              <Field label="Country" htmlFor="sf-country" className="mt-3" error={errors.country} required>
                {countries.length === 1 ? (
                  <p id="sf-country" className="flex items-center gap-2 text-[14px] text-ink"><Flag code={country} name={countryName} /> {countryName}</p>
                ) : (
                  <div className="flex items-center gap-2">
                    {country && <Flag code={country} name={countryName} />}
                    <Select id="sf-country" value={country} onChange={(e) => { setCountry(e.target.value); setErrors((x) => ({ ...x, country: undefined })); }} error={errors.country}>
                      <option value="">Choose…</option>
                      {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                    </Select>
                  </div>
                )}
              </Field>
            )}
            <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
              <span className="text-[14px] text-ink-soft">Total</span>
              <span className="text-right">
                {(coupon || agencyOff(agency, coupon ? coupon.total : option.price) > 0) && <span className="block text-[13px] tabular-nums text-ink-faint line-through">{money(option.price)}</span>}
                <span className="text-2xl font-bold tabular-nums text-ink">{money((coupon ? coupon.total : option.price) - agencyOff(agency, coupon ? coupon.total : option.price))}</span>
              </span>
            </div>
            <AgencyDiscountLine info={agency} amount={coupon ? coupon.total : option.price} className="mt-2" />
            <div className="mt-3"><CouponField key={option._id} body={{ serviceId: service._id, optionId: option._id }} applied={coupon} onApply={setCoupon} /></div>
            <ul className="mt-4 space-y-2 text-[13px] text-ink-soft">
              <li className="flex gap-2"><Users size={15} className="mt-0.5 shrink-0 text-brand-600" /> Our team confirms every order before work starts. Until then you can cancel it yourself.</li>
              <li className="flex gap-2"><Clock size={15} className="mt-0.5 shrink-0 text-brand-600" /> {unitText(service.kind, option.quantity)} within about {option.days} day{option.days === 1 ? '' : 's'} after we start</li>
            </ul>
            {formError && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{formError}</p>}
            <Button type="submit" form="service-form" size="lg" className="mt-4 w-full" loading={sending}><Send size={16} /> Place order</Button>
            <p className="mt-3 text-[12px] text-ink-faint">
              By placing the order you agree to our <Link href="/terms" target="_blank" className="font-medium text-brand-700 hover:underline">Terms</Link> and{' '}
              <Link href="/refund-policy" target="_blank" className="font-medium text-brand-700 hover:underline">Refund Policy</Link>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default PlaceServiceOrder;
