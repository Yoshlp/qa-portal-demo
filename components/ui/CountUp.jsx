'use client';
import { useEffect, useRef, useState } from 'react';

// Animates a number from its previous value to the new one.
export default function CountUp({ value, duration = 600 }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (typeof value !== 'number' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); from.current = value; return; }
    const start = performance.now(), a = from.current, b = value;
    let raf;
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(a + (b - a) * e));
      if (t < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, duration]);
  return <>{typeof shown === 'number' ? shown.toLocaleString() : shown}</>;
}
