import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Compass,
  MapPin,
  Ticket,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventCoverImage } from '../components/EventCoverImage';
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

  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
  const ticketsReserved = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
  const confirmedSpend = confirmedBookings.reduce((sum, b) => sum + b.totalPrice, 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            Reservation History
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your reservations and cancel eligible upcoming bookings.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-xs transition-colors hover:bg-indigo-50"
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>Browse Events</span>
        </Link>
      </div>

      {!loading && bookings.length > 0 && (
        <div
          data-testid="bookings-summary"
          className="grid grid-cols-2 gap-4 sm:grid-cols-4"
        >
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Bookings
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {bookings.length}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Confirmed
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">
              {confirmedBookings.length}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tickets Reserved
            </p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-700">
              {ticketsReserved}
            </p>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Confirmed Spend
            </p>
            <p className="mt-1 text-2xl font-extrabold text-purple-800">
              {formatCurrency(confirmedSpend)}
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
          <p className="text-sm font-medium text-slate-600">Loading your bookings...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-indigo-200 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Ticket className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            You have no bookings yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore upcoming events to book your first tickets.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-purple-700"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Discover Events</span>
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
                className="flex flex-col justify-between gap-5 overflow-hidden rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-indigo-950 sm:h-24 sm:w-36">
                    <EventCoverImage
                      category={booking.event.category}
                      alt={booking.event.name}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                        {booking.event.eventCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          booking.status === 'confirmed'
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-slate-900">
                      {booking.event.name}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-purple-500" aria-hidden="true" />
                        {booking.event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                        {formatDateTime(booking.event.dateTime)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Booked on {formatDateTime(booking.bookedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <p className="text-xl font-extrabold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                    <p className="text-xs font-medium text-slate-600">
                      {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setPendingCancel(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Cancel Booking</span>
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
