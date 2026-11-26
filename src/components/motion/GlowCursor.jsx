'use client';

import { useEffect } from 'react';

// One listener for the whole page: tells the .glow-card under the pointer
// where the pointer is (--gx / --gy), and the hero spotlight (--sx / --sy).
// Nothing happens on touch screens or with reduced motion.
const GlowCursor = () => {
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    const move = (e) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const card = e.target.closest?.('.glow-card');
        if (card) {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--gx', `${e.clientX - r.left}px`);
          card.style.setProperty('--gy', `${e.clientY - r.top}px`);
        }
        const spot = e.target.closest?.('[data-spotlight]');
        if (spot) {
          const r = spot.getBoundingClientRect();
          spot.style.setProperty('--sx', `${e.clientX - r.left}px`);
          spot.style.setProperty('--sy', `${e.clientY - r.top}px`);
        }
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
};

export default GlowCursor;
