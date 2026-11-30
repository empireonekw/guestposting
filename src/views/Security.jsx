'use client';

import { useEffect, useState } from 'react';
import {
  ShieldCheck, ShieldAlert, Loader2, Copy, Check, Download, KeyRound, Smartphone,
} from 'lucide-react';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { Field, Input } from '@/components/ui/Field';
import BRAND from '@/data/brand';

// Module 11: Settings → Security. Two-step login with an authenticator app.

const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const card = 'rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6';
const errBox = (msg) => msg && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800">{msg}</p>;

const BackupCodes = ({ codes, onDone }) => {
  const [copied, setCopied] = useState(false);
  const text = `${BRAND.name} backup codes\nEach code works once.\n\n${codes.join('\n')}\n`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the codes are on screen */ }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BRAND.name.toLowerCase().replace(/\s+/g, '-')}-backup-codes.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 text-lg font-medium text-ink"><KeyRound size={18} className="text-brand-600" /> Save your backup codes</h2>
      <p className="mt-1 text-[13px] text-ink-soft">If you lose your phone, sign in with one of these instead of the app&rsquo;s code. Each works once. Keep them somewhere safe, like a password manager. We won&rsquo;t show them again.</p>
      <ul className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-line-soft p-4 font-mono text-[15px] text-ink sm:grid-cols-5">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy'}</Button>
        <Button variant="secondary" onClick={download}><Download size={15} /> Download</Button>
        <Button onClick={onDone}>I saved them</Button>
      </div>
    </section>
  );
};

const Setup = ({ onEnabled }) => {
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [state, setState] = useState({ busy: false, error: '', field: '' });

  const start = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      const { data } = await api.post('/auth/2fa/setup', { password });
      setSetup(data);
      setPassword('');
      setState({ busy: false, error: '', field: '' });
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'Could not start.', field: d?.field || '' });
    }
  };
  const confirm = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      const { data } = await api.post('/auth/2fa/enable', { code });
      // Every other sign-in ended; this one continues with a new session.
      localStorage.setItem('userInfo', JSON.stringify(data.session));
      onEnabled(data);
    } catch (error) {
      const d = error.response?.data;
      if (error.response?.status === 410) setSetup(null);
      setState({ busy: false, error: d?.message || 'Could not turn it on.', field: d?.field || '' });
    }
  };

  if (!setup) {
    return (
      <form onSubmit={start} className="mt-5 max-w-sm space-y-3">
        <Field label="Your password" htmlFor="tf-pass" error={state.field === 'password' ? state.error : ''} hint="To check it’s you.">
          <Input id="tf-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {state.field !== 'password' && errBox(state.error)}
        <Button type="submit" loading={state.busy}><Smartphone size={15} /> Set up two-step login</Button>
      </form>
    );
  }
  return (
    <div className="mt-5 grid gap-6 md:grid-cols-[220px_1fr]">
      <div>
        {/* The QR code is an SVG our server made from the secret. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup.qr)}`} alt="QR code to scan with your authenticator app" width={220} height={220} className="rounded-xl border border-line bg-white p-2" />
      </div>
      <form onSubmit={confirm} className="space-y-4">
        <ol className="list-decimal space-y-2 pl-5 text-[13px] text-ink-soft">
          <li>Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).</li>
          <li>Add an account and scan this QR code. Can&rsquo;t scan? Type this key instead: <span className="block break-all pt-1 font-mono text-[13px] text-ink">{setup.secret}</span></li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        <Field label="Code from the app" htmlFor="tf-code" error={state.error}>
          <Input id="tf-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" className="max-w-[180px] font-mono tracking-[0.2em]" autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={state.busy}>Turn on</Button>
          <Button variant="ghost" onClick={() => { setSetup(null); setCode(''); setState({ busy: false, error: '', field: '' }); }}>Cancel</Button>
        </div>
        <p className="text-[12px] text-ink-faint">This QR code works for {setup.minutes} minutes.</p>
      </form>
    </div>
  );
};

const Manage = ({ status, onChange, onCodes }) => {
  const [mode, setMode] = useState(null); // codes | off
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [state, setState] = useState({ busy: false, error: '', field: '' });
  const reset = () => { setMode(null); setPassword(''); setCode(''); setState({ busy: false, error: '', field: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', field: '' });
    try {
      if (mode === 'codes') {
        const { data } = await api.post('/auth/2fa/backup-codes', { code });
        onCodes(data.backupCodes);
        onChange(data);
      } else {
        const { data } = await api.post('/auth/2fa/disable', { password, code });
        onChange(data);
      }
      reset();
    } catch (error) {
      const d = error.response?.data;
      setState({ busy: false, error: d?.message || 'That didn’t work.', field: d?.field || '' });
    }
  };

  return (
    <div className="mt-5">
      <dl className="grid max-w-md grid-cols-2 gap-y-1 text-[13px]">
        <dt className="text-ink-faint">On since</dt><dd className="text-ink">{day(status.enabledAt)}</dd>
        <dt className="text-ink-faint">Backup codes left</dt>
        <dd className={status.backupCodesLeft <= 3 ? 'font-semibold text-amber-700' : 'text-ink'}>{status.backupCodesLeft} of 10</dd>
      </dl>
      {!mode ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setMode('codes')}><KeyRound size={15} /> New backup codes</Button>
          {!status.required && <Button variant="ghost" onClick={() => setMode('off')}>Turn off</Button>}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 max-w-sm space-y-3 rounded-xl border border-line p-4">
          <p className="text-[13px] text-ink-soft">{mode === 'codes' ? 'Your old backup codes stop working.' : 'Your account will only need the password again.'}</p>
          {mode === 'off' && (
            <Field label="Your password" htmlFor="tf-off-pass" error={state.field === 'password' ? state.error : ''}>
              <Input id="tf-off-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
          )}
          <Field label="Code from the app (or a backup code)" htmlFor="tf-off-code" error={state.field === 'code' ? state.error : ''}>
            <Input id="tf-off-code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" maxLength={20} className="font-mono" required />
          </Field>
          {!['password', 'code'].includes(state.field) && errBox(state.error)}
          <div className="flex gap-2">
            <Button type="submit" variant={mode === 'off' ? 'danger' : 'primary'} loading={state.busy}>{mode === 'codes' ? 'Make new codes' : 'Turn off'}</Button>
            <Button variant="ghost" onClick={reset}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  );
};

const Security = () => {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [codes, setCodes] = useState(null);
  const [notice, setNotice] = useState(null); // required | left

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('required')) setNotice({ type: 'required' });
    else if (q.get('left')) setNotice({ type: 'left', left: q.get('left') });
    api.get('/auth/2fa').then(({ data }) => setStatus(data)).catch((err) => setError(err.response?.data?.message || 'Could not load your security settings.'));
  }, []);

  if (!status) {
    return error
      ? <p className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-10 text-center text-[14px] text-danger">{error}</p>
      : <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-20">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Security</h1>
        <p className="mt-1 text-[14px] text-ink-soft">Protect your account with a second step when you sign in.</p>
      </div>

      {notice?.type === 'required' && !status.enabled && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">Two-step login is required for team accounts. Set it up below to keep using the admin panel.</p>
      )}
      {notice?.type === 'left' && status.enabled && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">You signed in with a backup code and have {notice.left} left. Make new ones below.</p>
      )}

      {codes && <BackupCodes codes={codes} onDone={() => setCodes(null)} />}

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {status.enabled ? <ShieldCheck size={22} className="mt-0.5 shrink-0 text-emerald-600" /> : <ShieldAlert size={22} className="mt-0.5 shrink-0 text-amber-600" />}
            <div>
              <h2 className="text-lg font-medium text-ink">Two-step login</h2>
              <p className="mt-1 max-w-xl text-[13px] text-ink-soft">
                After your password, you also type a code from an app on your phone. Someone who learns your password still can&rsquo;t get in.
              </p>
            </div>
          </div>
          <Badge tone={status.enabled ? 'success' : 'warning'}>{status.enabled ? 'On' : 'Off'}</Badge>
        </div>
        {status.enabled
          ? <Manage status={status} onChange={setStatus} onCodes={setCodes} />
          : <Setup onEnabled={(data) => { setCodes(data.backupCodes); setStatus({ enabled: data.enabled, enabledAt: data.enabledAt, backupCodesLeft: data.backupCodesLeft, required: data.required }); setNotice(null); }} />}
        {status.enabled && status.required && <p className="mt-4 text-[12px] text-ink-faint">Required for team accounts, so it can&rsquo;t be turned off.</p>}
      </section>
    </div>
  );
};

export default Security;
