import { Armchair, Calendar, MapPin, Tag, Ticket, X } from 'lucide-react';
import type { EventItem } from '../types/api';
import { getCategoryBadgeClass, getCategoryLabel } from '../utils/categories';
import { formatCurrency, formatDateTime } from '../utils/format';
import { EventCoverImage } from './EventCoverImage';
import { Modal } from './Modal';

interface EventDetailsModalProps {
  event: EventItem;
  onClose: () => void;
}

export function EventDetailsModal({ event, onClose }: EventDetailsModalProps) {
  return (
    <Modal titleId="event-details-title" maxWidthClass="max-w-lg">
      <div className="relative -mx-6 -mt-6 mb-5 h-44 overflow-hidden rounded-t-2xl bg-indigo-950">
        <EventCoverImage category={event.category} alt={event.name} />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close event details"
          className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/60 text-white backdrop-blur-sm transition-colors hover:bg-slate-950"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="absolute right-5 bottom-4 left-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-semibold text-white backdrop-blur-sm">
              {event.eventCode}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${getCategoryBadgeClass(
                event.category,
              )}`}
            >
              {getCategoryLabel(event.category)}
            </span>
          </div>
          <h2 id="event-details-title" className="mt-1.5 text-xl font-bold text-white">
            {event.name}
          </h2>
        </div>
      </div>

      <dl className="space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-2 text-slate-600">
            <MapPin className="h-4 w-4 text-purple-600" aria-hidden="true" />
            <span>Venue</span>
          </dt>
          <dd className="text-right font-semibold text-slate-900">{event.venue}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-2 text-slate-600">
            <Tag className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Category</span>
          </dt>
          <dd className="font-semibold text-slate-900">
            {getCategoryLabel(event.category)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-2 text-slate-600">
            <Calendar className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Date &amp; Time</span>
          </dt>
          <dd className="text-right font-semibold text-slate-900">
            {formatDateTime(event.dateTime)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-indigo-100 pt-2.5">
          <dt className="inline-flex items-center gap-2 text-slate-600">
            <Ticket className="h-4 w-4 text-purple-600" aria-hidden="true" />
            <span>Ticket Price</span>
          </dt>
          <dd className="text-base font-extrabold text-indigo-900">
            {formatCurrency(event.ticketPrice)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-2 text-slate-600">
            <Armchair className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Seats Available</span>
          </dt>
          <dd className="font-bold text-slate-900">{event.seatsAvailable}</dd>
        </div>
      </dl>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-purple-700"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
