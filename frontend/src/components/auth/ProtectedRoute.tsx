import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="vybe-panel-solid flex items-center gap-3 rounded-2xl px-5 py-3.5 shadow-vybe-glow">
          <div className="h-2.5 w-2.5 animate-ping rounded-full bg-[var(--vybe-accent)]" />
          <span className="font-display text-sm font-medium tracking-wide">
            Syncing your VYBE universe…
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
