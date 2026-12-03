'use client';
import { useEffect, useState } from 'react';
import { GUIDES } from './guides';

const KEY = 'qa_guide_hidden_';

// Collapsible "How this page works" panel shown at the top of each page.
export default function PageGuide({ pageId }) {
  const g = GUIDES[pageId];
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try { setOpen(localStorage.getItem(KEY + pageId) !== '1'); } catch {}
  }, [pageId]);

  function toggle() {
    const next = !open;
    setOpen(next);
    try { localStorage.setItem(KEY + pageId, next ? '0' : '1'); } catch {}
  }

  if (!g) return null;

  return (
    <div className="guide" data-open={open ? '1' : '0'}>
      <button className="guide-head" onClick={toggle} aria-expanded={open}>
        <span className="guide-icon" aria-hidden="true">?</span>
        <span className="guide-title">How this page works</span>
        <span className="guide-toggle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="guide-body">
          <p className="guide-what">{g.what}</p>
          <div className="guide-try">Try it</div>
          <ol className="guide-steps">
            {g.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </div>
      )}
    </div>
  );
}
