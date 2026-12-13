import { X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { EventItem } from '../types/api';

interface AddSeatsModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: string, seats: number) => Promise<void>;
}

export function AddSeatsModal({ event, onClose, onConfirm }: AddSeatsModalProps) {
  const [seats, setSeats] = useState('25');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await onConfirm(event.id, Number(seats));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add seats');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Add Seats — {event.code}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add seats dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-sm text-slate-500">
          {event.name} (currently {event.seatsAvailable} available)
        </p>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="add-seats-input" className="block text-sm font-medium text-slate-700">
              Seats to add
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              required
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}