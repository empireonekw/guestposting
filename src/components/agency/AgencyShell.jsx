'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import api from '@/lib/api';
import Badge from '@/components/ui/Badge';
import {
  AGENCY_STATUS_LABEL, AGENCY_STATUS_TONE, AGENCY_ROLE_LABEL, DEFAULT_BRAND_COLOR, canBrand,
} from '@/data/agency';

// Module 9: the agency area's header and tabs, and the hook that loads
// "my agency" (GET /api/agency).

export const useMyAgency = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/agency')
    .then(({ data: d }) => { setData(d); setError(''); return d; })
    .catch((err) => { setError(err.response?.data?.message || 'Could not load your agency.'); return null; }), []);
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load, setData };
};

export const AgencyMark = ({ agency, size = 44 }) => {
  const color = agency?.brand?.color || DEFAULT_BRAND_COLOR;
  if (agency?.brand?.logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={agency.brand.logoUrl} alt={`${agency.name} logo`} style={{ height: size, maxWidth: size * 3 }} className="shrink-0 rounded-lg border border-line bg-white object-contain p-1" />
    );
  }
  return (
    <span style={{ width: size, height: size, background: color }} className="flex shrink-0 items-center justify-center rounded-lg font-display text-lg font-medium text-white">
      {agency?.name?.charAt(0)?.toUpperCase() || 'A'}
    </span>
  );
};

const TABS = [
  { href: '/agency', label: 'Overview', exact: true },
  { href: '/agency/projects', label: 'Projects' },
  { href: '/agency/team', label: 'Team' },
  { href: '/agency/branding', label: 'Branding', ownerOnly: true },
];

export const AgencyLoading = ({ error }) => (
  error
    ? <p className="rounded-2xl border border-line bg-surface p-12 text-center text-[14px] text-danger">{error}</p>
    : <div className="p-16 text-center"><Loader2 size={24} className="mx-auto animate-spin text-brand-500" /></div>
);

const AgencyShell = ({ agency, role, actions, children }) => {
  const pathname = usePathname();
  const open = agency && ['approved', 'suspended'].includes(agency.status);
  return (
    <div className="mx-auto max-w-6xl pb-20">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <AgencyMark agency={agency} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-medium tracking-tight text-ink">{agency?.name || 'Agency'}</h1>
              {agency && agency.status !== 'approved' && <Badge tone={AGENCY_STATUS_TONE[agency.status]}>{AGENCY_STATUS_LABEL[agency.status]}</Badge>}
            </div>
            <p className="mt-0.5 text-[13px] text-ink-faint">
              {role ? `You are the ${AGENCY_ROLE_LABEL[role].toLowerCase()}` : 'Agency account'}
              {agency?.memberCount ? ` · ${agency.memberCount} ${agency.memberCount === 1 ? 'person' : 'people'} on the team` : ''}
            </p>
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {open && (
        <nav aria-label="Agency" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
          {TABS.filter((t) => !t.ownerOnly || canBrand(role)).map((t) => {
            const active = t.exact ? pathname === t.href : pathname.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} aria-current={active ? 'page' : undefined}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[14px] font-medium ${active ? 'border-brand-600 text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}>
                {t.label}
              </Link>
            );
          })}
        </nav>
      )}
      {agency?.status === 'suspended' && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          Your agency is suspended{agency.statusReason ? `: ${agency.statusReason}` : ''}. Agency pricing, projects and shared reports are paused. Your orders still work as normal. Contact support with questions.
        </p>
      )}
      {children}
    </div>
  );
};

export default AgencyShell;
