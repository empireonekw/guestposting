'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UploadCloud, AlertCircle, CheckCircle2, Loader2, X, FileSpreadsheet, Download, Store } from 'lucide-react';
import api from '@/lib/api';
import useSession from '@/lib/useSession';
import becomeSeller from '@/lib/becomeSeller';
import Button from '@/components/ui/Button';
import ListingForm from '@/components/listing/ListingForm';
import QuickAdd from '@/components/listing/QuickAdd';
import { TEMPLATE_COLUMNS, MAX_UPLOAD_ROWS } from '@/data/listingTemplate';

// A buyer who opens this page: one click turns the account into a seller
// account, then the page shows the normal add-website tabs.
const SwitchToSelling = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = async () => {
    setBusy(true);
    setError('');
    try {
      await becomeSeller();
      window.location.reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not switch your account. Please try again.');
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-2xl pb-16">
      <h1 className="text-2xl font-medium tracking-tight text-ink">Add your website</h1>
      <section className="mt-5 rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Store size={19} /></span>
          <div>
            <p className="text-[15px] font-semibold text-ink">Start selling guest posts on your site</p>
            <p className="mt-1 text-[13.5px] text-ink-soft">One click turns your account into a seller account. Your orders, cart, saved sites and messages stay, and you can still buy. Our team approves new sellers; your websites go live after that.</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={start} loading={busy}>Start selling and add my site</Button>
          <Button variant="ghost" href="/start-selling">Learn more</Button>
        </div>
        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-danger" role="alert">{error}</p>}
      </section>
    </div>
  );
};

const AddListing = () => {
  const { user } = useSession();
  if (user?.role === 'buyer') return <SwitchToSelling />;
  return <AddListingForms />;
};

const AddListingForms = () => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('quick');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  // Rows the server could not import: [{ row, url, message }]
  const [bulkErrors, setBulkErrors] = useState([]);

  const createListing = async (payload) => {
    await api.post('/listings', payload);
    router.push('/my-listings');
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setAlert({ type: 'error', message: 'Choose your filled-in template (.xlsx or .csv) first.' });
      return;
    }
    const data = new FormData();
    data.append('file', file);
    setLoading(true);
    try {
      const res = await api.post('/listings/bulk', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setBulkErrors(res.data.errors || []);
      setAlert({ type: res.data.errors?.length ? 'error' : 'success', message: res.data.message || 'Upload complete.' });
      setFile(null);
    } catch (err) {
      setBulkErrors(err.response?.data?.errors || []);
      setAlert({ type: 'error', message: err.response?.data?.message || 'Bulk upload failed. Please check the file matches the template.' });
    }
    setLoading(false);
  };

  const tab = (id, label) => (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      aria-pressed={activeTab === id}
      className={`rounded-md px-5 py-1.5 text-[13px] font-medium transition-all ${
        activeTab === id ? 'border border-line bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className={`mx-auto pb-16 ${activeTab === 'quick' ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <div className="mb-6">
        <h1 className="text-2xl font-medium tracking-tight text-ink">Add a website</h1>
        <p className="mt-1 text-sm text-ink-soft">Our team reviews every website before buyers can see it.</p>
      </div>

      <div className="mb-6 flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg border border-line bg-line-soft p-1">
        {tab('quick', 'Add by domain')}
        {tab('manual', 'One website, full form')}
        {tab('bulk', 'Bulk upload (Excel)')}
      </div>

      {activeTab === 'quick' ? (
        <QuickAdd />
      ) : activeTab === 'manual' ? (
        <ListingForm mode="create" onSubmit={createListing} />
      ) : (
        <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
          {alert && (
            <div className={`flex items-start gap-3 rounded-lg border p-4 ${alert.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {alert.type === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <AlertCircle size={18} className="mt-0.5 shrink-0" />}
              <p className="flex-1 text-[13px] font-medium">{alert.message}</p>
              <button type="button" onClick={() => setAlert(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100"><X size={16} /></button>
            </div>
          )}

          <div className="rounded-lg border border-line bg-canvas p-4">
            <h2 className="text-[14px] font-medium text-ink">1. Download the template</h2>
            <p className="mt-1 text-[13px] text-ink-soft">
              One row per website. The Excel file has dropdowns, a “How to fill it in” tab and the lists of niches, countries and languages to copy from.
              Row 2 is an example (example.com); it is skipped, so you can leave it.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="/api/listings/template" download className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-[13px] font-semibold text-on-brand hover:bg-brand-700">
                <Download size={14} /> Excel template (.xlsx)
              </a>
              <a href="/listing-template.csv" download className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-[13px] font-semibold text-ink hover:bg-line-soft">
                <Download size={14} /> CSV template
              </a>
            </div>
            <h2 className="mt-5 text-[14px] font-medium text-ink">2. Fill it in, then upload it below</h2>
            <p className="mt-1 text-[13px] text-ink-soft">Only <strong>website</strong> and <strong>price</strong> are required. We fill in the niche, language, country, DR, traffic size, referring domains, spam score and domain age for free. DA, PA and Moz spam score are filled in automatically too. Our team checks every site before buyers see it. Rows with a problem are listed below with the reason; the rest are added.</p>
            <details className="mt-3">
              <summary className="cursor-pointer text-[13px] font-semibold text-brand-700">What goes in each column</summary>
              <dl className="mt-3 space-y-1.5 text-[13px]">
                {TEMPLATE_COLUMNS.map((c) => (
                  <div key={c.key} className="grid gap-1 sm:grid-cols-[minmax(0,13rem)_1fr]">
                    <dt><code className="rounded border border-line bg-surface px-1.5 py-0.5 text-[11px] text-ink">{c.key}</code>{c.required && <span className="ml-1.5 text-[11px] font-semibold text-danger">required</span>}</dt>
                    <dd className="text-ink-soft">{c.text}{c.example ? <span className="text-ink-faint"> e.g. {c.example}</span> : null}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>
          <button
            type="button"
            onClick={() => document.getElementById('csvInput').click()}
            className="group flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-canvas p-10 text-center transition-all hover:border-brand-500 hover:bg-brand-50/30"
          >
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface shadow-sm">
              {file ? <FileSpreadsheet size={24} className="text-emerald-500" strokeWidth={1.5} /> : <UploadCloud size={24} className="text-brand-600" strokeWidth={1.5} />}
            </span>
            <span className="mb-1 text-sm font-medium text-ink">{file ? file.name : 'Click to choose your filled-in template'}</span>
            <span className="text-[12px] text-ink-soft">Excel (.xlsx) or CSV · up to 2 MB and {MAX_UPLOAD_ROWS.toLocaleString('en-US')} websites</span>
          </button>
          <input id="csvInput" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden" onChange={(e) => setFile(e.target.files[0])} />


          <button
            type="button"
            onClick={handleBulkUpload}
            disabled={loading || !file}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink py-2.5 text-[13px] font-medium text-on-dark shadow-sm transition-all hover:bg-slate-800 disabled:bg-line disabled:text-ink-faint disabled:shadow-none"
          >
            {loading ? <><Loader2 size={16} className="animate-spin" /> Uploading…</> : 'Upload websites'}
          </button>

          {bulkErrors.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-red-200 bg-red-50/50">
              <p className="border-b border-red-200 px-4 py-3 text-[13px] font-semibold text-red-800">
                These rows were not imported. Fix them and upload just those rows again.
              </p>
              <ul className="max-h-64 divide-y divide-red-100 overflow-y-auto">
                {bulkErrors.map((e) => (
                  <li key={e.row} className="px-4 py-2 text-[13px] text-red-800">
                    <span className="font-semibold">Row {e.row}</span>
                    {e.url && <span className="text-red-700"> ({e.url})</span>}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AddListing;
