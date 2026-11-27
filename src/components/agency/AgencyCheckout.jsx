'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgePercent } from 'lucide-react';
import api from '@/lib/api';
import { money } from '@/lib/format';
import { Field, Select } from '@/components/ui/Field';

// Module 9: on the order forms and the cart, for people on an approved
// agency's team: which client project the order goes under, and the
// agency's volume discount. The server works the discount out again.

export const useAgencyCheckout = () => {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    let stopped = false;
    api.get('/agency/checkout')
      .then(({ data }) => { if (!stopped) setInfo(data.agency ? data : null); })
      .catch(() => { if (!stopped) setInfo(null); });
    return () => { stopped = true; };
  }, []);
  return info;
};

// What the volume discount takes off `amount` (after any coupon).
export const agencyOff = (info, amount) => (info?.percent > 0 && amount > 0 ? Math.round(amount * info.percent) / 100 : 0);

export const ProjectSelect = ({ info, value, onChange, id = 'projectId', className = '' }) => {
  if (!info) return null;
  return (
    <Field
      label="Client project"
      htmlFor={id}
      className={className}
      hint={info.projects.length
        ? 'Files the order under this client, for its report. The publisher doesn’t see it.'
        : <>No projects yet. <Link href="/agency/projects?new=1" target="_blank" className="font-medium text-brand-700 hover:underline">Make one</Link>, then reload this page.</>}
    >
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">No project</option>
        {info.projects.map((p) => <option key={p._id} value={p._id}>{p.name}{p.clientName && p.clientName !== p.name ? ` · ${p.clientName}` : ''}</option>)}
      </Select>
    </Field>
  );
};

export const AgencyDiscountLine = ({ info, amount, className = '' }) => {
  const off = agencyOff(info, amount);
  if (!off) return null;
  return (
    <div className={`flex items-center justify-between gap-2 text-[13px] text-emerald-700 ${className}`}>
      <span className="flex items-center gap-1.5"><BadgePercent size={14} /> {info.label}, {info.percent}% off</span>
      <span className="tabular-nums">−{money(off)}</span>
    </div>
  );
};
