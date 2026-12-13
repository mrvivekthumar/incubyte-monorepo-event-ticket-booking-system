import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { api } from './api/client';
import { AuthProvider } from './context/AuthProvider';
import type { AuthResponse, BookingItem, EventItem } from './types/api';

import { render, screen, waitFor, within } from '@testing-library/react';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const USER_AUTH: AuthResponse = {
  token: 'user-jwt',
  user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
};

const ADMIN_AUTH: AuthResponse = {
  token: 'admin-jwt',
  user: { id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
};

function renderApp(route: string, auth?: AuthResponse) {
  if (auth) {
    localStorage.setItem('stagepass_auth', JSON.stringify(auth));
  }
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('StagePass Frontend SPA', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('logs in a user and displays upcoming events dashboard', async () => {
    vi.spyOn(api, 'login').mockResolvedValue(USER_AUTH);
    vi.spyOn(api, 'listUpcomingEvents').mockResolvedValue({
      events: [
        {
          id: 'e1',
          code: 'CON-1',
          name: 'Indie Rock Night',
          venue: 'Mumbai Dome',
          category: 'concert',
          startsAt: futureIso,
          ticketPricePaise: 150000,
          seatsAvailable: 20,
        },
      ],
    });

    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toBeInTheDocument();
  });

  it('disables Book button for sold out or already started events and allows booking available ones', async () => {
    const upcomingEvent: EventItem = {
      id: 'e1',
      code: 'OPEN-1',
      name: 'Open Concert',
      venue: 'Arena',
      category: 'concert',
      startsAt: futureIso,
      ticketPricePaise: 50000,
      seatsAvailable: 5,
    };
    const soldOutEvent: EventItem = {
      id: 'e2',
      code: 'FULL-1',
      name: 'Sold Out Show',
      venue: 'Hall',
      category: 'theatre',
      startsAt: futureIso,
      ticketPricePaise: 75000,
      seatsAvailable: 0,
    };
    const startedEvent: EventItem = {
      id: 'e3',
      code: 'PAST-1',
      name: 'Already Started Match',
      venue: 'Stadium',
      category: 'sports',
      startsAt: pastIso,
      ticketPricePaise: 90000,
      seatsAvailable: 12,
    };

    vi.spyOn(api, 'listUpcomingEvents').mockResolvedValue({
      events: [upcomingEvent, soldOutEvent, startedEvent],
    });
    const bookSpy = vi.spyOn(api, 'bookTickets').mockResolvedValue({
      booking: {
        id: 'b1',
        userId: 'u1',
        eventId: 'e1',
        tickets: 2,
        totalPricePaise: 100000,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
      },
    });

    const user = userEvent.setup();
    renderApp('/', USER_AUTH);

    expect(await screen.findByText('Open Concert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sold Out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Event Started' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Book Tickets' }));
    await user.click(screen.getByRole('button', { name: 'Increase tickets' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('user-jwt', 'e1', 2);
    });
    expect(await screen.findByText(/3 seats left/i)).toBeInTheDocument();
  });

  it('converts rupee price filters to paise when searching events', async () => {
    vi.spyOn(api, 'listUpcomingEvents').mockResolvedValue({ events: [] });
    const searchSpy = vi.spyOn(api, 'searchEvents').mockResolvedValue({ events: [] });

    const user = userEvent.setup();
    renderApp('/', USER_AUTH);

    await user.type(screen.getByLabelText('Event name'), 'Summit');
    await user.selectOptions(screen.getByLabelText('Category'), 'conference');
    await user.type(screen.getByLabelText('Min price in rupees'), '500');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith('user-jwt', {
        name: 'Summit',
        venue: '',
        category: 'conference',
        from: '',
        to: '',
        minPrice: '50000',
        maxPrice: undefined,
      });
    });
  });

  it('shows Cancel button only on cancellable bookings and updates status after cancelling', async () => {
    const bookings: BookingItem[] = [
      {
        id: 'b-active',
        userId: 'u1',
        eventId: 'e1',
        tickets: 2,
        totalPricePaise: 100000,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
        event: {
          id: 'e1',
          code: 'FUT-1',
          name: 'Upcoming Conf',
          venue: 'Tech Park',
          category: 'conference',
          startsAt: futureIso,
          ticketPricePaise: 50000,
          seatsAvailable: 10,
        },
      },
      {
        id: 'b-started',
        userId: 'u1',
        eventId: 'e2',
        tickets: 1,
        totalPricePaise: 50000,
        status: 'CONFIRMED',
        bookedAt: pastIso,
        cancelledAt: null,
        event: {
          id: 'e2',
          code: 'OLD-1',
          name: 'Started Concert',
          venue: 'Club',
          category: 'concert',
          startsAt: pastIso,
          ticketPricePaise: 50000,
          seatsAvailable: 5,
        },
      },
      {
        id: 'b-cancelled',
        userId: 'u1',
        eventId: 'e3',
        tickets: 1,
        totalPricePaise: 40000,
        status: 'CANCELLED',
        bookedAt: new Date().toISOString(),
        cancelledAt: new Date().toISOString(),
        event: {
          id: 'e3',
          code: 'CAN-1',
          name: 'Already Cancelled Show',
          venue: 'Theatre',
          category: 'theatre',
          startsAt: futureIso,
          ticketPricePaise: 40000,
          seatsAvailable: 20,
        },
      },
    ];

    vi.spyOn(api, 'getMyBookings').mockResolvedValue({ bookings });
    vi.spyOn(api, 'cancelBooking').mockResolvedValue({
      booking: {
        ...bookings[0],
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString(),
      },
    });

    const user = userEvent.setup();
    renderApp('/bookings', USER_AUTH);

    expect(await screen.findByText('Upcoming Conf')).toBeInTheDocument();
    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel Booking' });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    await user.click(screen.getByRole('button', { name: 'Confirm Cancel' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Cancel Booking' })).not.toBeInTheDocument();
    });
  });

  it('allows admin to add seats to an event', async () => {
    const evt: EventItem = {
      id: 'e1',
      code: 'EVT-1',
      name: 'Jazz Fest',
      venue: 'Pune',
      category: 'concert',
      startsAt: futureIso,
      ticketPricePaise: 100000,
      seatsAvailable: 10,
    };

    vi.spyOn(api, 'searchEvents').mockResolvedValue({ events: [evt] });
    const addSeatsSpy = vi.spyOn(api, 'addSeats').mockResolvedValue({
      event: { ...evt, seatsAvailable: 35 },
    });

    const user = userEvent.setup();
    renderApp('/admin', ADMIN_AUTH);

    expect(await screen.findByText('Jazz Fest')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats/i }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add Seats' }));

    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('admin-jwt', 'e1', 25);
    });
    expect(await screen.findByText('35')).toBeInTheDocument();
  });
});