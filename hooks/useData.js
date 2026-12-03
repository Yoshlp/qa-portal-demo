'use client';
import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { api } from '../lib/api';

const DataContext = createContext(null);

const EMPTY_STATE = {
  deals:             [],
  clients:           [],
  analysts:          [],
  teamLeaders:       [],
  issueTypes:        [],
  qualityIssueTypes: [],
  users:             [],
  exceptions:        [],
  challenges:        [],
};

export function DataProvider({ children }) {
  const [S, setS]                   = useState(EMPTY_STATE);
  const [loading, setLoading]       = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('Loading...');
  const [isSyncing, setIsSyncing]   = useState(false);

  const loaded = useRef(false);

  // Full-screen loader only on the first load; later refreshes happen quietly.
  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsSyncing(true);
    if (!loaded.current) setLoading(true);
    setLoadingMsg('Loading portal data...');
    try {
      const data = await api({ action: 'getAll' });
      if (data.success !== false) {
        setS({
          deals:             data.deals             || [],
          clients:           data.clients           || [],
          analysts:          data.analysts          || [],
          teamLeaders:       data.teamLeaders       || [],
          issueTypes:        data.issueTypes        || [],
          qualityIssueTypes: data.qualityIssueTypes || [],
          users:             data.users             || [],
          exceptions:        data.exceptions        || [],
          challenges:        data.challenges        || [],
        });
        loaded.current = true;
      }
    } catch (e) {
      console.error('Load error:', e);
    } finally {
      setLoading(false);
      if (isRefresh) setIsSyncing(false);
    }
  }, []);

  return (
    <DataContext.Provider value={{ S, setS, loading, loadingMsg, isSyncing, loadAll }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  return useContext(DataContext);
}
