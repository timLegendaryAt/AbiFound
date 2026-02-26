import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { usePageVisibility } from '@/hooks/usePageVisibility';

const ROUTE_TO_PAGE_KEY: Record<string, string> = {
  '/dashboard': 'canvas',
  '/report': 'report',
  '/deck': 'deck',
  '/workload': 'workload',
  '/diligence': 'diligence',
  '/calendar': 'calendar',
  '/relationships': 'relationships',
  '/messages': 'messages',
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { user, isLoading, isAdmin, isImpersonating, onboardingCompleted } = useAuth();
  const { hasAccess } = useFeatureAccess();
  const { isPageVisible } = usePageVisibility();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdmin && !isImpersonating) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!onboardingCompleted && !isAdmin && !isImpersonating && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  // Unified tier-based page gating via DB tier_definitions
  const pageKey = ROUTE_TO_PAGE_KEY[location.pathname];
  if (pageKey && !isAdmin && !isImpersonating && !hasAccess(pageKey as any)) {
    return <Navigate to="/report" replace />;
  }

  // Page visibility gating: if a page is globally disabled, redirect non-admins
  if (pageKey && !isAdmin && !isImpersonating && !isPageVisible(pageKey)) {
    return <Navigate to="/report" replace />;
  }

  return <>{children}</>;
}
