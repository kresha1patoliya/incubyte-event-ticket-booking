import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/useAuth';
import { cancelBooking, fetchMyBookings } from '../services/apiClient';
import type { BookingItem } from '../types/api';
import { formatCurrency, formatDateTime, hasEventStarted } from '../utils/format';

export function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;

    fetchMyBookings(token)
      .then((data) => {
        if (active) {
          setBookings(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load bookings.');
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

  const handleConfirmCancel = async () => {
    if (!token || !pendingCancel) return;
    setCancelling(true);
    setError(null);
    try {
      const updated = await cancelBooking(token, pendingCancel.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSuccessMessage(
        `Booking cancelled for ${updated.event.name}. Seats have been returned.`,
      );
      setPendingCancel(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
      setPendingCancel(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your reservations and cancel eligible upcoming bookings.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Browse Events
        </Link>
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
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            You have no bookings yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore upcoming events to book your first tickets.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Discover Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const canCancel =
              booking.status === 'confirmed' &&
              !hasEventStarted(booking.event.dateTime);

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                      {booking.event.eventCode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event.name}
                  </h2>

                  <p className="text-sm text-slate-600">
                    {booking.event.venue} &bull; {formatDateTime(booking.event.dateTime)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Booked on {formatDateTime(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <p className="text-lg font-bold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                    <p className="text-xs text-slate-600">
                      {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setPendingCancel(booking)}
                      className="rounded-lg border border-rose-300 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pendingCancel && (
        <ConfirmDialog
          title="Cancel Booking"
          description={`Are you sure you want to cancel ${pendingCancel.tickets} ticket(s) for ${pendingCancel.event.name}?`}
          confirmLabel="Confirm Cancellation"
          cancelLabel="Keep Booking"
          busy={cancelling}
          onConfirm={() => void handleConfirmCancel()}
          onCancel={() => setPendingCancel(null)}
        />
      )}
    </section>
  );
}
