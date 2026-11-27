'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, FileText, Share2, Pencil, Archive, ArchiveRestore, Trash2, Plus, Loader2, ExternalLink, Copy, Check, Link2, X,
} from 'lucide-react';
import api from '@/lib/api';
import { money, hostOf } from '@/lib/format';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Dialog from '@/components/ui/Dialog';
import { Field, Input, Checkbox } from '@/components/ui/Field';
import AgencyShell, { useMyAgency, AgencyLoading } from '@/components/agency/AgencyShell';
import { ProjectDialog } from '@/views/AgencyProjects';
import { STATUS_LABEL, STATUS_TONE, LINK_STATUS_LABEL, LINK_STATUS_TONE } from '@/data/orderStatus';
import { SO_LABEL, SO_TONE } from '@/data/services';
import { PRODUCT_LABEL } from '@/data/products';
import { canManageProjects } from '@/data/agency';

// Module 9: /agency/projects/[id], one client project.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const CopyButton = ({ text, label = 'Copy link' }) => {
  const [done, setDone] = useState(false);
  return (
    <Button variant="secondary" size="sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { window.prompt('Copy this link', text); }
    }}>
      {done ? <Check size={14} /> : <Copy size={14} />} {done ? 'Copied' : label}
    </Button>
  );
};

const ShareDialog = ({ project, onClose, onSaved }) => {
  const [title, setTitle] = useState(project.shareTitle || '');
  const [link, setLink] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const call = async (body) => {
    setState({ busy: true, error: '' });
    try {
      const { data } = await api.post(`/agency/projects/${project._id}/share`, body);
      setLink(data.link || '');
      onSaved(data.project);
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: error.response?.data?.message || 'Could not change the link.' });
    }
  };
  return (
    <Dialog open onClose={onClose} title="Share the report with your client">
      <div className="space-y-4">
        <p className="text-[13px] text-ink-soft">
          The client opens a read-only report with your logo and the links&rsquo; current state. No account needed, no prices, and our name isn&rsquo;t on it. Anyone with the link can open it, so send it only to your client.
        </p>
        <Field label="Report title" htmlFor="sh-title" hint="Optional. Shown at the top of the report.">
          <Input id="sh-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={`${project.clientName || project.name}: link building report`} />
        </Field>
        {link ? (
          <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
            <p className="mb-2 text-[12px] font-semibold text-brand-800">Copy the link now. For safety we don&rsquo;t show it again; you can make a new one any time.</p>
            <p className="mb-2 break-all font-mono text-[12px] text-ink">{link}</p>
            <div className="flex gap-2"><CopyButton text={link} /><Button size="sm" variant="ghost" href={link} target="_blank" rel="noopener"><ExternalLink size={14} /> Open</Button></div>
          </div>
        ) : project.shared ? (
          <p className="rounded-xl bg-line-soft px-3 py-2 text-[13px] text-ink-soft">
            Sharing is on. Opened {project.shareViews} time{project.shareViews === 1 ? '' : 's'}{project.shareLastViewedAt ? `, last on ${day(project.shareLastViewedAt)}` : ''}.
          </p>
        ) : null}
        {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {project.shared ? (
            <>
              <Button size="sm" variant="secondary" loading={state.busy} onClick={() => call({ on: true, title, rotate: false })}>Save title</Button>
              <Button size="sm" variant="secondary" loading={state.busy} onClick={() => call({ on: true, title })}>Make a new link</Button>
              <Button size="sm" variant="ghost" loading={state.busy} onClick={() => { setLink(''); call({ on: false }); }}>Turn sharing off</Button>
            </>
          ) : (
            <Button size="sm" loading={state.busy} onClick={() => call({ on: true, title })}><Share2 size={14} /> Make the link</Button>
          )}
        </div>
        {project.shared && <p className="text-[12px] text-ink-faint">A new link stops the old one working. Turning sharing off stops it straight away.</p>}
      </div>
    </Dialog>
  );
};

const AddOrdersDialog = ({ project, onClose, onDone }) => {
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState({});
  const [state, setState] = useState({ busy: false, error: '' });
  useEffect(() => {
    api.get('/agency/unfiled').then(({ data: d }) => setData(d)).catch((err) => setState({ busy: false, error: err.response?.data?.message || 'Could not load your orders.' }));
  }, []);
  const key = (r) => `${r.type}:${r._id}`;
  const rows = data ? [...data.orders, ...data.packages].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) : [];
  const chosen = rows.filter((r) => picked[key(r)]);
  const save = async () => {
    setState({ busy: true, error: '' });
    try {
      for (const type of ['order', 'service']) {
        const ids = chosen.filter((r) => r.type === type).map((r) => r._id);
        // eslint-disable-next-line no-await-in-loop
        if (ids.length) await api.put('/agency/file', { type, ids, projectId: project._id });
      }
      onDone();
    } catch (error) {
      setState({ busy: false, error: error.response?.data?.message || 'Could not add the orders.' });
    }
  };
  return (
    <Dialog open size="lg" onClose={onClose} title={`Add orders to ${project.name}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={state.busy} disabled={!chosen.length}>Add {chosen.length || ''} {chosen.length === 1 ? 'order' : 'orders'}</Button></>}>
      <p className="mb-3 text-[13px] text-ink-soft">Orders not in a project yet, newest first. Your own orders from before you joined the agency are here too.</p>
      {!data ? (
        state.error ? <p className="p-6 text-center text-[13px] text-danger">{state.error}</p> : <div className="p-10 text-center"><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></div>
      ) : rows.length === 0 ? (
        <p className="p-6 text-center text-[13px] text-ink-faint">Every order is already in a project.</p>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {rows.map((r) => (
            <li key={key(r)} className="px-3 py-2.5">
              <Checkbox
                checked={!!picked[key(r)]}
                onChange={(e) => setPicked((p) => ({ ...p, [key(r)]: e.target.checked }))}
                label={<span className="font-medium">{r.title} <span className="font-normal text-ink-faint">· {r.type === 'order' ? PRODUCT_LABEL[r.product] : r.option || 'Package'}</span></span>}
                description={`${day(r.createdAt)}${r.by ? ` · ${r.by}` : ''}${r.clientName ? ` · ${r.clientName}` : ''} · ${r.type === 'order' ? STATUS_LABEL[r.status] || r.status : SO_LABEL[r.status] || r.status}`}
              />
            </li>
          ))}
        </ul>
      )}
      {state.error && data && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
    </Dialog>
  );
};

const AgencyProject = () => {
  const { id } = useParams();
  const router = useRouter();
  const { data: me, error: meError } = useMyAgency();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // edit | share | add
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api.get(`/agency/projects/${id}`)
      .then(({ data: d }) => { setData(d); setError(''); })
      .catch((err) => setError(err.response?.data?.message || 'Could not load the project.'));
  }, [id, reload]);

  if (!me?.agency || (!data && !error)) return <AgencyLoading error={meError} />;
  if (error) return <AgencyShell agency={me.agency} role={me.role}><AgencyLoading error={error} /></AgencyShell>;

  const { project, orders, packages, role } = data;
  const manager = canManageProjects(role);
  const setProject = (p) => setData((d) => ({ ...d, project: { ...d.project, ...p } }));

  const archive = async () => {
    try {
      const { data: d } = await api.put(`/agency/projects/${project._id}`, { archived: !project.archived });
      setProject(d.project);
    } catch (err) {
      window.alert(err.response?.data?.message || 'Could not change the project.');
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete ${project.name}? This can’t be undone.`)) return;
    try {
      await api.delete(`/agency/projects/${project._id}`);
      router.push('/agency/projects');
    } catch (err) {
      window.alert(err.response?.data?.message || 'Could not delete the project.');
    }
  };
  const unfile = async (row) => {
    if (!window.confirm(`Take ${row.title} out of this project? The order itself isn’t changed.`)) return;
    try {
      await api.put('/agency/file', { type: row.type, ids: [row._id], projectId: null });
      setReload((r) => r + 1);
    } catch (err) {
      window.alert(err.response?.data?.message || 'Could not change the order.');
    }
  };

  const live = orders.filter((o) => o.liveLink && ['published', 'completed'].includes(o.status)).length;

  return (
    <AgencyShell agency={me.agency} role={me.role}>
      <Link href="/agency/projects" className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-ink-soft hover:text-ink"><ArrowLeft size={14} /> All projects</Link>
      <section className="mb-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-medium text-ink">{project.name}</h2>
              {project.archived && <Badge>Archived</Badge>}
              {project.shared && <Badge tone="brand"><Share2 size={11} /> Shared with client</Badge>}
            </div>
            <p className="mt-1 text-[13px] text-ink-soft">
              {project.clientName || 'No client name'}
              {project.website && <> · <a href={project.website} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">{hostOf(project.website)}</a></>}
              {' '}· {orders.length} order{orders.length === 1 ? '' : 's'} · {live} live
            </p>
            {project.notes && <p className="mt-3 max-w-2xl whitespace-pre-line rounded-xl bg-line-soft px-3 py-2 text-[13px] text-ink-soft">{project.notes}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button href={`/agency-report/${project._id}`} target="_blank"><FileText size={15} /> Report</Button>
            {manager && !project.archived && <Button variant="secondary" onClick={() => setDialog('share')}><Share2 size={15} /> Share</Button>}
            <Button variant="secondary" onClick={() => setDialog('edit')}><Pencil size={15} /> Edit</Button>
            {manager && (
              <Button variant="ghost" onClick={archive}>{project.archived ? <><ArchiveRestore size={15} /> Restore</> : <><Archive size={15} /> Archive</>}</Button>
            )}
            {manager && !orders.length && !packages.length && <Button variant="ghost" onClick={remove}><Trash2 size={15} /> Delete</Button>}
          </div>
        </div>
      </section>

      <section className="mb-6 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h3 className="text-lg font-medium text-ink">Links</h3>
          {!project.archived && (
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setDialog('add')}><Plus size={14} /> Add existing orders</Button>
              <Button size="sm" href="/sites"><Link2 size={14} /> Order a link</Button>
            </div>
          )}
        </div>
        {orders.length === 0 ? (
          <p className="p-10 text-center text-[14px] text-ink-faint">No orders yet. Choose this project when you order, or add orders you already placed.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="bg-canvas text-left text-[11px] uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-2 font-semibold">Site</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Anchor → target</th>
                  <th className="px-3 py-2 font-semibold">Ordered</th>
                  <th className="px-3 py-2 text-right font-semibold">Paid</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o._id} className="align-top">
                    <td className="px-5 py-3">
                      {o.canOpen ? <Link href={`/orders/${o._id}`} className="font-semibold text-ink hover:text-brand-700">{o.title}</Link> : <span className="font-semibold text-ink">{o.title}</span>}
                      <span className="block text-[11px] text-ink-faint">{PRODUCT_LABEL[o.product]}{o.by ? ` · ${o.by}` : ''}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status] || o.status}</Badge>
                      {o.liveLink && o.linkStatus && <Badge tone={LINK_STATUS_TONE[o.linkStatus]} className="ml-1">{LINK_STATUS_LABEL[o.linkStatus] || o.linkStatus}</Badge>}
                      {o.liveLink && <a href={o.liveLink} target="_blank" rel="noopener noreferrer" className="mt-1 block max-w-[220px] truncate text-[11px] text-brand-700 hover:underline">{o.liveLink}</a>}
                    </td>
                    <td className="max-w-[240px] px-3 py-3 text-ink-soft">
                      <span className="block truncate">{o.anchorText || '–'}</span>
                      <span className="block truncate text-[11px] text-ink-faint">{o.targetUrl ? hostOf(o.targetUrl) + (o.targetUrl.replace(/^https?:\/\/[^/]+/, '') || '') : ''}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-soft">{day(o.createdAt)}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-ink">{o.paid !== undefined ? money(o.paid) : '–'}</td>
                    <td className="px-3 py-3 text-right">
                      {o.canOpen && !project.archived && (
                        <button type="button" onClick={() => unfile(o)} aria-label={`Take ${o.title} out of the project`} title="Take out of the project" className="rounded-md p-1 text-ink-faint hover:bg-line-soft hover:text-ink"><X size={14} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {packages.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <h3 className="border-b border-line px-5 py-3 text-lg font-medium text-ink">Packages &amp; services</h3>
          <ul className="divide-y divide-line">
            {packages.map((o) => (
              <li key={o._id} className="flex items-center gap-3 px-5 py-3 text-[13px]">
                <div className="min-w-0 flex-1">
                  {o.canOpen ? <Link href={`/service-orders/${o._id}`} className="font-semibold text-ink hover:text-brand-700">{o.title}</Link> : <span className="font-semibold text-ink">{o.title}</span>}
                  <span className="block text-[11px] text-ink-faint">{o.option}{o.by ? ` · ${o.by}` : ''} · {day(o.createdAt)}</span>
                </div>
                <Badge tone={SO_TONE[o.status]}>{SO_LABEL[o.status] || o.status}</Badge>
                <span className="w-16 text-right font-semibold tabular-nums">{o.paid !== undefined ? money(o.paid) : '–'}</span>
                {o.canOpen && !project.archived && (
                  <button type="button" onClick={() => unfile(o)} aria-label={`Take ${o.title} out of the project`} title="Take out of the project" className="rounded-md p-1 text-ink-faint hover:bg-line-soft hover:text-ink"><X size={14} /></button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {dialog === 'edit' && <ProjectDialog project={project} onClose={() => setDialog(null)} onSaved={(p) => { setProject(p); setDialog(null); }} />}
      {dialog === 'share' && <ShareDialog project={project} onClose={() => setDialog(null)} onSaved={setProject} />}
      {dialog === 'add' && <AddOrdersDialog project={project} onClose={() => setDialog(null)} onDone={() => { setDialog(null); setReload((r) => r + 1); }} />}
    </AgencyShell>
  );
};

export default AgencyProject;
