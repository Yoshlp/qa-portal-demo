'use client';
import CountUp from './CountUp';

// Big number tile with an optional progress bar and a tone (ok / warn / bad).
export function Tile({ label, value, unit, sub, pct, tone }) {
  return (
    <div className={`kp-tile${tone ? ' ' + tone : ''}`}>
      <div className="kp-tile-label">{label}</div>
      <div className="kp-tile-val">
        {typeof value === 'number' ? <CountUp value={value} /> : value}
        {unit && <span className="kp-tile-unit">{unit}</span>}
      </div>
      {pct != null && <div className="kp-meter sm"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>}
      {sub && <div className="kp-tile-sub">{sub}</div>}
    </div>
  );
}

// A metric with a bar scaled to 150% of the target, so the tick shows where the target sits.
export function Gauge({ label, shown, value, target, unit = '', ok, trend }) {
  return (
    <div className="kp-g">
      <div className="kp-g-top"><span>{label}</span><b className={value == null ? '' : ok ? 'ok' : 'bad'}>{shown}{value != null && unit}{trend}</b></div>
      <div className="kp-g-bar">
        {value != null && <div className={ok ? 'ok' : 'bad'} style={{ width: `${Math.min(100, (value / (Math.max(target, 1) * 1.5)) * 100)}%` }} />}
        <i title={`Target ${target}${unit}`} />
      </div>
    </div>
  );
}
