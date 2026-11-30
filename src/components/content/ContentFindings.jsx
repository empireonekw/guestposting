import { AlertTriangle, Info, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { LEVEL_LABEL, REVIEW_LABEL } from '@/data/contentRules';

// Module 10: the automatic article check's results. Used on the order form,
// the order page and in Admin → Content.

const ICON = { info: Info, warn: AlertTriangle, high: ShieldAlert };
const TONE = {
  info: 'border-line bg-canvas text-ink-soft',
  warn: 'border-amber-200 bg-amber-50 text-amber-900',
  high: 'border-red-200 bg-red-50 text-red-900',
};

export const FindingList = ({ findings = [], className = '' }) => {
  if (!findings.length) {
    return (
      <p className={`flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-900 ${className}`}>
        <CheckCircle2 size={15} className="shrink-0" /> No problems found.
      </p>
    );
  }
  return (
    <ul className={`space-y-2 ${className}`}>
      {findings.map((f) => {
        const Icon = ICON[f.level] || Info;
        return (
          <li key={f.code} className={`flex gap-2.5 rounded-xl border px-3 py-2.5 ${TONE[f.level] || TONE.info}`}>
            <Icon size={15} className="mt-0.5 shrink-0" aria-label={LEVEL_LABEL[f.level]} />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold">{f.title}</span>
              {f.detail && <span className="mt-0.5 block text-[12.5px] opacity-90">{f.detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export const CheckStats = ({ stats }) => {
  if (!stats) return null;
  const bits = [
    `${stats.words ?? 0} words`,
    `${stats.links ?? 0} outside link${stats.links === 1 ? '' : 's'}`,
    stats.readingEase !== null && stats.readingEase !== undefined ? `reading ease ${stats.readingEase}` : null,
    `machine-style score ${stats.aiScore ?? 0}/100`,
  ].filter(Boolean);
  return <p className="text-[12px] text-ink-faint">{bits.join(' · ')}</p>;
};

// The card on the order page.
const ContentCheckCard = ({ check, role }) => {
  if (!check?.at) return null;
  const review = check.review?.status;
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-medium text-ink">Article check</h2>
        <CheckStats stats={check.stats} />
      </div>
      <FindingList findings={check.findings} />
      {review && (
        <p className="mt-3 text-[12.5px] text-ink-soft">
          <span className="font-semibold text-ink">Our team: </span>{REVIEW_LABEL[review]}{check.review.note ? `. ${check.review.note}` : ''}
        </p>
      )}
      <p className="mt-3 text-[12px] text-ink-faint">
        {role === 'seller'
          ? 'An automatic check of the buyer’s article. These are warnings, not rules: decide as you normally would, and decline the order if the article breaks your rules.'
          : 'An automatic check of your article. These are warnings, not rejections. Flagged articles are looked at by our team.'}
      </p>
    </section>
  );
};

export default ContentCheckCard;
