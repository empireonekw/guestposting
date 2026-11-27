// Module 9: the white-label link report. Always printed light (it is a
// document for the agency's client), so it uses fixed colours rather than
// the site's light/dark tokens, and only the agency's own name and logo.

const INK = '#111111';
const SOFT = '#4b4b4b';
const FAINT = '#7a7a7a';
const LINE = '#e6e3dc';

const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const usd = (n) => {
  const v = Number(n) || 0;
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
const compact = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${+(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${+(v / 1e3).toFixed(1)}K`;
  return String(v);
};
const shortUrl = (u) => String(u || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

const STATE = {
  live: { label: 'Live', bg: '#e7f3ec', fg: '#1d6b43' },
  in_progress: { label: 'In progress', bg: '#f1efe9', fg: '#5c5547' },
  issue: { label: 'Needs a fix', bg: '#fbe9e7', fg: '#a3321f' },
};
const HEALTH = { ok: 'Checked, link found', warning: 'Checked, small issue', issue: 'Checked, link missing', unchecked: 'Not checked yet' };

export const ReportHeader = ({ agency, title, subtitle }) => (
  <header className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-start sm:justify-between" style={{ borderBottom: `3px solid ${agency.color}` }}>
    <div className="flex items-center gap-3">
      {agency.logoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={agency.logoUrl} alt={agency.name} style={{ maxHeight: 56, maxWidth: 200 }} className="object-contain" />
        : <span className="flex h-12 w-12 items-center justify-center rounded-lg text-xl font-semibold" style={{ background: agency.color, color: '#fff' }}>{agency.name?.charAt(0)}</span>}
      {!agency.logoUrl && <span className="text-lg font-semibold" style={{ color: INK }}>{agency.name}</span>}
    </div>
    <div className="sm:text-right">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: agency.color }}>Link building report</p>
      <h1 className="mt-1 font-display text-2xl font-medium sm:text-3xl" style={{ color: INK }}>{title}</h1>
      {subtitle && <p className="mt-1 text-[13px]" style={{ color: SOFT }}>{subtitle}</p>}
    </div>
  </header>
);

const Tile = ({ label, value, color }) => (
  <div className="rounded-xl p-4" style={{ border: `1px solid ${LINE}` }}>
    <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: FAINT }}>{label}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums" style={{ color: color || INK }}>{value}</p>
  </div>
);

const LinkReport = ({ report }) => {
  const { agency, project, summary, rows, packages, period, costs } = report;
  const title = project.title || `${project.clientName || project.name}`;
  const range = period.from || period.to
    ? `${period.from ? fmtDay(period.from) : 'Start'} – ${period.to ? fmtDay(period.to) : 'today'}`
    : 'All time';
  const subtitle = [project.clientName && project.title ? project.clientName : null, project.website && shortUrl(project.website), range].filter(Boolean).join(' · ');

  return (
    <article className="mx-auto max-w-[1000px] rounded-2xl p-6 sm:p-10 print:max-w-none print:rounded-none print:p-0 print:shadow-none" style={{ background: '#ffffff', color: INK, boxShadow: '0 1px 3px rgba(0,0,0,.06)' }}>
      <ReportHeader agency={agency} title={title} subtitle={subtitle} />

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
        <Tile label="Links" value={summary.links} />
        <Tile label="Live" value={summary.live} color="#1d6b43" />
        <Tile label="In progress" value={summary.inProgress} />
        {costs
          ? <Tile label="Invested" value={usd(summary.spend)} />
          : <Tile label="Avg. DR of live sites" value={summary.avgDr ?? '–'} />}
      </section>
      <p className="mt-3 text-[12px]" style={{ color: FAINT }}>
        {summary.issues > 0 ? `${summary.issues} link${summary.issues === 1 ? '' : 's'} need${summary.issues === 1 ? 's' : ''} a fix and ${summary.issues === 1 ? 'is' : 'are'} being followed up. ` : ''}
        {summary.traffic > 0 ? `Live sites get about ${compact(summary.traffic)} visits a month in total. ` : ''}
        {costs && summary.avgDr ? `Average DR of live sites: ${summary.avgDr}.` : ''}
      </p>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-xl font-medium" style={{ color: INK }}>Links</h2>
        {rows.length === 0 ? (
          <p className="rounded-xl p-6 text-center text-[13px]" style={{ border: `1px dashed ${LINE}`, color: FAINT }}>No links in this period yet.</p>
        ) : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[760px] text-[12.5px] print:min-w-0">
              <thead>
                <tr className="text-left text-[10.5px] uppercase tracking-wider" style={{ color: FAINT, borderBottom: `1px solid ${LINE}` }}>
                  <th className="py-2 pr-3 font-semibold">Website</th>
                  <th className="py-2 pr-3 font-semibold">DR</th>
                  <th className="py-2 pr-3 font-semibold">Anchor and target</th>
                  <th className="py-2 pr-3 font-semibold">Live page</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  {costs && <th className="py-2 text-right font-semibold">Cost</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <tr key={i} className="align-top" style={{ borderBottom: `1px solid ${LINE}`, breakInside: 'avoid' }}>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold">{r.site || '–'}</span>
                      <span className="block text-[11px]" style={{ color: FAINT }}>{r.type}{r.traffic ? ` · ${compact(r.traffic)}/mo` : ''}</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{r.dr ?? '–'}</td>
                    <td className="max-w-[260px] py-2.5 pr-3">
                      <span className="block break-words">{r.anchor || '–'}</span>
                      {r.target && <span className="block break-all text-[11px]" style={{ color: FAINT }}>{shortUrl(r.target)}</span>}
                    </td>
                    <td className="max-w-[240px] py-2.5 pr-3">
                      {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all hover:underline" style={{ color: agency.color }}>{shortUrl(r.url)}</a> : <span style={{ color: FAINT }}>Not live yet</span>}
                      {r.publishedAt && <span className="block text-[11px]" style={{ color: FAINT }}>Live since {fmtDay(r.publishedAt)}</span>}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: STATE[r.state].bg, color: STATE[r.state].fg }}>{STATE[r.state].label}</span>
                      {r.health && <span className="block text-[11px]" style={{ color: FAINT }}>{HEALTH[r.health]}{r.checkedAt ? ` ${fmtDay(r.checkedAt)}` : ''}</span>}
                    </td>
                    {costs && <td className="py-2.5 text-right tabular-nums">{r.cost !== undefined ? usd(r.cost) : ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {packages.length > 0 && (
        <section className="mt-8" style={{ breakInside: 'avoid' }}>
          <h2 className="mb-3 font-display text-xl font-medium" style={{ color: INK }}>Packages</h2>
          <ul className="space-y-1.5 text-[13px]">
            {packages.map((p, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className="flex flex-wrap justify-between gap-2 pb-1.5" style={{ borderBottom: `1px solid ${LINE}` }}>
                <span><span className="font-semibold">{p.name}</span>{p.option ? ` · ${p.option}` : ''}</span>
                <span style={{ color: SOFT }}>
                  Ordered {fmtDay(p.orderedAt)}{p.deliveredAt ? ` · delivered ${fmtDay(p.deliveredAt)}` : ''}{costs && p.cost !== undefined ? ` · ${usd(p.cost)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-10 flex flex-col gap-1 pt-4 text-[12px] sm:flex-row sm:justify-between" style={{ borderTop: `1px solid ${LINE}`, color: FAINT }}>
        <span>
          Prepared by {agency.name}
          {agency.website ? ` · ${shortUrl(agency.website)}` : ''}
          {agency.contactEmail ? ` · ${agency.contactEmail}` : ''}
        </span>
        <span>Generated {fmtDay(report.generatedAt)}</span>
      </footer>
      {agency.footer && <p className="mt-2 text-[11px]" style={{ color: FAINT }}>{agency.footer}</p>}
    </article>
  );
};

export default LinkReport;
