'use client';

import { useRef, useState } from 'react';
import { Upload, Trash2 } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import AgencyShell, { useMyAgency, AgencyLoading } from '@/components/agency/AgencyShell';
import { ReportHeader } from '@/components/agency/LinkReport';
import { DEFAULT_BRAND_COLOR, MAX_LOGO_BYTES, canBrand } from '@/data/agency';

// Module 9: /agency/branding. The owner's logo, colour and report details.

const SWATCHES = ['#1F4D3A', '#111111', '#1E3A8A', '#7C2D12', '#0F766E', '#9D174D', '#4D7C0F', '#B45309'];

const Branding = ({ me, setMe }) => {
  const a = me.agency;
  const [f, setF] = useState({
    name: a.name, website: a.website, brandColor: a.brand.color || DEFAULT_BRAND_COLOR, contactEmail: a.brand.contactEmail, footer: a.brand.footer,
  });
  const [state, setState] = useState({ busy: false, error: '', field: '', saved: false });
  const [logo, setLogo] = useState({ busy: false, error: '' });
  const fileRef = useRef(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const err = (k) => (state.field === k ? state.error : '');
  const update = (agency) => setMe((d) => ({ ...d, agency }));

  const save = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '', saved: false });
    try {
      const { data } = await api.put('/agency', f);
      update(data.agency);
      setState({ busy: false, error: '', field: '', saved: true });
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not save.', field: d?.field || '', saved: false });
    }
  };

  const upload = async (file) => {
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) { setLogo({ busy: false, error: 'The logo can be at most 1 MB.' }); return; }
    setLogo({ busy: true, error: '' });
    const form = new FormData();
    form.append('logo', file);
    try {
      const { data } = await api.post('/agency/logo', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      update(data.agency);
      setLogo({ busy: false, error: '' });
    } catch (error) {
      setLogo({ busy: false, error: error.response?.data?.message || 'The upload failed.' });
    }
    if (fileRef.current) fileRef.current.value = '';
  };
  const removeLogo = async () => {
    setLogo({ busy: true, error: '' });
    try {
      const { data } = await api.delete('/agency/logo');
      update(data.agency);
      setLogo({ busy: false, error: '' });
    } catch (error) {
      setLogo({ busy: false, error: error.response?.data?.message || 'Could not remove the logo.' });
    }
  };

  const preview = {
    name: f.name || a.name,
    logoUrl: a.brand.logoUrl,
    color: /^#[0-9a-f]{6}$/i.test(f.brandColor) ? f.brandColor : DEFAULT_BRAND_COLOR,
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr] [&>*]:min-w-0">
      <div className="space-y-6">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-lg font-medium text-ink">Logo</h2>
          <p className="mb-4 mt-1 text-[13px] text-ink-soft">PNG, JPG or WebP, up to 1 MB. A wide logo on a transparent or white background prints best.</p>
          <div className="flex flex-wrap items-center gap-3">
            {a.brand.logoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={a.brand.logoUrl} alt="Your logo" className="h-14 max-w-[200px] rounded-lg border border-line bg-white object-contain p-1.5" />
              : <span className="flex h-14 w-28 items-center justify-center rounded-lg border border-dashed border-line text-[12px] text-ink-faint">No logo</span>}
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
            <Button variant="secondary" loading={logo.busy} onClick={() => fileRef.current?.click()}><Upload size={15} /> {a.brand.logoUrl ? 'Replace' : 'Upload'}</Button>
            {a.brand.logoUrl && <Button variant="ghost" onClick={removeLogo} disabled={logo.busy}><Trash2 size={15} /> Remove</Button>}
          </div>
          {logo.error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{logo.error}</p>}
        </section>

        <form onSubmit={save} className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-lg font-medium text-ink">Report details</h2>
          <Field label="Agency name" htmlFor="br-name" required error={err('name')}>
            <Input id="br-name" value={f.name} onChange={set('name')} maxLength={80} error={err('name')} />
          </Field>
          <Field label="Website" htmlFor="br-site" error={err('website')} hint="In the report footer.">
            <Input id="br-site" value={f.website} onChange={set('website')} maxLength={300} error={err('website')} />
          </Field>
          <Field label="Brand colour" htmlFor="br-color" error={err('brandColor')} hint="Used for the report’s heading line and links.">
            <div className="flex flex-wrap items-center gap-2">
              <input id="br-color" type="color" value={preview.color} onChange={set('brandColor')} className="h-10 w-12 cursor-pointer rounded-lg border border-line bg-surface p-1" aria-label="Pick a colour" />
              <Input value={f.brandColor} onChange={set('brandColor')} maxLength={7} className="w-28 font-mono uppercase" error={err('brandColor')} aria-label="Colour code" />
              <div className="flex gap-1.5">
                {SWATCHES.map((c) => (
                  <button key={c} type="button" onClick={() => setF((x) => ({ ...x, brandColor: c }))} aria-label={`Use ${c}`} title={c}
                    className={`h-7 w-7 rounded-full border-2 ${f.brandColor.toUpperCase() === c ? 'border-ink' : 'border-transparent'}`} style={{ background: c }} />
                ))}
              </div>
            </div>
          </Field>
          <Field label="Contact email on reports" htmlFor="br-email" error={err('contactEmail')} hint="Optional. Where your client can reach you.">
            <Input id="br-email" type="email" value={f.contactEmail} onChange={set('contactEmail')} maxLength={200} placeholder="reports@youragency.com" error={err('contactEmail')} />
          </Field>
          <Field label="Footer note" htmlFor="br-footer" error={err('footer')} hint="Optional, up to 300 characters. For example a disclaimer.">
            <Textarea id="br-footer" value={f.footer} onChange={set('footer')} maxLength={300} rows={2} error={err('footer')} />
          </Field>
          {state.error && !state.field && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
          <div className="flex items-center gap-3">
            <Button type="submit" loading={state.busy}>Save</Button>
            {state.saved && <span className="text-[13px] text-emerald-700">Saved.</span>}
          </div>
        </form>
      </div>
      <aside className="h-fit lg:sticky lg:top-24">
        <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Preview</p>
        <div className="rounded-2xl border border-line p-6" style={{ background: '#ffffff' }}>
          <ReportHeader agency={preview} title="Acme Ltd" subtitle="acme.com · All time" />
          <p className="mt-4 text-[12px]" style={{ color: '#7a7a7a' }}>
            Prepared by {preview.name}{f.website ? ` · ${f.website.replace(/^https?:\/\//, '')}` : ''}{f.contactEmail ? ` · ${f.contactEmail}` : ''}
          </p>
        </div>
      </aside>
    </div>
  );
};

const AgencyBranding = () => {
  const { data: me, error, setData } = useMyAgency();
  if (!me?.agency) return <AgencyLoading error={error || (me && !me.agency ? 'You are not on an agency team.' : '')} />;
  return (
    <AgencyShell agency={me.agency} role={me.role}>
      {canBrand(me.role)
        ? <Branding me={me} setMe={setData} />
        : <p className="rounded-2xl border border-line bg-surface p-10 text-center text-[14px] text-ink-soft">Only the agency owner can change the branding.</p>}
    </AgencyShell>
  );
};

export default AgencyBranding;
