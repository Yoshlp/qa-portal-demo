'use client';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';

const NAV_ITEMS = [
  { id: 'dashboard',  label: 'Accuracy' },
  { id: 'quality',    label: 'Quality' },
  { id: 'overview',   label: 'Overview' },
  { id: 'submit',     label: 'Submit Deal', viewerHidden: true },
  { id: 'reports',    label: 'Reports',     adminOnly: true },
  { id: 'team',       label: 'Team',        adminOnly: true },
  { id: 'progress',   label: 'Progress',    adminOnly: true },
  { id: 'scorecard',  label: 'Scorecard',   viewerHidden: true },
  { id: 'activity',   label: 'Activity',    adminOnly: true, viewerAllowed: true },
  { id: 'kpis',       label: 'KPIs',        viewerHidden: true },
  { id: 'loginqa',    label: 'Logins QA',   loginqaOnly: true },
];

export default function TopBar({ activePage, onNavigate }) {
  const { currentUser, isAdmin, isViewer, canChallenge, canSeeLoginQA, logout } = useAuth();
  const { isSyncing, loadAll, S } = useData();
  const deals = S?.deals;
  const [isDark, setIsDark]      = useState(false);

  const myWeekCount = useMemo(() => {
    if (!currentUser || !deals?.length) return 0;
    const now = new Date();
    const dow = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() + (dow === 0 ? -6 : 1 - dow));
    monday.setHours(0, 0, 0, 0);
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);
    friday.setHours(23, 59, 59, 999);
    return deals.filter(d => {
      if (d.submittedBy !== currentUser.name || !d.createdAt) return false;
      const dt = new Date(d.createdAt);
      return dt >= monday && dt <= friday;
    }).length;
  }, [deals, currentUser]);

  useEffect(() => {
    const saved = localStorage.getItem('qa_darkmode');
    if (saved === '1') {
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

  function handleRefresh() {
    loadAll(true);
  }

  function handleLogout() {
    logout();
    try { sessionStorage.clear(); } catch {}
    window.location.href = '/';
  }

  return (
    <div className="topbar">
      <div className="logo"><span>QA</span> Portal</div>

      <nav className="nav">
        {NAV_ITEMS
          .filter(n => {
            if (n.adminOnly && !isAdmin()) {
              if (n.viewerAllowed && canChallenge()) return true;
              return false;
            }
            if (n.loginqaOnly  && !canSeeLoginQA()) return false;
            if (n.viewerHidden && isViewer())       return false;
            return true;
          })
          .map(n => (
            <button
              key={n.id}
              className={`nav-btn${activePage === n.id ? ' active' : ''}`}
              onClick={() => onNavigate(n.id)}
            >
              {n.label}
              {n.id === 'submit' && myWeekCount > 0 && (
                <span style={{
                  background: '#1a56db', color: '#fff', borderRadius: 999,
                  fontSize: 10, fontWeight: 700, padding: '1px 5px',
                  marginLeft: 5, lineHeight: 1.5, display: 'inline-block',
                  minWidth: 16, textAlign: 'center',
                }}>{myWeekCount}</span>
              )}
            </button>
          ))
        }
      </nav>

      <button
        className={`sync-btn${isSyncing ? ' spinning' : ''}`}
        title="Refresh data"
        aria-label="Refresh data"
        onClick={handleRefresh}
      >
        ↻
      </button>

      <button
        className={`nav-btn${activePage === 'todo' ? ' active' : ''}`}
        onClick={() => onNavigate('todo')}
        style={{ flexShrink: 0 }}
      >
        To Do
      </button>

      <button
        onClick={toggleDark}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        style={{ background: 'none', border: 'none', width: 32, height: 32, fontSize: 17, cursor: 'pointer', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)', transition: 'all .15s', flexShrink: 0 }}
      >
        {isDark ? '☀' : '☾'}
      </button>

      <div className="user-pill">
        <div className="user-dot"></div>
        <span>{currentUser?.name || '—'}</span>
      </div>

      <button
        onClick={handleLogout}
        title="Log out"
        style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', color: 'var(--text3)', transition: 'all .15s', flexShrink: 0 }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = 'var(--danger)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
      >
        Log out
      </button>

      {isAdmin() && (
        <button
          className={`gear-btn${activePage === 'settings' ? ' active' : ''}`}
          title="Settings"
          aria-label="Settings"
          onClick={() => onNavigate('settings')}
        >
          ⚙
        </button>
      )}
    </div>
  );
}
