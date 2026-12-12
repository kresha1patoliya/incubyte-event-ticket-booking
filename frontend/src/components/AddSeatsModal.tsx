import { useState, type FormEvent } from 'react';
import { Armchair, X } from 'lucide-react';
import type { EventItem } from '../types/api';
import { Modal } from './Modal';

interface AddSeatsModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: string, seats: number) => Promise<void>;
}

export function AddSeatsModal({ event, onClose, onConfirm }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedSeats = Number(seatsInput);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setError('Please enter a whole number of at least 1 seat.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(event.id, parsedSeats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal titleId="add-seats-title" maxWidthClass="max-w-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
            <Armchair className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
              Add Seats — {event.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Current seats available:{' '}
              <span className="font-bold text-indigo-700">{event.seatsAvailable}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close add seats dialog"
          className="rounded-xl p-1 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="seats-to-add"
            className="block text-sm font-semibold text-slate-700"
          >
            Seats to Add
          </label>
          <input
            id="seats-to-add"
            type="number"
            min={1}
            step={1}
            value={seatsInput}
            onChange={(e) => setSeatsInput(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-purple-700 disabled:opacity-60"
          >
            {submitting ? 'Adding...' : 'Confirm Seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
