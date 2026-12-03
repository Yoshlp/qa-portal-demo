'use client';
import { useEffect, useRef, useState } from 'react';
import { applyDefaults } from '../../lib/chartTheme';

// Thin Chart.js wrapper. `build(palette)` returns { type, data, options } so
// colors are re-read whenever the theme changes.
export default function Chart({ build, deps = [], height = 240, label }) {
  const canvasRef = useRef(null);
  const chartRef  = useRef(null);
  const [themeTick, setThemeTick] = useState(0);

  // Re-draw when light/dark mode changes
  useEffect(() => {
    const obs = new MutationObserver(() => setThemeTick(t => t + 1));
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    import('chart.js/auto').then(({ default: ChartJS }) => {
      if (cancelled || !canvasRef.current) return;
      const p = applyDefaults(ChartJS);
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
      const cfg = build(p);
      if (!cfg) return;
      chartRef.current = new ChartJS(canvasRef.current, {
        ...cfg,
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 250 }, ...cfg.options },
      });
    });
    return () => {
      cancelled = true;
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
    };
  }, [themeTick, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ height, position: 'relative' }}>
      <canvas ref={canvasRef} role="img" aria-label={label || 'Chart'} />
    </div>
  );
}
