'use client';
import { useData } from '../../hooks/useData';

export default function LoadingOverlay() {
  const { loading, loadingMsg } = useData();

  return (
    <div className={`loading-overlay${loading ? '' : ' hidden'}`}>
      <div className="spinner"></div>
      <p>{loadingMsg || 'Loading...'}</p>
    </div>
  );
}
