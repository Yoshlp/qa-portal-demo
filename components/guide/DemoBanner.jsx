'use client';
import { useState } from 'react';
import Modal from '../ui/Modal';
import { resetDemoData } from '../../lib/demoStore';
import { toast } from '../ui/Toast';

// Slim strip at the top of the content area that makes it clear this is a demo.
export default function DemoBanner({ onOpenGuide, onOpenUserGuide, onSwitchUser }) {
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
      <div className="demo-strip" role="note">
        <span className="demo-tag">Demo</span>
        <span className="demo-text">You are using sample data. Changes stay in your browser.</span>
        <span className="demo-actions">
          <button className="btn btn-sm btn-ghost" onClick={onOpenUserGuide}>Guide</button>
          <button className="btn btn-sm btn-ghost" onClick={onOpenGuide}>Tour</button>
          <button className="btn btn-sm btn-ghost" onClick={onSwitchUser}>Switch user</button>
          <button className="btn btn-sm" onClick={() => setConfirm(true)}>Reset data</button>
        </span>
      </div>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset demo data?"
        footer={<>
          <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={doReset}>Reset data</button>
        </>}
      >
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6 }}>
          This restores the original sample reviews, users and settings. Anything you created or edited is removed.
        </p>
      </Modal>
    </>
  );
}
