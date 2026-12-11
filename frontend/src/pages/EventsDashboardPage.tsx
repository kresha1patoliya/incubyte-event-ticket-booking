import { useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import { fetchUpcomingEvents } from '../services/apiClient';

export function EventsDashboardPage() {
  const { token } = useAuth();

  useEffect(() => {
    if (token) {
      void fetchUpcomingEvents(token).catch(() => {});
    }
  }, [token]);

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
    </section>
  );
}
