import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { EventFormModal } from '../components/EventFormModal';
import { useAuth } from '../context/authContext';
import type { EventItem, EventPayload } from '../types/api';
import { formatDateTime, formatInrFromPaise } from '../utils/format';

export function AdminPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    api
      .searchEvents(token, {})
      .then((data) => {
        if (!cancelled) {
          setEvents(data.events);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load events');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSaveEvent(payload: EventPayload) {
    if (!token) return;
    setError(null);

    if (editingEvent) {
      const { event } = await api.updateEvent(token, editingEvent.id, payload);
      setEvents((prev) => prev.map((item) => (item.id === event.id ? event : item)));
      setToast(`Updated ${event.code}`);
    } else {
      const { event } = await api.createEvent(token, payload);
      setEvents((prev) =>
        [...prev, event].sort(
          (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
        ),
      );
      setToast(`Created ${event.code}`);
    }

    setFormOpen(false);
    setEditingEvent(null);
  }

  async function handleAddSeats(eventId: string, seats: number) {
    if (!token) return;
    const { event } = await api.addSeats(token, eventId, seats);
    setEvents((prev) => prev.map((item) => (item.id === event.id ? event : item)));
    setToast(`Added ${seats} seats to ${event.code}`);
    setSeatsEvent(null);
  }

  async function handleDelete(eventId: string) {
    if (!token) return;
    setError(null);
    try {
      await api.deleteEvent(token, eventId);
      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      setToast('Event deleted');
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete event');
      setConfirmDeleteId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Event Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create events, update pricing or schedules, add seat inventory, and remove unused events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Event
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="mt-5 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="font-semibold text-slate-700">No events created yet</p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Starts</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                    {event.code}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{event.name}</p>
                    <p className="text-xs text-slate-500">{event.venue}</p>
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">{event.category}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(event.startsAt)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {formatInrFromPaise(event.ticketPricePaise)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{event.seatsAvailable}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSeatsEvent(event)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Add Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(event);
                          setFormOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      {confirmDeleteId === event.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-600"
                          >
                            No
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(event.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(event.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
    </main>
  );
}