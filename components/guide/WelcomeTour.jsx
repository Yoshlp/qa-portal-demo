'use client';
import Modal from '../ui/Modal';
import { GUIDES, tourFor } from './guides';

const ROLE_LABEL = { admin: 'Administrator', user: 'Reviewer', viewer: 'Team leader (read-only)' };

// Welcome window shown after the first sign-in (and from the "Guide" button).
export default function WelcomeTour({ open, onClose, user, onNavigate }) {
  if (!user) return null;
  const path = tourFor(user);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Welcome to the QA Portal demo"
      footer={<button className="btn btn-primary" onClick={onClose}>Start exploring</button>}
    >
      <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text2)', marginBottom: '1rem' }}>
        This portal tracks the quality of underwriting work: reviewers check deals prepared by analysts,
        log any errors, and the portal turns those reviews into dashboards, KPIs and reports.
        Everything here is <strong>sample data</strong>: feel free to create, edit and delete anything.
      </p>

      <div className="tour-role">
        You are signed in as <strong>{user.name}</strong> · {ROLE_LABEL[user.role] || user.role}
        {user.department ? ` · ${user.department}` : ''}
      </div>

      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.5px', margin: '1rem 0 .5rem' }}>
        Suggested path
      </div>
      <ol className="tour-list">
        {path.map(([id, text], i) => (
          <li key={id}>
            <button className="tour-step" onClick={() => { onNavigate(id); onClose(); }}>
              <span className="tour-num">{i + 1}</span>
              <span style={{ flex: 1, textAlign: 'left' }}>
                <strong>{GUIDES[id]?.title}</strong>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text4)' }}>{text}</span>
              </span>
              <span aria-hidden="true" style={{ color: '#1a56db' }}>→</span>
            </button>
          </li>
        ))}
      </ol>

      <p style={{ fontSize: 12.5, color: 'var(--text4)', marginTop: '1rem', lineHeight: 1.5 }}>
        Every page has a <strong>“How this page works”</strong> panel at the top. Use <strong>Switch user</strong> in the
        top bar to see the portal from another role, and <strong>Reset data</strong> to start over.
      </p>
    </Modal>
  );
}
