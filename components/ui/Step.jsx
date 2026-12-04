'use client';

// Numbered section heading used by the step-by-step pages.
export default function Step({ n, done, title, sub }) {
  return (
    <div className="step-head">
      <span className={`step-num${done ? ' done' : ''}`}>
        {done
          ? <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          : n}
      </span>
      <div><div className="step-title">{title}</div>{sub && <div className="step-sub">{sub}</div>}</div>
    </div>
  );
}
