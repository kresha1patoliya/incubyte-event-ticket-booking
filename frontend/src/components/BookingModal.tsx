import { useState, type FormEvent } from 'react';
import { Calendar, MapPin, Ticket, X } from 'lucide-react';
import type { EventItem } from '../types/api';
import { getCategoryLabel } from '../utils/categories';
import { formatCurrency, formatDateTime } from '../utils/format';
import { Modal } from './Modal';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: string, tickets: number) => Promise<void>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedTickets = Number(ticketsInput);
  const isValidCount =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.seatsAvailable;

  const estimatedTotal = isValidCount ? event.ticketPrice * parsedTickets : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (parsedTickets > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seats are available.`);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(event.id, parsedTickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal titleId="booking-modal-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-lg bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700">
            {event.eventCode}
          </span>
          <h2 id="booking-modal-title" className="mt-2 text-xl font-bold text-slate-900">
            {event.name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-purple-500" aria-hidden="true" />
              {event.venue}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
              {formatDateTime(event.dateTime)}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking dialog"
          className="rounded-xl p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <dl className="mt-4 space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-600">Category</dt>
          <dd className="font-semibold text-slate-900">
            {getCategoryLabel(event.category)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-600">Price per Ticket</dt>
          <dd className="font-semibold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-600">Seats Available</dt>
          <dd className="font-semibold text-emerald-700">{event.seatsAvailable}</dd>
        </div>
      </dl>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="booking-tickets-input"
            className="block text-sm font-semibold text-slate-700"
          >
            Number of Tickets
          </label>
          <input
            id="booking-tickets-input"
            type="number"
            min={1}
            max={event.seatsAvailable}
            step={1}
            value={ticketsInput}
            onChange={(e) => setTicketsInput(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 px-4 py-3.5">
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-indigo-700">
              Total Payable (INR)
            </span>
            <span className="text-xs text-slate-600">
              Calculated server-side on confirmation
            </span>
          </div>
          <span className="text-xl font-extrabold text-indigo-900">
            {formatCurrency(estimatedTotal)}
          </span>
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all hover:from-indigo-700 hover:to-purple-700 disabled:opacity-60"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Booking...' : 'Confirm Booking'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
