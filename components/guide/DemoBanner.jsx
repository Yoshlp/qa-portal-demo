'use client';
import { useState } from 'react';
import Modal from '../ui/Modal';
import { resetDemoData } from '../../lib/demoStore';
import { toast } from '../ui/Toast';

// Thin strip under the top bar that makes it clear this is a demo.
export default function DemoBanner({ onOpenGuide, onSwitchUser }) {
  const [confirm, setConfirm] = useState(false);

  function doReset() {
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith('qa_') && k !== 'qa_darkmode')
        .forEach(k => localStorage.removeItem(k));
    } catch {}
    resetDemoData();
    setConfirm(false);
    toast('Demo data restored.', 'ok');
    // Reload so every page (including saved filters and presets) starts fresh
    setTimeout(() => window.location.reload(), 400);
  }

  return (
    <>
      <div className="demo-banner" role="note">
        <span className="demo-pill">DEMO</span>
        <span className="demo-text">Sample data only. Changes are saved in your browser and do not affect anyone else.</span>
        <span className="demo-actions">
          <button onClick={onOpenGuide}>Guide</button>
          <button onClick={onSwitchUser}>Switch user</button>
          <button onClick={() => setConfirm(true)}>Reset data</button>
        </span>
      </div>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset demo data?"
        footer={<>
          <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={doReset}>Reset</button>
        </>}
      >
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6 }}>
          This restores the original sample reviews, users and settings. Anything you created or edited will be removed.
        </p>
      </Modal>
    </>
  );
}
