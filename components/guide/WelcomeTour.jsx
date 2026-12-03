'use client';
import Modal from '../ui/Modal';
import { GUIDES, tourFor } from './guides';

const ROLE_LABEL = { admin: 'administrator', user: 'QA reviewer', viewer: 'team leader (read-only)' };

// Welcome window shown after signing in (and from the "Tour" button).
export default function WelcomeTour({ open, onClose, user, onNavigate }) {
  if (!user) return null;
  const path = tourFor(user);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Welcome to the QA Portal"
      footer={<button className="btn btn-primary" onClick={onClose}>Start exploring</button>}
    >
      <p style={{ fontSize: 14.5, lineHeight: 1.65, color: 'var(--text2)', marginBottom: 16 }}>
        Analysts work cases. Reviewers check a sample of those cases every day and log what they find.
        The portal turns those reviews into targets, scorecards and reports, so managers know where to coach.
      </p>

      <div className="tour-role">
        You are signed in as <strong>{user.name}</strong>, {ROLE_LABEL[user.role] || user.role}.
        Everything here is sample data, so feel free to create, edit and delete.
      </div>

      <div style={{ fontSize: 14, fontWeight: 600, margin: '18px 0 8px' }}>Suggested first steps</div>
      <ol className="tour-list">
        {path.map(([id, text], i) => (
          <li key={id}>
            <button className="tour-step" onClick={() => { onNavigate(id); onClose(); }}>
              <span className="tour-num">{i + 1}</span>
              <span style={{ flex: 1 }}>
                <strong style={{ fontWeight: 600 }}>{GUIDES[id]?.title}</strong>
                <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)' }}>{text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
