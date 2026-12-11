import { useEffect, useState } from 'react';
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

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, delete events, and manage seat capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center self-start rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Create Event
        </button>
      </div>

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {successMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          Loading events...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No upcoming events yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create your first event to start accepting ticket bookings.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">{event.venue}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 capitalize text-slate-700">
                      {event.category}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {formatDateTime(event.dateTime)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                      {event.seatsAvailable}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailsEvent(event)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(event);
                            setFormOpen(true);
                          }}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(event)}
                          className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                        >
                          Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingEvent(event)}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          Delete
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
