'use client';

import { Sun, Moon, Monitor } from 'lucide-react';
import useTheme, { setTheme } from '@/lib/theme';

const NEXT = { light: 'dark', dark: 'system', system: 'light' };
const LABEL = { light: 'Light', dark: 'Dark', system: 'Auto' };
const ICON = { light: Sun, dark: Moon, system: Monitor };

// One button that cycles Light → Dark → Auto (the device's setting).
// `wide` also shows the name, for menus.
const ThemeToggle = ({ wide = false, className = '' }) => {
  const choice = useTheme();
  const Icon = ICON[choice];
  const next = NEXT[choice];
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Theme: ${LABEL[choice]}. Switch to ${LABEL[next]}`}
      title={`Theme: ${LABEL[choice]} (click for ${LABEL[next]})`}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full text-ink-soft transition hover:bg-line-soft hover:text-ink ${wide ? 'h-10 px-3 text-sm font-medium' : 'h-9 w-9'} ${className}`}
    >
      <Icon key={choice} size={18} className="animate-[spin-in_0.4s_cubic-bezier(0.22,1,0.36,1)]" />
      {wide && <span>{LABEL[choice]} theme</span>}
    </button>
  );
};

export default ThemeToggle;
