'use client';
import { useEffect, useRef } from 'react';

const COLORS = ['#1a56db','#2e7d32','#e65100','#c0392b','#6b21a8','#0277bd','#558b2f','#d84315'];

export default function PieChart({ labels, data, colors }) {
  const canvasRef = useRef(null);
  const chartRef  = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    import('chart.js').then(({ Chart, DoughnutController, ArcElement, Tooltip, Legend }) => {
      if (cancelled) return;
      Chart.register(DoughnutController, ArcElement, Tooltip, Legend);
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
      if (!canvasRef.current || !data || data.length === 0) return;

      chartRef.current = new Chart(canvasRef.current, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{ data, backgroundColor: colors || COLORS, borderWidth: 2 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: true,
          plugins: { legend: { display: false }, tooltip: { callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.raw} (${Math.round(ctx.parsed / data.reduce((a,b)=>a+b,0)*100)}%)`
          }}},
          cutout: '60%',
        },
      });
    });
    return () => {
      cancelled = true;
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
    };
  }, [labels, data, colors]);

  const total = (data || []).reduce((a, b) => a + b, 0);
  const usedColors = colors || COLORS;

  return (
    <div className="pie-wrap">
      <div style={{ width: 120, height: 120, flexShrink: 0 }}>
        <canvas ref={canvasRef} />
      </div>
      <div className="pie-legend">
        {(labels || []).map((lbl, i) => (
          <div key={i} className="pie-legend-item">
            <div className="pie-dot" style={{ background: usedColors[i % usedColors.length] }} />
            <span>{lbl}</span>
            <span style={{ color: 'var(--text4)', marginLeft: 'auto' }}>
              {data?.[i] ?? 0} ({total ? Math.round((data?.[i] ?? 0) / total * 100) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
