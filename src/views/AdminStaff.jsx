'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Loader2, UserPlus, ShieldCheck, ShieldAlert, Crown, Trash2, KeyRound,
} from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Field, Input, Select, Checkbox } from '@/components/ui/Field';
import {
  STAFF_ROLES, STAFF_ROLE_LABEL, STAFF_ROLE_TEXT, STAFF_AREAS, ROLE_AREAS,
} from '@/data/staff';

// Admin → Staff (Module 11): our team's accounts, their roles, and the
// security rules. Super admins only.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never');

const AddForm = ({ onDone }) => {
  const [f, setF] = useState({ email: '', staffRole: 'support' });
  const [state, setState] = useState({ busy: false, error: '', field: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      const { data } = await api.post('/admin/staff', f);
      onDone(data);
      setF({ email: '', staffRole: f.staffRole });
      setState({ busy: false, error: '', field: '' });
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not add them.', field: d?.field || '' });
    }
  };
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <h2 className="text-lg font-medium text-ink">Add a team member</h2>
      <p className="mb-4 mt-1 text-[13px] text-ink-soft">They need an account first (they sign up like anyone else). Their account becomes a team account.</p>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Their account email" htmlFor="st-email" required error={state.field === 'email' ? state.error : ''}>
          <Input id="st-email" type="email" value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} maxLength={254} placeholder="name@example.com" />
        </Field>
        <Field label="Role" htmlFor="st-role" hint={STAFF_ROLE_TEXT[f.staffRole]}>
          <Select id="st-role" value={f.staffRole} onChange={(e) => setF((x) => ({ ...x, staffRole: e.target.value }))}>
            {STAFF_ROLES.map((r) => <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>)}
          </Select>
        </Field>
        {state.error && state.field !== 'email' && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{state.error}</p>}
        <Button type="submit" loading={state.busy}><UserPlus size={15} /> Add to the team</Button>
      </form>
    </section>
  );
};

const AdminStaff = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [secError, setSecError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api.get('/admin/staff').then(({ data: d }) => setData(d)).catch((err) => setError(err.response?.data?.message || 'Could not load the team.'));
  }, []);

  const call = async (key, fn) => {
    setBusy(key);
    try {
      const { data: d } = await fn();
      setData(d);
    } catch (err) {
      window.alert(err.response?.data?.message || 'That didn’t work.');
    }
    setBusy('');
  };

  if (!data) {
    return error
      ? <p className="mx-auto max-w-5xl rounded-2xl border border-line bg-surface p-12 text-center text-[14px] text-danger">{error}</p>
      : <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>;
  }

  const require2fa = async (on) => {
    setSecError('');
    setBusy('security');
    try {
      const { data: d } = await api.put('/admin/security', { requireStaff2fa: on });
      setData(d);
    } catch (err) {
      setSecError(err.response?.data?.message || 'Could not change it.');
    }
    setBusy('');
  };
  const without2fa = data.staff.filter((s) => !s.twoFactor && !s.isSuspended).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Staff</h1>
        <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">Who is on our team and what each person can open in the admin panel. The site owner is always a super admin.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="text-lg font-medium text-ink">Team</h2>
              <span className="text-[12px] text-ink-faint">{data.staff.length} {data.staff.length === 1 ? 'person' : 'people'}</span>
            </div>
            <ul className="divide-y divide-line">
              {data.staff.map((s) => (
                <li key={s._id} className="flex flex-col gap-3 px-5 py-3.5 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
                      {s.name}{s.isMe && <span className="font-normal text-ink-faint">(you)</span>}
                      {s.isOwner && <Badge tone="brand"><Crown size={11} /> Owner</Badge>}
                      {s.isSuspended && <Badge tone="danger">Suspended</Badge>}
                      {s.twoFactor
                        ? <Badge tone="success"><ShieldCheck size={11} /> Two-step on</Badge>
                        : <Badge tone="warning"><ShieldAlert size={11} /> No two-step</Badge>}
                    </p>
                    <p className="truncate text-[12px] text-ink-faint">{s.email} · last sign-in {day(s.lastLoginAt)}{!s.roleSet && !s.isOwner ? ' · no role picked yet (counts as super admin)' : ''}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {s.isOwner || s.isMe ? (
                      <Badge>{STAFF_ROLE_LABEL[s.staffRole]}</Badge>
                    ) : (
                      <select aria-label={`Role of ${s.name}`} value={s.roleSet ? s.staffRole : ''} disabled={busy === s._id}
                        onChange={(e) => call(s._id, () => api.put(`/admin/staff/${s._id}`, { staffRole: e.target.value }))}
                        className="h-8 rounded-lg border border-line bg-surface px-2 text-[13px] text-ink">
                        {!s.roleSet && <option value="" disabled>Super admin (not picked)</option>}
                        {STAFF_ROLES.map((r) => <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>)}
                      </select>
                    )}
                    {!s.isOwner && !s.isMe && s.twoFactor && (
                      <Button size="sm" variant="ghost" title="For a lost phone: they sign in with the password and set it up again"
                        onClick={() => window.confirm(`Reset ${s.name}’s two-step login? Use this only if you are sure it is them asking (for example a lost phone).`) && call(s._id, () => api.put(`/admin/staff/${s._id}`, { reset2fa: true }))}>
                        <KeyRound size={14} /> Reset two-step
                      </Button>
                    )}
                    {!s.isOwner && !s.isMe && (
                      <Button size="sm" variant="ghost" onClick={() => window.confirm(`Remove ${s.name} from the team? Their account becomes a normal buyer account and they are signed out.`) && call(s._id, () => api.delete(`/admin/staff/${s._id}`))}>
                        <Trash2 size={14} /> Remove
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <h2 className="mb-3 text-lg font-medium text-ink">What each role opens</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-ink-faint">
                    <th className="py-1.5 pr-3 font-semibold">Area</th>
                    {STAFF_ROLES.map((r) => <th key={r} className="px-2 py-1.5 text-center font-semibold">{STAFF_ROLE_LABEL[r]}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {Object.entries(STAFF_AREAS).map(([key, a]) => (
                    <tr key={key}>
                      <td className="py-2 pr-3"><span className="font-semibold text-ink">{a.label}</span><span className="block text-[11px] text-ink-faint">{a.text}</span></td>
                      {STAFF_ROLES.map((r) => (
                        <td key={r} className="px-2 py-2 text-center">{ROLE_AREAS[r].includes(key) ? <span className="text-emerald-700" aria-label="Yes">●</span> : <span className="text-ink-faint" aria-label="No">–</span>}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[12px] text-ink-faint">Everyone on the team sees the admin overview.</p>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-lg font-medium text-ink">Security</h2>
            <Checkbox
              className="mt-4"
              label="Require two-step login for the team"
              description={without2fa
                ? `${without2fa} ${without2fa === 1 ? 'person hasn’t' : 'people haven’t'} set it up. When this is on, they must before they can use the admin panel.`
                : 'Everyone on the team has it on.'}
              checked={!!data.security.requireStaff2fa}
              disabled={busy === 'security'}
              onChange={(e) => require2fa(e.target.checked)}
            />
            {secError && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{secError}</p>}
            <p className="mt-3 text-[12px] text-ink-faint">Your own: <Link href="/profile/security" className="font-medium text-brand-700 hover:underline">Settings → Security</Link>. Lost phone and backup codes on the owner account? Run <code className="rounded bg-line-soft px-1">npm run 2fa:reset -- email</code> on the server.</p>
          </section>
          <AddForm onDone={setData} />
        </div>
      </div>
    </div>
  );
};

export default AdminStaff;
