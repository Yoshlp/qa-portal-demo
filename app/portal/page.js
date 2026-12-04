'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import Sidebar from '../../components/layout/Sidebar';
import LoadingOverlay from '../../components/layout/LoadingOverlay';
import Toast from '../../components/ui/Toast';
import Settings from '../../components/settings/Settings';
import TeamManagement from '../../components/team/TeamManagement';
import ActivityLog from '../../components/activity/ActivityLog';
import SubmitDeal from '../../components/submit/SubmitDeal';
import Reports   from '../../components/reports/Reports';
import Scorecard from '../../components/scorecard/Scorecard';
import Progress  from '../../components/progress/Progress';
import Overview  from '../../components/overview/Overview';
import KPIs      from '../../components/kpis/KPIs';
import ToDo      from '../../components/todo/ToDo';
import PageGuide   from '../../components/guide/PageGuide';
import WelcomeTour from '../../components/guide/WelcomeTour';
import UserGuide   from '../../components/guide/UserGuide';
import DemoBanner  from '../../components/guide/DemoBanner';
import { GUIDES, guideFor } from '../../components/guide/guides';

const PAGE_IDS = ['overview', 'submit', 'todo', 'kpis', 'scorecard', 'progress', 'reports', 'activity', 'team', 'settings'];

export default function PortalPage() {
  const { currentUser, isAuthLoading, logout } = useAuth();
  const { S, loadAll } = useData();
  const router = useRouter();
  const [activePage, setActivePage] = useState('overview');
  const [editDeal,   setEditDeal]   = useState(null);
  const [tourOpen,   setTourOpen]   = useState(false);
  const [guideOpen,  setGuideOpen]  = useState(false);
  const [guidePage,  setGuidePage]  = useState('basics');
  const openGuide = id => { setGuidePage(id || activePage); setGuideOpen(true); };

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
    if (!isAuthLoading && !currentUser) router.replace('/');
  }, [currentUser, isAuthLoading, router]);

  useEffect(() => {
    if (currentUser && S.clients.length === 0) loadAll(false);
  }, [currentUser]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isAuthLoading || !currentUser) return null;

  return (
    <div className="shell">
      <Toast />
      <LoadingOverlay />
      <Sidebar activePage={activePage} onNavigate={navigate} />
      <WelcomeTour open={tourOpen} onClose={() => setTourOpen(false)} user={currentUser} onNavigate={navigate} />

      <UserGuide open={guideOpen} page={guidePage} user={currentUser} onClose={() => setGuideOpen(false)} onGo={navigate} />

      <div className="content">
        <DemoBanner onOpenGuide={() => setTourOpen(true)} onOpenUserGuide={() => openGuide(activePage)} onSwitchUser={switchUser} />
        <main className="main">
          {PAGE_IDS.map(id => (
            <section key={id} className={`page${activePage === id ? ' active' : ''}`} aria-labelledby={`title-${id}`}>
              <header className="page-head">
                <div>
                  <h1 className="page-title" id={`title-${id}`}>
                    {id === 'submit' && editDeal ? 'Edit review' : GUIDES[id]?.title}
                  </h1>
                  <p className="page-desc">{guideFor(id, currentUser)?.what}</p>
                </div>
              </header>
              <PageGuide pageId={id} onOpenFull={openGuide} />
              {id === 'settings'  ? <Settings /> :
               id === 'team'      ? <TeamManagement /> :
               id === 'activity'  ? <ActivityLog /> :
               id === 'submit'    ? <SubmitDeal editDeal={editDeal} onDone={() => setEditDeal(null)} onNavigate={navigate} /> :
               id === 'reports'   ? <Reports /> :
               id === 'scorecard' ? <Scorecard /> :
               id === 'progress'  ? <Progress /> :
               id === 'overview'  ? <Overview openEdit={openEdit} /> :
               id === 'kpis'      ? <KPIs /> :
               id === 'todo'      ? <ToDo /> : null}
            </section>
          ))}
        </main>
      </div>
    </div>
  );
}
