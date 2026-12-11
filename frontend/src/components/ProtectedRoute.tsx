import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <section className="mx-auto max-w-lg py-16 text-center">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-8">
          <h1 className="text-xl font-semibold text-rose-900">
            Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-rose-700">
            You do not have permission to view this page. Only administrators can manage events.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Back to Events
          </Link>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
