'use client';
import { createContext, useContext, useState, useEffect } from 'react';
import { authenticate, delay } from '../lib/demoStore';

const AuthContext = createContext(null);
const SESSION_KEY = 'qa_current_user';

export function AuthProvider({ children }) {
  const [currentUser,   setCurrentUser]   = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Restore session from sessionStorage on mount
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(SESSION_KEY);
      if (stored) setCurrentUser(JSON.parse(stored));
    } catch {}
    setIsAuthLoading(false);
  }, []);

  // Demo sign-in: checks the account against the in-browser demo store.
  async function login(username, password) {
    const user = await delay(authenticate(username, password), 300);
    if (user) {
      setCurrentUser(user);
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(user)); } catch {}
      return { success: true, user };
    }
    return { success: false, error: 'Incorrect username or password.' };
  }

  function logout() {
    setCurrentUser(null);
    try { sessionStorage.removeItem(SESSION_KEY); } catch {}
  }

  const isAdmin  = () => currentUser?.role === 'admin';
  const isViewer = () => currentUser?.role === 'viewer';

  function canEditDeal(deal) {
    return isAdmin() || (deal && String(deal.submittedBy) === String(currentUser?.name));
  }

  // Login QA dashboard: admins, management and the Logins QA team
  function canSeeLoginQA() {
    return isAdmin() || ['Management', 'Logins QA'].includes(currentUser?.department);
  }

  function canApproveExceptions() {
    return currentUser?.canApproveExceptions === true;
  }

  // Team leaders (viewers) can dispute a review
  function canChallenge() {
    return isViewer() || currentUser?.canChallenge === true;
  }

  // Admins may submit any submission type
  function canOverrideType() {
    return isAdmin();
  }

  return (
    <AuthContext.Provider value={{ currentUser, isAuthLoading, login, logout, isAdmin, isViewer, canEditDeal, canSeeLoginQA, canApproveExceptions, canChallenge, canOverrideType }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
