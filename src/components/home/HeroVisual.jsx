'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { BadgeCheck, CheckCircle2, Link2, ShoppingBag, TrendingUp, Newspaper } from 'lucide-react';

// The animated picture next to the hero search: a publisher card with its
// numbers, a traffic line that draws itself, and the notifications a buyer
// gets as an order goes live. It is an illustration, so it is hidden from
// screen readers.

const ease = [0.22, 1, 0.36, 1];
const TRAFFIC = 'M0 62 C 30 58, 45 50, 70 52 S 115 36, 140 38 S 185 22, 210 20 S 250 8, 280 6';

const Ring = ({ value, label, delay }) => {
  const reduce = useReducedMotion();
  const r = 22;
  const c = 2 * Math.PI * r;
  const id = `ring-${label}`;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative h-14 w-14">
        <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full -rotate-90">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--color-brand-700)" />
              <stop offset="100%" stopColor="var(--color-brand-400)" />
            </linearGradient>
          </defs>
          <circle cx="28" cy="28" r={r} fill="none" stroke="var(--color-line)" strokeWidth="5" />
          <motion.circle
            cx="28" cy="28" r={r} fill="none" stroke={`url(#${id})`} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: reduce ? c * (1 - value / 100) : c }}
            animate={{ strokeDashoffset: c * (1 - value / 100) }}
            transition={{ duration: 1.4, ease, delay }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[15px] font-bold text-ink">{value}</span>
      </div>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{label}</span>
    </div>
  );
};

const Toast = ({ icon: Icon, tone, title, text, className, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 16, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ duration: 0.6, ease, delay }}
    className={`absolute flex w-64 items-start gap-3 rounded-2xl border-2 border-night bg-surface p-3.5 shadow-[4px_4px_0_0_#ffc53d] ${className}`}
  >
    <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
      <Icon size={18} />
    </span>
    <span className="min-w-0">
      <span className="block text-[13px] font-semibold text-ink">{title}</span>
      <span className="block text-[12px] text-ink-soft">{text}</span>
    </span>
  </motion.div>
);

const HeroVisual = () => {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden="true" className="relative mx-auto h-[480px] w-full max-w-[480px] select-none">
      {/* The publisher card */}
      <motion.div
        initial={{ opacity: 0, y: 30, rotate: -2 }}
        animate={{ opacity: 1, y: 0, rotate: -2 }}
        transition={{ duration: 0.8, ease, delay: 0.2 }}
        className="absolute left-4 right-4 top-2 sm:left-10 sm:right-6"
      >
        <div className={reduce ? '' : 'animate-float-slow'}>
          <div className="rounded-3xl border-2 border-night bg-surface p-5 shadow-[8px_8px_0_0_#ff5b24]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gradient text-sm font-bold text-on-brand">TD</span>
                <div>
                  <p className="flex items-center gap-1 text-[15px] font-bold text-ink">techdaily-example.com <BadgeCheck size={15} className="text-brand-600" /></p>
                  <p className="text-[12px] text-ink-faint">Technology · United States</p>
                </div>
              </div>
              <span className="rounded-lg bg-accent-50 px-2 py-1 text-[11px] font-bold text-accent-700">Dofollow</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-canvas py-4">
              <Ring value={72} label="DR" delay={0.6} />
              <Ring value={64} label="DA" delay={0.75} />
              <Ring value={58} label="AS" delay={0.9} />
            </div>
            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">Organic traffic</p>
                <p className="flex items-center gap-1 text-[13px] font-bold text-accent-700"><TrendingUp size={14} /> 48.2K</p>
              </div>
              <svg viewBox="0 0 280 70" className="mt-2 h-16 w-full overflow-visible">
                <defs>
                  <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <motion.path d={`${TRAFFIC} L 280 70 L 0 70 Z`} fill="url(#area)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1.6 }} />
                <motion.path
                  d={TRAFFIC} fill="none" stroke="var(--color-brand-600)" strokeWidth="3" strokeLinecap="round"
                  initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease, delay: 0.8 }}
                />
                <motion.circle cx="280" cy="6" r="5" fill="var(--color-ink)" stroke="var(--color-surface)" strokeWidth="2" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.5, type: 'spring' }} />
              </svg>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <span className="flex gap-1.5">
                <span className="rounded-md bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-700">Guest post</span>
                <span className="flex items-center gap-1 rounded-md bg-line-soft px-2 py-1 text-[11px] font-semibold text-ink-soft"><Newspaper size={11} /> Google News</span>
              </span>
              <span className="text-xl font-extrabold text-ink">$149</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* What happens next */}
      <Toast icon={ShoppingBag} tone="bg-brand-50 text-brand-700" title="Order placed" text="Article and link sent to the publisher" className="-left-2 top-[218px] sm:-left-10" delay={1.2} />
      <Toast icon={Link2} tone="bg-accent-50 text-accent-700" title="Your post is live" text="Link found, dofollow, right anchor" className="-right-2 bottom-2 sm:-right-8" delay={2.2} />
      <motion.div
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 2.8, type: 'spring', stiffness: 260, damping: 18 }}
        className="absolute bottom-6 left-0 flex items-center gap-2 rounded-full border-2 border-night bg-lavender px-3.5 py-2 text-[12px] font-bold text-night shadow-[3px_3px_0_0_#14110f]"
      >
        <span className="relative flex h-2.5 w-2.5">
          {!reduce && <span className="absolute inline-flex h-full w-full rounded-full bg-surface animate-ping-slow" />}
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-surface" />
        </span>
        <CheckCircle2 size={14} /> Checked again every month
      </motion.div>
    </div>
  );
};

export default HeroVisual;
