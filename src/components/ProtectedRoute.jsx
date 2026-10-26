import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function FullScreenLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-surface">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-ink-100 border-t-ink-900" />
    </div>
  );
}

function NoAccess() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="text-2xl font-semibold text-ink-900">You don't have access to this page</h1>
      <p className="mt-2 text-muted">
        Your role does not include this area. If you think this is a mistake, ask the HR office to review your role.
      </p>
    </div>
  );
}

export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <NoAccess />;
  return <Outlet />;
}