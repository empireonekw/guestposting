'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import LinkReport from '@/components/agency/LinkReport';

// Module 9: a project's white-label report. `projectId`: the agency's own
// view (date range, optional costs, print / save as PDF). `token`: the
// client's read-only link. The page is always light: it is a document.

const ReportView = ({ projectId, token }) => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [costs, setCosts] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (costs) q.set('costs', '1');
    setLoading(true);
    const path = token ? `/reports/${encodeURIComponent(token)}` : `/agency/projects/${projectId}/report`;
    const req = token
      ? fetch(`/api${path}?${q}`).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.message); return d; })
      : api.get(`${path}?${q}`).then(({ data }) => data).catch((err) => { throw new Error(err.response?.data?.message); });
    req
      .then((d) => { setReport(d); setError(''); })
      .catch((err) => setError(err.message || 'Could not load the report.'))
      .finally(() => setLoading(false));
  }, [projectId, token, from, to, costs]);

  useEffect(() => {
    if (!report) return;
    const name = report.project.title || report.project.clientName || report.project.name;
    document.title = `${name} · link report · ${report.agency.name}`;
  }, [report]);

  const input = 'h-9 rounded-lg border border-[#e6e3dc] bg-white px-2 text-[13px] text-[#111]';

  return (
    <div className="min-h-screen px-4 py-6 sm:py-10 print:bg-white print:p-0" style={{ background: '#f4f2ec', colorScheme: 'light' }}>
      <div className="mx-auto mb-5 flex max-w-[1000px] flex-wrap items-end gap-3 print:hidden">
        {projectId && (
          <Link href={`/agency/projects/${projectId}`} className="mr-auto inline-flex h-9 items-center gap-1 text-[13px] font-medium text-[#4b4b4b] hover:text-[#111]"><ArrowLeft size={14} /> Back to the project</Link>
        )}
        <label className="text-[12px] text-[#4b4b4b]">From<br /><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={input} /></label>
        <label className="text-[12px] text-[#4b4b4b]">To<br /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={input} /></label>
        {projectId && (
          <label className="flex h-9 items-center gap-2 text-[13px] text-[#111]">
            <input type="checkbox" checked={costs} onChange={(e) => setCosts(e.target.checked)} className="h-4 w-4" /> Show costs
          </label>
        )}
        <button type="button" onClick={() => window.print()} disabled={!report} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111] px-4 text-[13px] font-semibold text-white disabled:opacity-50">
          <Printer size={15} /> Print or save as PDF
        </button>
      </div>
      {projectId && costs && <p className="mx-auto mb-3 max-w-[1000px] text-[12px] text-[#7a7a7a] print:hidden">Costs are what your agency paid. Turn them off before sending the report to a client.</p>}
      {error ? (
        <p className="mx-auto max-w-[1000px] rounded-2xl bg-white p-12 text-center text-[14px] text-[#a3321f]">{error}</p>
      ) : !report ? (
        <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-[#7a7a7a]" /></div>
      ) : (
        <div className={loading ? 'opacity-60' : ''}><LinkReport report={report} /></div>
      )}
    </div>
  );
};

export default ReportView;
