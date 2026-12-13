import { X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { EventCategory, EventItem, EventPayload } from '../types/api';
import { toLocalDateTimeInputValue } from '../utils/format';

interface EventFormModalProps {
  initialEvent?: EventItem | null;
  onClose: () => void;
  onSubmit: (payload: EventPayload) => Promise<void>;
}

export function EventFormModal({ initialEvent, onClose, onSubmit }: EventFormModalProps) {
  const isEditing = Boolean(initialEvent);

  const [code, setCode] = useState(initialEvent?.code ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState<EventCategory>(initialEvent?.category ?? 'concert');
  const [startsAtLocal, setStartsAtLocal] = useState(
    initialEvent ? toLocalDateTimeInputValue(initialEvent.startsAt) : '',
  );
  const [priceRupees, setPriceRupees] = useState(
    initialEvent ? String(initialEvent.ticketPricePaise / 100) : '',
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initialEvent ? String(initialEvent.seatsAvailable) : '50',
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const ticketPricePaise = Math.round(Number(priceRupees) * 100);
      const payload: EventPayload = {
        code,
        name,
        venue,
        category,
        startsAt: new Date(startsAtLocal).toISOString(),
        ticketPricePaise,
        seatsAvailable: Number(seatsAvailable),
      };
      await onSubmit(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event');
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
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">
            {isEditing ? 'Update Event' : 'Add New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-code" className="block text-sm font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="ev-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CON-101"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ev-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="ev-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ev-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="ev-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Indie Electric Night"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ev-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="ev-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Mumbai Dome"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ev-starts" className="block text-sm font-medium text-slate-700">
              Date & Time
            </label>
            <input
              id="ev-starts"
              type="datetime-local"
              required
              value={startsAtLocal}
              onChange={(e) => setStartsAtLocal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-price" className="block text-sm font-medium text-slate-700">
                Ticket Price (₹)
              </label>
              <input
                id="ev-price"
                type="number"
                min={0.01}
                step="0.01"
                required
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
                placeholder="1499"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ev-seats" className="block text-sm font-medium text-slate-700">
                Seats Available
              </label>
              <input
                id="ev-seats"
                type="number"
                min={0}
                step={1}
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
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
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}