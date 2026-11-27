'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FolderKanban, FolderPlus, Loader2, Search, Link2, Share2, ChevronRight,
} from 'lucide-react';
import api from '@/lib/api';
import { hostOf } from '@/lib/format';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Dialog from '@/components/ui/Dialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import AgencyShell, { useMyAgency, AgencyLoading } from '@/components/agency/AgencyShell';

// Module 9: /agency/projects, the agency's client projects.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const ProjectDialog = ({ project, onClose, onSaved }) => {
  const [f, setF] = useState({
    name: project?.name || '', clientName: project?.clientName || '', website: project?.website || '', notes: project?.notes || '',
  });
  const [state, setState] = useState({ busy: false, error: '', field: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const err = (k) => (state.field === k ? state.error : '');
  const save = async (e) => {
    e?.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      const { data } = project ? await api.put(`/agency/projects/${project._id}`, f) : await api.post('/agency/projects', f);
      onSaved(data.project);
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not save the project.', field: d?.field || '' });
    }
  };
  return (
    <Dialog open onClose={onClose} title={project ? 'Edit project' : 'New project'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={state.busy}>{project ? 'Save' : 'Create project'}</Button></>}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Project name" htmlFor="pj-name" required error={err('name')}>
          <Input id="pj-name" value={f.name} onChange={set('name')} maxLength={120} placeholder="e.g. Acme – Q1 outreach" error={err('name')} autoFocus />
        </Field>
        <Field label="Client name" htmlFor="pj-client" hint="Printed on the client’s report." error={err('clientName')}>
          <Input id="pj-client" value={f.clientName} onChange={set('clientName')} maxLength={120} placeholder="Acme Ltd" error={err('clientName')} />
        </Field>
        <Field label="Client website" htmlFor="pj-site" error={err('website')}>
          <Input id="pj-site" value={f.website} onChange={set('website')} maxLength={300} placeholder="https://acme.com" error={err('website')} />
        </Field>
        <Field label="Notes" htmlFor="pj-notes" hint="For your team only." error={err('notes')}>
          <Textarea id="pj-notes" value={f.notes} onChange={set('notes')} maxLength={2000} rows={3} error={err('notes')} />
        </Field>
        {state.error && !state.field && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
};

const AgencyProjects = () => {
  const router = useRouter();
  const { data: me, error: meError } = useMyAgency();
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const seq = useRef(0);

  // /agency/projects?new=1 (from the overview) opens the form straight away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === '1') setCreating(true);
  }, []);

  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(() => {
      const q = new URLSearchParams({ archived: archived ? '1' : '0' });
      if (search.trim()) q.set('search', search.trim());
      api.get(`/agency/projects?${q}`)
        .then(({ data }) => { if (n === seq.current) { setList(data); setError(''); } })
        .catch((err) => { if (n === seq.current) setError(err.response?.data?.message || 'Could not load projects.'); });
    }, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [archived, search]);

  if (!me?.agency) return <AgencyLoading error={meError || (me && !me.agency ? 'You are not on an agency team.' : '')} />;

  return (
    <AgencyShell agency={me.agency} role={me.role} actions={me.agency.status === 'approved' && <Button onClick={() => setCreating(true)}><FolderPlus size={15} /> New project</Button>}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1" role="tablist">
          {[[false, 'Active'], [true, `Archived${list?.archived ? ` (${list.archived})` : ''}`]].map(([val, label]) => (
            <button key={String(val)} type="button" role="tab" aria-selected={archived === val} onClick={() => setArchived(val)}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${archived === val ? 'bg-brand-50 text-brand-800' : 'text-ink-soft hover:bg-line-soft hover:text-ink'}`}>
              {label}
            </button>
          ))}
        </div>
        <label className="relative sm:w-72">
          <span className="sr-only">Search projects</span>
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Project, client or website…" className="h-9 w-full rounded-lg border border-line bg-surface pl-8 pr-3 text-[13px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
        </label>
      </div>

      {error ? (
        <p className="rounded-2xl border border-line bg-surface p-12 text-center text-[14px] text-danger">{error}</p>
      ) : !list ? (
        <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
      ) : list.projects.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-14 text-center shadow-[var(--shadow-card)]">
          <FolderKanban size={32} strokeWidth={1.5} className="mx-auto mb-3 text-ink-faint" />
          <p className="text-[15px] font-medium text-ink">{search ? 'No projects match.' : archived ? 'No archived projects.' : 'No projects yet'}</p>
          {!search && !archived && <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-soft">Make one project per client. Choose it when you order, and you get a report for that client.</p>}
          {!search && !archived && <Button className="mt-4" onClick={() => setCreating(true)}><FolderPlus size={15} /> New project</Button>}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.projects.map((p) => (
            <li key={p._id}>
              <Link href={`/agency/projects/${p._id}`} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] hover:border-brand-300">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-ink">{p.name}</p>
                    <p className="truncate text-[12px] text-ink-faint">{[p.clientName, p.website && hostOf(p.website)].filter(Boolean).join(' · ') || 'No client details'}</p>
                  </div>
                  <ChevronRight size={16} className="mt-1 shrink-0 text-ink-faint group-hover:text-ink" />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-[12px] text-ink-soft">
                  <span className="tabular-nums"><span className="font-semibold text-ink">{p.counts?.orders || 0}</span> orders</span>
                  <span className="flex items-center gap-1 tabular-nums"><Link2 size={12} /> <span className="font-semibold text-ink">{p.counts?.live || 0}</span> live</span>
                  {p.counts?.packages > 0 && <span className="tabular-nums"><span className="font-semibold text-ink">{p.counts.packages}</span> packages</span>}
                  {p.shared && <Badge tone="brand"><Share2 size={11} /> Shared</Badge>}
                </div>
                <p className="mt-auto pt-3 text-[11px] text-ink-faint">{p.counts?.last ? `Last order ${day(p.counts.last)}` : `Created ${day(p.createdAt)}`}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <ProjectDialog
          onClose={() => { setCreating(false); if (window.location.search) router.replace('/agency/projects'); }}
          onSaved={(p) => router.push(`/agency/projects/${p._id}`)}
        />
      )}
    </AgencyShell>
  );
};

export default AgencyProjects;
