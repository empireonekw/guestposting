'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Users } from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Logo from '@/components/ui/Logo';
import { AgencyMark } from '@/components/agency/AgencyShell';
import { AGENCY_ROLE_LABEL, AGENCY_ROLE_TEXT } from '@/data/agency';

// Module 9: /join-agency?token=… from an invite email.

const Card = ({ children }) => (
  <div className="flex min-h-screen flex-col items-center bg-page px-4 py-10">
    <Link href="/" aria-label="Home" className="mb-8"><Logo size="sm" /></Link>
    <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">{children}</div>
  </div>
);

const JoinAgency = () => {
  const router = useRouter();
  const [token, setToken] = useState(null);
  const [signedIn, setSignedIn] = useState(null);
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') || '');
    setSignedIn(!!localStorage.getItem('userInfo'));
  }, []);

  useEffect(() => {
    if (!token || !signedIn) return;
    api.get(`/agency/join?token=${encodeURIComponent(token)}`)
      .then(({ data }) => setInvite(data))
      .catch((err) => setError(err.response?.data?.message || 'Could not open the invite.'));
  }, [token, signedIn]);

  if (token === null) return <Card><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></Card>;
  if (!token) return <Card><p className="text-center text-[14px] text-ink-soft">This invite link is incomplete. Open it again from the email.</p></Card>;

  const here = `/join-agency?token=${encodeURIComponent(token)}`;
  if (!signedIn) {
    return (
      <Card>
        <Users size={26} className="text-brand-600" />
        <h1 className="mt-3 text-2xl font-medium text-ink">You&rsquo;re invited to an agency team</h1>
        <p className="mt-2 text-[14px] text-ink-soft">Sign in with the email address the invite was sent to, or create an account with it, to join.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button href={`/login?next=${encodeURIComponent(here)}`}>Sign in</Button>
          <Button variant="secondary" href={`/register?next=${encodeURIComponent(here)}`}>Create an account</Button>
        </div>
      </Card>
    );
  }
  if (error) return <Card><p className="text-center text-[14px] text-danger">{error}</p><div className="mt-4 text-center"><Button variant="secondary" href="/agency">Go to your account</Button></div></Card>;
  if (!invite) return <Card><Loader2 size={22} className="mx-auto animate-spin text-brand-500" /></Card>;

  const accept = async () => {
    setBusy(true);
    try {
      await api.post('/agency/join', { token });
      router.push('/agency');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not join the team.');
      setBusy(false);
    }
  };

  const problem = invite.onTeam ? 'You are already on this team.'
    : invite.isAdmin ? 'Team (admin) accounts can’t join an agency.'
      : invite.expired ? 'This invite has expired. Ask whoever invited you for a new one.'
        : !invite.emailMatches ? `This invite is for ${invite.email}. Sign out and sign in with that address.`
          : invite.otherAgency ? 'You are on another agency’s team. Leave it first (Agency → Team).'
            : invite.agency.status !== 'approved' ? 'This agency can’t add people right now.'
              : '';

  return (
    <Card>
      <AgencyMark agency={{ name: invite.agency.name, brand: { logoUrl: invite.agency.logoUrl } }} size={48} />
      <h1 className="mt-4 text-2xl font-medium text-ink">Join {invite.agency.name}</h1>
      <p className="mt-2 text-[14px] text-ink-soft">
        You&rsquo;re invited as <span className="font-semibold text-ink">{AGENCY_ROLE_LABEL[invite.role].toLowerCase()}</span>. {AGENCY_ROLE_TEXT[invite.role]}
      </p>
      <p className="mt-2 text-[13px] text-ink-faint">Your own orders stay yours. Orders you place while on the team are shared with the agency and get its pricing.</p>
      {problem
        ? <p className="mt-5 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">{problem}</p>
        : <Button className="mt-6 w-full" onClick={accept} loading={busy}>Join the team</Button>}
      {invite.onTeam && <Button className="mt-3 w-full" variant="secondary" href="/agency">Open the agency</Button>}
    </Card>
  );
};

export default JoinAgency;
