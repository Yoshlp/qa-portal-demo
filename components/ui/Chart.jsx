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

  // Theme changes rebuild the chart; data changes update it in place so bars and lines animate
  const builtTheme = useRef(-1);
  useEffect(() => {
    let cancelled = false;
    import('chart.js/auto').then(({ default: ChartJS }) => {
      if (cancelled || !canvasRef.current) return;
      const p = applyDefaults(ChartJS);
      const cfg = build(p);
      if (!cfg) { if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; } return; }
      const existing = chartRef.current;
      if (existing && builtTheme.current === themeTick && existing.config.type === cfg.type) {
        existing.data.labels = cfg.data.labels;
        existing.data.datasets = cfg.data.datasets.map((ds, i) => Object.assign(existing.data.datasets[i] || {}, ds));
        existing.data.datasets.length = cfg.data.datasets.length;
        // Keep callbacks fresh so tooltips and hover handlers see the latest data
        ['scales', 'plugins', 'onHover'].forEach(k => { if (cfg.options?.[k] !== undefined) existing.options[k] = cfg.options[k]; });
        existing.update();
        return;
      }
      if (existing) { existing.destroy(); chartRef.current = null; }
      builtTheme.current = themeTick;
      chartRef.current = new ChartJS(canvasRef.current, {
        ...cfg,
        options: { responsive: true, maintainAspectRatio: false, animation: { duration: 600, easing: 'easeOutQuart' }, ...cfg.options },
      });
    });
    return () => { cancelled = true; };
  }, [themeTick, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { chartRef.current?.destroy(); chartRef.current = null; }, []);

  return (
    <div style={{ height, position: 'relative' }}>
      <canvas ref={canvasRef} role="img" aria-label={label || 'Chart'} />
    </div>
  );
}
