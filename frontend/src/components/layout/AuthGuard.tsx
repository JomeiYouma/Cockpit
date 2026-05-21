import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useMe } from '@/hooks/useAuth';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';

export function AuthGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { data, isLoading, isError } = useMe();

  if (isLoading) return <FullScreenLoading />;
  if (isError || !data?.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}
