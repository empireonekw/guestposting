'use client';

import { useEffect, useSyncExternalStore } from 'react';

// The site theme: "light", "dark" or "system" (follow the device). Saved in
// the browser only; ThemeScript applies it before the page paints.

const KEY = 'theme';
const listeners = new Set();
const read = () => {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
};
const systemDark = () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
export const applyTheme = (choice) => {
  const dark = choice === 'dark' || (choice === 'system' && systemDark());
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
};

export const setTheme = (choice) => {
  try {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Private windows can refuse storage; the choice still applies now.
  }
  applyTheme(choice);
  listeners.forEach((l) => l());
};

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const useTheme = () => {
  const choice = useSyncExternalStore(subscribe, read, () => 'system');
  // Follow the device while on "system".
  useEffect(() => {
    if (choice !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [choice]);
  return choice;
};

export default useTheme;
