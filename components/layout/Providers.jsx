'use client';
import { AuthProvider } from '../../hooks/useAuth';
import { DataProvider } from '../../hooks/useData';
import SlidingPills from '../ui/SlidingPills';

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <DataProvider>
        {children}
        <SlidingPills />
      </DataProvider>
    </AuthProvider>
  );
}
