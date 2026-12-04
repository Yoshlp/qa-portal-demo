'use client';
import { useEffect, useState } from 'react';
import { guideFor } from './guides';
import { useAuth } from '../../hooks/useAuth';

const KEY = 'qa_guide_hidden_';

// Collapsible "Try it" panel shown under each page title.
export default function PageGuide({ pageId, onOpenFull }) {
  const { currentUser } = useAuth();
  const g = guideFor(pageId, currentUser);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try { setOpen(localStorage.getItem(KEY + pageId) !== '1'); } catch {}
  }, [pageId]);

  function toggle() {
    const next = !open;
    setOpen(next);
    try { localStorage.setItem(KEY + pageId, next ? '0' : '1'); } catch {}
  }

  if (!g?.steps?.length) return null;

  return (
    <div className="guide">
      <button className="guide-head" onClick={toggle} aria-expanded={open}>
        <span className="guide-icon" aria-hidden="true">?</span>
        <span className="guide-title">How to try this page</span>
        <span className="guide-toggle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="guide-body" style={{ display: 'block' }}>
          <ol className="guide-steps">
            {g.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          {onOpenFull && <button className="guide-full" onClick={() => onOpenFull(pageId)}>See what every tool on this page does <span aria-hidden="true">→</span></button>}
        </div>
      )}
    </div>
  );
}
