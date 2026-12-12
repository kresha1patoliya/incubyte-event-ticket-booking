import { useEffect, useState } from 'react';
import {
  Armchair,
  Eye,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventDetailsModal } from '../components/EventDetailsModal';
import { EventFormModal } from '../components/EventFormModal';
import { useAuth } from '../context/useAuth';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  fetchUpcomingEvents,
  updateEvent,
} from '../services/apiClient';
import type { EventItem, EventPayload } from '../types/api';
import { getCategoryBadgeClass, getCategoryLabel } from '../utils/categories';
import { formatCurrency, formatDateTime } from '../utils/format';

export function AdminDashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [detailsEvent, setDetailsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;

    fetchUpcomingEvents(token)
      .then((data) => {
        if (active) {
          setEvents(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load events.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSaveEvent = async (payload: EventPayload) => {
    if (!token) return;
    setError(null);
    if (editingEvent) {
      const updated = await updateEvent(token, editingEvent.id, payload);
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSuccessMessage(`Event updated: "${updated.name}".`);
    } else {
      const created = await createEvent(token, payload);
      setEvents((prev) =>
        [...prev, created].sort(
          (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
        ),
      );
      setSuccessMessage(`Event created: "${created.name}".`);
    }
    setFormOpen(false);
    setEditingEvent(null);
  };

  const handleAddSeats = async (eventId: string, seats: number) => {
    if (!token) return;
    const updated = await addSeatsToEvent(token, eventId, seats);
    setEvents((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setSuccessMessage(`Added ${seats} seats to "${updated.name}".`);
    setSeatsEvent(null);
  };

  const handleConfirmDelete = async () => {
    if (!token || !deletingEvent) return;
    setDeletingBusy(true);
    setError(null);
    try {
      await deleteEvent(token, deletingEvent.id);
      setEvents((prev) => prev.filter((item) => item.id !== deletingEvent.id));
      setSuccessMessage(`Event deleted: "${deletingEvent.name}".`);
      setDeletingEvent(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete event.');
      setDeletingEvent(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  const totalSeatsOpen = events.reduce((sum, item) => sum + item.seatsAvailable, 0);
  const soldOutCount = events.filter((item) => item.seatsAvailable === 0).length;
  const averagePrice =
    events.length > 0
      ? events.reduce((sum, item) => sum + item.ticketPrice, 0) / events.length
      : 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Administrator Controls
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, delete events, and manage seat capacity across all categories.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all hover:from-indigo-700 hover:to-purple-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Event</span>
        </button>
      </div>

      {!loading && (
        <div
          data-testid="admin-stats"
          className="grid grid-cols-2 gap-4 sm:grid-cols-4"
        >
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Events
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {events.length}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Seats Open
            </p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-700">
              {totalSeatsOpen.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sold Out
            </p>
            <p className="mt-1 text-2xl font-extrabold text-rose-600">
              {soldOutCount}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Average Price
            </p>
            <p className="mt-1 text-2xl font-extrabold text-purple-800">
              {formatCurrency(averagePrice)}
            </p>
          </div>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          {successMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-indigo-100 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-3 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm font-medium text-slate-600">Loading events...</p>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-indigo-200 bg-white p-12 text-center shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">
            No upcoming events yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create your first event to start accepting ticket bookings.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-indigo-100 text-left text-sm">
              <thead className="bg-indigo-50/70 text-xs font-bold uppercase tracking-wider text-indigo-900">
                <tr>
                  <th className="px-4 py-3.5">Code</th>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Date &amp; Time</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="transition-colors hover:bg-indigo-50/30"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-indigo-700">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">{event.venue}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${getCategoryBadgeClass(
                          event.category,
                        )}`}
                      >
                        {getCategoryLabel(event.category)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                      {formatDateTime(event.dateTime)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-bold text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`font-bold ${
                          event.seatsAvailable === 0
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {event.seatsAvailable}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailsEvent(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(event);
                            setFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Seats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingEvent(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => {
            setFormOpen(false);
            setEditingEvent(null);
          }}
          onSubmit={handleSaveEvent}
        />
      )}

      {seatsEvent && (
        <AddSeatsModal
          event={seatsEvent}
          onClose={() => setSeatsEvent(null)}
          onConfirm={handleAddSeats}
        />
      )}

      {deletingEvent && (
        <ConfirmDialog
          title="Delete Event"
          description={`Are you sure you want to delete "${deletingEvent.name}" (${deletingEvent.eventCode})? Events with existing bookings cannot be deleted.`}
          confirmLabel="Confirm Delete"
          cancelLabel="Cancel"
          busy={deletingBusy}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setDeletingEvent(null)}
        />
      )}

      {detailsEvent && (
        <EventDetailsModal
          event={detailsEvent}
          onClose={() => setDetailsEvent(null)}
        />
      )}
    </section>
  );
}
