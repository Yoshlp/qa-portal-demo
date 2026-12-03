'use client';
import { AuthProvider } from '../../hooks/useAuth';
import { DataProvider } from '../../hooks/useData';

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <DataProvider>
        {children}
      </DataProvider>
    </AuthProvider>
  );
}
