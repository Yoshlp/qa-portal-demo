'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import TopBar from '../../components/layout/TopBar';
import LoadingOverlay from '../../components/layout/LoadingOverlay';
import Toast from '../../components/ui/Toast';
import Settings from '../../components/settings/Settings';
import TeamManagement from '../../components/team/TeamManagement';
import ActivityLog from '../../components/activity/ActivityLog';
import SubmitDeal from '../../components/submit/SubmitDeal';
import Reports   from '../../components/reports/Reports';
import Scorecard from '../../components/scorecard/Scorecard';
import Progress  from '../../components/progress/Progress';
import DashPage  from '../../components/dashboards/DashPage';
import Overview  from '../../components/overview/Overview';
import KPIs      from '../../components/kpis/KPIs';
import ToDo      from '../../components/todo/ToDo';
import PageGuide   from '../../components/guide/PageGuide';
import WelcomeTour from '../../components/guide/WelcomeTour';
import DemoBanner  from '../../components/guide/DemoBanner';

const PAGES = [
  { id: 'dashboard',  label: 'Accuracy Dashboard' },
  { id: 'quality',    label: 'Quality Dashboard' },
  { id: 'overview',   label: 'Overview' },
  { id: 'submit',     label: 'Submit Deal' },
  { id: 'reports',    label: 'Reports' },
  { id: 'team',       label: 'Team' },
  { id: 'progress',   label: 'Progress' },
  { id: 'scorecard',  label: 'Scorecard' },
  { id: 'activity',   label: 'Activity' },
  { id: 'kpis',       label: 'KPIs' },
  { id: 'todo',       label: 'To Do' },
  { id: 'settings',   label: 'Settings' },
  { id: 'loginqa',    label: 'Logins QA Dashboard' },
];

export default function PortalPage() {
  const { currentUser, isAuthLoading, logout } = useAuth();
  const { S, loadAll } = useData();
  const router = useRouter();
  const [activePage, setActivePage] = useState('dashboard');
  const [editDeal,   setEditDeal]   = useState(null);
  const [tourOpen,   setTourOpen]   = useState(false);

  // Show the welcome tour right after signing in
  useEffect(() => {
    if (!currentUser) return;
    try {
      if (sessionStorage.getItem('qa_show_tour') === '1') {
        sessionStorage.removeItem('qa_show_tour');
        setTourOpen(true);
      }
    } catch {}
  }, [currentUser]);

  function navigate(id) {
    setActivePage(id);
    document.querySelector('.content')?.scrollTo({ top: 0 });
  }

  function switchUser() {
    logout();
    window.location.href = '/';
  }

  function openEdit(deal) {
    setEditDeal(deal);
    navigate('submit');
  }

  useEffect(() => {
    if (!isAuthLoading && !currentUser) {
      router.replace('/');
    }
  }, [currentUser, isAuthLoading, router]);

  useEffect(() => {
    if (currentUser && S.clients.length === 0) {
      loadAll(false);
    }
  }, [currentUser]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isAuthLoading || !currentUser) return null;

  return (
    <>
      <Toast />
      <LoadingOverlay />
      <TopBar activePage={activePage} onNavigate={navigate} />
      <DemoBanner onOpenGuide={() => setTourOpen(true)} onSwitchUser={switchUser} />
      <WelcomeTour open={tourOpen} onClose={() => setTourOpen(false)} user={currentUser} onNavigate={navigate} />

      <div className="content">
        <div className="main">
          {PAGES.map(p => (
            <div
              key={p.id}
              className={`page${activePage === p.id ? ' active' : ''}`}
            >
              <PageGuide pageId={p.id} />
              {p.id === 'settings'  ? <Settings /> :
               p.id === 'team'      ? <TeamManagement /> :
               p.id === 'activity'  ? <ActivityLog /> :
               p.id === 'submit'    ? <SubmitDeal editDeal={editDeal} onDone={() => setEditDeal(null)} /> :
               p.id === 'reports'   ? <Reports /> :
               p.id === 'scorecard' ? <Scorecard /> :
               p.id === 'progress'  ? <Progress /> :
               p.id === 'dashboard' ? <DashPage mode="accuracy" openEdit={openEdit} /> :
               p.id === 'quality'   ? <DashPage mode="quality"  openEdit={openEdit} /> :
               p.id === 'overview'  ? <Overview openEdit={openEdit} /> :
               p.id === 'kpis'      ? <KPIs /> :
               p.id === 'todo'      ? <ToDo /> :
               p.id === 'loginqa'   ? <DashPage mode="loginqa" openEdit={openEdit} /> : (
                <div style={{ padding: '2rem 0', color: 'var(--text4)', fontSize: 14 }}>
                  <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--text1)', marginBottom: '0.5rem' }}>
                    {p.label}
                  </div>
                  Coming soon — Fase 4
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
