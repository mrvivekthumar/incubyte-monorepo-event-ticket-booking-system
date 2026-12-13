import { Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { BookModal } from '../components/BookModal';
import { EventCard } from '../components/EventCard';
import { useAuth } from '../context/authContext';
import type { EventItem } from '../types/api';

interface FilterState {
  name: string;
  venue: string;
  category: string;
  from: string;
  to: string;
  minRupees: string;
  maxRupees: string;
}

const INITIAL_FILTERS: FilterState = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minRupees: '',
  maxRupees: '',
};

export function DashboardPage() {
  const { token, user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [isFiltered, setIsFiltered] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    api
      .listUpcomingEvents(token)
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

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      const minPrice =
        filters.minRupees.trim() !== ''
          ? String(Math.round(Number(filters.minRupees) * 100))
          : undefined;
      const maxPrice =
        filters.maxRupees.trim() !== ''
          ? String(Math.round(Number(filters.maxRupees) * 100))
          : undefined;

      const data = await api.searchEvents(token, {
        name: filters.name,
        venue: filters.venue,
        category: filters.category,
        from: filters.from,
        to: filters.to,
        minPrice,
        maxPrice,
      });
      setEvents(data.events);
      setIsFiltered(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleReset() {
    if (!token) return;
    setFilters(INITIAL_FILTERS);
    setIsFiltered(false);
    setLoading(true);
    setError(null);

    try {
      const data = await api.listUpcomingEvents(token);
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load upcoming events');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmBooking(eventId: string, tickets: number) {
    if (!token) return;
    await api.bookTickets(token, eventId, tickets);

    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId ? { ...evt, seatsAvailable: evt.seatsAvailable - tickets } : evt,
      ),
    );
    setToast(
      `Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${selectedEvent?.name ?? 'event'}!`,
    );
    setSelectedEvent(null);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <section className="rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 p-7 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-100">
              Live & Upcoming Experiences
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              {isFiltered ? 'Matching Events' : 'Upcoming Events'}
            </h1>
            <p className="mt-1 text-sm text-indigo-100">
              Discover concerts, conferences, sports fixtures, and theatre shows across India.
            </p>
          </div>
          <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-center backdrop-blur">
            <p className="text-2xl font-bold">{events.length}</p>
            <p className="text-xs text-indigo-100">Events shown</p>
          </div>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span>{toast}</span>
          <div className="flex items-center gap-3">
            <Link to="/bookings" className="font-semibold underline">
              View My Bookings
            </Link>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <span>Search & Filter</span>
        </div>

        <form onSubmit={handleSearch} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            aria-label="Event name"
            placeholder="Search event name..."
            value={filters.name}
            onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="text"
            aria-label="Venue"
            placeholder="Filter by venue..."
            value={filters.venue}
            onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <select
            aria-label="Category"
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              aria-label="Min price in rupees"
              placeholder="Min ₹"
              value={filters.minRupees}
              onChange={(e) => setFilters((f) => ({ ...f, minRupees: e.target.value }))}
              className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              aria-label="Max price in rupees"
              placeholder="Max ₹"
              value={filters.maxRupees}
              onChange={(e) => setFilters((f) => ({ ...f, maxRupees: e.target.value }))}
              className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-from" className="text-xs font-medium text-slate-500">
              From
            </label>
            <input
              id="filter-from"
              type="date"
              value={filters.from}
              onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-to" className="text-xs font-medium text-slate-500">
              To
            </label>
            <input
              id="filter-to"
              type="date"
              value={filters.to}
              onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Search className="h-4 w-4" />
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-700">No events match your criteria</p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting or clearing your search filters.
          </p>
        </div>
      ) : (
        <section className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              userRole={user?.role ?? 'USER'}
              onSelectBook={setSelectedEvent}
            />
          ))}
        </section>
      )}

      {selectedEvent && (
        <BookModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </main>
  );
}