'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  UserPlus, Loader2, Mail, Trash2, LogOut, Crown,
} from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Field, Input, Select } from '@/components/ui/Field';
import AgencyShell, { useMyAgency, AgencyLoading } from '@/components/agency/AgencyShell';
import { CopyButton } from '@/views/AgencyProject';
import {
  AGENCY_ROLE_LABEL, AGENCY_ROLE_TEXT, INVITE_ROLES, INVITE_DAYS, canManageTeam, canBrand,
} from '@/data/agency';

// Module 9: /agency/team, the people on the agency and their invites.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const InviteForm = ({ role: myRole, onDone }) => {
  const [f, setF] = useState({ email: '', role: 'member' });
  const [link, setLink] = useState('');
  const [state, setState] = useState({ busy: false, error: '', field: '' });
  const err = (k) => (state.field === k ? state.error : '');
  const roles = myRole === 'owner' ? INVITE_ROLES : ['member'];
  const send = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      const { data } = await api.post('/agency/invites', f);
      setLink(data.link);
      setF({ email: '', role: f.role });
      onDone(data);
      setState({ busy: false, error: '', field: '' });
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not send the invite.', field: d?.field || '' });
    }
  };
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <h2 className="text-lg font-medium text-ink">Invite someone</h2>
      <p className="mb-4 mt-1 text-[13px] text-ink-soft">We email them a link that works for {INVITE_DAYS} days. They sign in (or sign up) with that email address to join.</p>
      <form onSubmit={send} className="space-y-3">
        <Field label="Email" htmlFor="inv-email" required error={err('email')}>
          <Input id="inv-email" type="email" value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} maxLength={254} placeholder="name@agency.com" error={err('email')} />
        </Field>
        <Field label="Role" htmlFor="inv-role" hint={AGENCY_ROLE_TEXT[f.role]} error={err('role')}>
          <Select id="inv-role" value={f.role} onChange={(e) => setF((x) => ({ ...x, role: e.target.value }))}>
            {roles.map((r) => <option key={r} value={r}>{AGENCY_ROLE_LABEL[r]}</option>)}
          </Select>
        </Field>
        {state.error && !state.field && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <Button type="submit" loading={state.busy}><UserPlus size={15} /> Send invite</Button>
      </form>
      {link && (
        <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-3">
          <p className="mb-2 text-[12px] font-semibold text-brand-800">Invite sent. You can also send this link yourself (it isn&rsquo;t shown again):</p>
          <p className="mb-2 break-all font-mono text-[11px] text-ink">{link}</p>
          <CopyButton text={link} />
        </div>
      )}
    </section>
  );
};

const AgencyTeam = () => {
  const router = useRouter();
  const { data: me, error: meError, reload: reloadMe } = useMyAgency();
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/agency/team').then(({ data }) => setTeam(data)).catch((err) => setError(err.response?.data?.message || 'Could not load the team.'));
  }, []);

  if (!me?.agency || (!team && !error)) return <AgencyLoading error={meError} />;
  if (error) return <AgencyShell agency={me.agency} role={me.role}><AgencyLoading error={error} /></AgencyShell>;

  const myId = (() => { try { return JSON.parse(localStorage.getItem('userInfo'))?._id; } catch { return null; } })();
  const role = team.role;
  const approved = me.agency.status === 'approved';

  const changeRole = async (member, next) => {
    if (next === 'owner' && !window.confirm(`Make ${member.name} the owner of ${me.agency.name}? You become a manager and can’t undo this yourself.`)) return;
    try {
      const { data } = await api.put(`/agency/members/${member._id}`, { role: next });
      setTeam(data);
      if (next === 'owner') reloadMe();
    } catch (err) {
      window.alert(err.response?.data?.message || 'Could not change the role.');
    }
  };
  const remove = async (member) => {
    const self = member._id === myId;
    if (!window.confirm(self ? `Leave ${me.agency.name}? Your own orders stay in your account.` : `Remove ${member.name} from the team? Orders they placed stay with the agency.`)) return;
    try {
      const { data } = await api.delete(`/agency/members/${member._id}`);
      if (data.left) router.push('/orders');
      else setTeam(data);
    } catch (err) {
      window.alert(err.response?.data?.message || 'Could not remove them.');
    }
  };
  const cancelInvite = async (invite) => {
    try {
      const { data } = await api.delete(`/agency/invites/${invite._id}`);
      setTeam(data);
    } catch (err) {
      window.alert(err.response?.data?.message || 'Could not cancel the invite.');
    }
  };
  const canRemove = (m) => m.role !== 'owner' && (m._id === myId || role === 'owner' || (role === 'manager' && m.role === 'member'));

  return (
    <AgencyShell agency={me.agency} role={me.role}>
      <div className="grid gap-6 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="text-lg font-medium text-ink">Team</h2>
              <span className="text-[12px] text-ink-faint">{team.members.length} of {team.max}</span>
            </div>
            <ul className="divide-y divide-line">
              {team.members.map((m) => (
                <li key={m._id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[13px] font-bold text-brand-700">{m.name?.charAt(0).toUpperCase()}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{m.name}{m._id === myId && <span className="font-normal text-ink-faint"> (you)</span>}</p>
                      <p className="truncate text-[12px] text-ink-faint">{m.email} · joined {day(m.addedAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {canBrand(role) && m.role !== 'owner' ? (
                      <select aria-label={`Role of ${m.name}`} value={m.role} onChange={(e) => changeRole(m, e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[13px] text-ink">
                        <option value="manager">Manager</option>
                        <option value="member">Member</option>
                        <option value="owner">Make owner…</option>
                      </select>
                    ) : (
                      <Badge tone={m.role === 'owner' ? 'brand' : 'neutral'}>{m.role === 'owner' && <Crown size={11} />} {AGENCY_ROLE_LABEL[m.role]}</Badge>
                    )}
                    {canRemove(m) && (
                      <Button size="sm" variant="ghost" onClick={() => remove(m)}>
                        {m._id === myId ? <><LogOut size={14} /> Leave</> : <><Trash2 size={14} /> Remove</>}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {canManageTeam(role) && team.invites.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
              <h2 className="border-b border-line px-5 py-3 text-lg font-medium text-ink">Open invites</h2>
              <ul className="divide-y divide-line">
                {team.invites.map((i) => (
                  <li key={i._id} className="flex items-center gap-3 px-5 py-3">
                    <Mail size={16} className="shrink-0 text-ink-faint" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] text-ink">{i.email} <span className="text-ink-faint">· {AGENCY_ROLE_LABEL[i.role]}</span></p>
                      <p className="text-[12px] text-ink-faint">{i.expired ? 'Expired' : `Works until ${day(i.expiresAt)}`}{i.invitedBy ? ` · by ${i.invitedBy}` : ''}</p>
                    </div>
                    {i.expired && <Badge tone="warning">Expired</Badge>}
                    <Button size="sm" variant="ghost" onClick={() => cancelInvite(i)}>Cancel</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <h2 className="mb-3 text-lg font-medium text-ink">What each role can do</h2>
            <dl className="space-y-2 text-[13px]">
              {Object.entries(AGENCY_ROLE_TEXT).map(([r, text]) => (
                <div key={r} className="flex gap-3"><dt className="w-20 shrink-0 font-semibold text-ink">{AGENCY_ROLE_LABEL[r]}</dt><dd className="text-ink-soft">{text}</dd></div>
              ))}
            </dl>
          </section>
        </div>
        {canManageTeam(role) && approved
          ? <div><InviteForm role={role} onDone={(d) => setTeam({ role: d.role, max: d.max, members: d.members, invites: d.invites })} /></div>
          : <aside className="h-fit rounded-2xl border border-line bg-surface p-5 text-[13px] text-ink-soft shadow-[var(--shadow-card)]">{approved ? 'Ask the agency owner or a manager to invite people.' : 'Invites are paused while the agency is suspended.'}</aside>}
      </div>
    </AgencyShell>
  );
};

export default AgencyTeam;
