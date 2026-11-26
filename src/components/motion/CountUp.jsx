'use client';

import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';

// A number that counts up when it scrolls into view. The real number is in
// the page from the start (for search engines and if scripts don't run).
const CountUp = ({ value, duration = 1.6, className = '' }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!inView || reduce || !value) return undefined;
    const controls = animate(0, value, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [inView, reduce, value, duration]);

  return <span ref={ref} className={`tabular-nums ${className}`}>{shown.toLocaleString('en-US')}</span>;
};

export default CountUp;
