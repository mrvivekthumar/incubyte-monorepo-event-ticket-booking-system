import { Calendar, MapPin, Tag, Users } from 'lucide-react';
import type { EventCategory, EventItem, Role } from '../types/api';
import { formatDateTime, formatInrFromPaise, hasEventStarted } from '../utils/format';

const CATEGORY_STYLES: Record<EventCategory, string> = {
  concert: 'bg-fuchsia-100 text-fuchsia-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800',
};

interface EventCardProps {
  event: EventItem;
  userRole: Role;
  onSelectBook: (event: EventItem) => void;
}

export function EventCard({ event, userRole, onSelectBook }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const started = hasEventStarted(event.startsAt);
  const bookDisabled = soldOut || started;

  let bookLabel = 'Book Tickets';
  if (started) {
    bookLabel = 'Event Started';
  } else if (soldOut) {
    bookLabel = 'Sold Out';
  }

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${CATEGORY_STYLES[event.category]}`}
          >
            {event.category}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
            <Tag className="h-3 w-3" />
            {event.code}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h2>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatDateTime(event.startsAt)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <dd
              className={
                soldOut
                  ? 'font-semibold text-rose-600'
                  : event.seatsAvailable <= 10
                    ? 'font-medium text-amber-600'
                    : ''
              }
            >
              {soldOut ? 'No seats remaining' : `${event.seatsAvailable} seats left`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-500">Ticket price</p>
          <p className="text-lg font-bold text-slate-900">
            {formatInrFromPaise(event.ticketPricePaise)}
          </p>
        </div>

        {userRole === 'ADMIN' ? (
          <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
            Admin view
          </span>
        ) : (
          <button
            type="button"
            disabled={bookDisabled}
            onClick={() => onSelectBook(event)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            {bookLabel}
          </button>
        )}
      </div>
    </article>
  );
}