'use client';

import { useEffect } from 'react';

// Module 12: remembers a referral code from any link (?ref=CODE) for 30
// days, so the friend can look around first and sign up later.
export const REF_KEY = 'referral';
const DAYS = 30;

export const storedRef = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(REF_KEY) || 'null');
    if (saved?.code && Date.now() - saved.at < DAYS * 864e5) return saved.code;
  } catch { /* storage blocked */ }
  return '';
};

export default function RefCapture() {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (!code || !/^[A-Za-z0-9]{4,12}$/.test(code)) return;
    try { localStorage.setItem(REF_KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() })); } catch { /* storage blocked */ }
  }, []);
  return null;
}
