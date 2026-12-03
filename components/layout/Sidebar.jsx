'use client';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { ini } from '../../lib/constants';
import Logo from '../ui/Logo';

// Simple stroke icons (24px grid)
const I = {
  overview: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z" />,
  submit:   <><path d="M9 4h6l1 2h3v14H5V6h3z" /><path d="M9 13l2 2 4-4" /></>,
  todo:     <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></>,
  kpis:     <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  scorecard:<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  progress: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  reports:  <><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4M9 13h6M9 17h6" /></>,
  activity: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  team:     <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2" /><path d="M16 4.5a3 3 0 010 6M18 14.6c1.8.7 2.8 2.4 3 5.4" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z" /></>,
  moon:     <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />,
  sun:      <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  logout:   <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
};
export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {I[name]}
    </svg>
  );
}

// who: 'all' | 'reviewers' (not viewers) | 'admin' | 'admin+viewer'
export const NAV_GROUPS = [
  { label: 'Work', items: [
    { id: 'overview', label: 'Dashboard',     who: 'all' },
    { id: 'submit',   label: 'Log a review',  who: 'reviewers' },
    { id: 'todo',     label: 'To do',         who: 'reviewers' },
  ]},
  { label: 'Performance', items: [
    { id: 'kpis',      label: 'KPIs',      who: 'reviewers' },
    { id: 'scorecard', label: 'Scorecard', who: 'reviewers' },
    { id: 'progress',  label: 'Progress',  who: 'admin' },
  ]},
  { label: 'Manage', items: [
    { id: 'reports',  label: 'Reports',             who: 'admin' },
    { id: 'activity', label: 'Activity & approvals', who: 'admin+viewer' },
    { id: 'team',     label: 'Team',                who: 'admin' },
    { id: 'settings', label: 'Settings',            who: 'admin' },
  ]},
];

const ROLE_LABEL = { admin: 'Administrator', user: 'QA reviewer', viewer: 'Team leader' };

export default function Sidebar({ activePage, onNavigate }) {
  const { currentUser, isAdmin, isViewer, logout } = useAuth();
  const { S } = useData();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (localStorage.getItem('qa_darkmode') === '1') {
      document.body.classList.add('dark');
      setIsDark(true);
    }
  }, []);

  function toggleDark() {
    const next = !isDark;
    setIsDark(next);
    document.body.classList.toggle('dark', next);
    localStorage.setItem('qa_darkmode', next ? '1' : '0');
  }

  function signOut() {
    logout();
    try { sessionStorage.clear(); } catch {}
    window.location.href = '/';
  }

  // Reviews this user logged this week (shown next to "Log a review")
  const myWeekCount = useMemo(() => {
    if (!currentUser || !S?.deals?.length) return 0;
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() + (now.getDay() === 0 ? -6 : 1 - now.getDay()));
    monday.setHours(0, 0, 0, 0);
    return S.deals.filter(d => d.submittedBy === currentUser.name && new Date(d.createdAt) >= monday).length;
  }, [S?.deals, currentUser]);

  const pendingApprovals = useMemo(() =>
    (S?.exceptions || []).filter(e => e.status === 'pending').length +
    (S?.challenges || []).filter(c => c.status === 'pending').length, [S?.exceptions, S?.challenges]);

  function allowed(who) {
    if (who === 'all') return true;
    if (who === 'reviewers') return !isViewer();
    if (who === 'admin') return isAdmin();
    if (who === 'admin+viewer') return isAdmin() || isViewer();
    return false;
  }

  return (
    <aside className="side" aria-label="Main navigation">
      <div className="side-brand">
        <Logo size={34} variant="light" pulse={activePage} />
        <div>
          <div className="side-name">QA Portal</div>
          <div className="side-sub">Case review tracking</div>
        </div>
      </div>

      {NAV_GROUPS.map(g => {
        const items = g.items.filter(i => allowed(i.who));
        if (!items.length) return null;
        return (
          <div key={g.label} className="side-group">
            <div className="side-group-label">{g.label}</div>
            {items.map(i => (
              <button
                key={i.id}
                className={`side-link${activePage === i.id ? ' active' : ''}`}
                onClick={() => onNavigate(i.id)}
                aria-current={activePage === i.id ? 'page' : undefined}
              >
                <Icon name={i.id} />
                {i.label}
                {i.id === 'submit' && myWeekCount > 0 && <span className="side-count" title="Reviews you logged this week">{myWeekCount}</span>}
                {i.id === 'activity' && isAdmin() && pendingApprovals > 0 && <span className="side-count" title="Pending approvals">{pendingApprovals}</span>}
              </button>
            ))}
          </div>
        );
      })}

      <div className="side-foot">
        <button className="side-link" onClick={toggleDark}>
          <Icon name={isDark ? 'sun' : 'moon'} />
          {isDark ? 'Light mode' : 'Dark mode'}
        </button>
        <button className="side-link" onClick={signOut}>
          <Icon name="logout" />
          Sign out
        </button>
        <div className="side-user">
          <span className="av">{ini(currentUser?.name)}</span>
          <div style={{ minWidth: 0 }}>
            <div className="side-user-name">{currentUser?.name}</div>
            <div className="side-user-role">{ROLE_LABEL[currentUser?.role] || currentUser?.role}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
