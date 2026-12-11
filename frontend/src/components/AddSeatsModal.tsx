import { useState, type FormEvent } from 'react';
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
      <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
        Add Seats — {event.name}
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Current seats available: <span className="font-semibold">{event.seatsAvailable}</span>
      </p>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="seats-to-add"
            className="block text-sm font-medium text-slate-700"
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
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? 'Adding...' : 'Confirm Seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
