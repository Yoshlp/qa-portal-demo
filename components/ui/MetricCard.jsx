export default function MetricCard({ label, value, pct, sub, color }) {
  return (
    <div
      className="metric"
      style={color ? { borderLeft: `3px solid ${color}`, paddingLeft: '1.1rem' } : {}}
    >
      <div className="metric-label">{label}</div>
      <div className="metric-val" style={color ? { color } : {}}>
        {value ?? '—'}
        {pct != null && (
          <span style={{ fontSize: 14, fontWeight: 500, marginLeft: 6, opacity: 0.7 }}>({pct}%)</span>
        )}
      </div>
      {sub && (
        <div style={{ fontSize: 11, color: 'var(--text5)', marginTop: 4 }}>{sub}</div>
      )}
    </div>
  );
}
