import { useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import { fetchUpcomingEvents } from '../services/apiClient';

export function AdminDashboardPage() {
  const { token } = useAuth();

  useEffect(() => {
    if (token) {
      void fetchUpcomingEvents(token).catch(() => {});
    }
  }, [token]);

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
    </section>
  );
}
