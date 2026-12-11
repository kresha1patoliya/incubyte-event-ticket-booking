import type { EventItem } from '../types/api';
import { formatCurrency, formatDateTime } from '../utils/format';
import { Modal } from './Modal';

interface EventDetailsModalProps {
  event: EventItem;
  onClose: () => void;
}

export function EventDetailsModal({ event, onClose }: EventDetailsModalProps) {
  return (
    <Modal titleId="event-details-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
          <h2
            id="event-details-title"
            className="mt-1.5 text-xl font-bold text-slate-900"
          >
            {event.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close event details"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          ✕
        </button>
      </div>

      <dl className="mt-4 space-y-2.5 rounded-xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Venue</dt>
          <dd className="text-right font-medium text-slate-900">{event.venue}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Category</dt>
          <dd className="capitalize font-medium text-slate-900">{event.category}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Date &amp; Time</dt>
          <dd className="text-right font-medium text-slate-900">
            {formatDateTime(event.dateTime)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Ticket Price</dt>
          <dd className="font-medium text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Seats Available</dt>
          <dd className="font-semibold text-slate-900">{event.seatsAvailable}</dd>
        </div>
      </dl>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
