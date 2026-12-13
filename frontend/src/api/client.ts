import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventPayload,
  SearchEventParams,
} from '../types/api';

const API_BASE_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000/api'
).replace(/\/$/, '');

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string; details?: Array<{ path: string; message: string }> };
  } | null;

  if (!response.ok) {
    const code = data?.error?.code ?? 'REQUEST_FAILED';
    const message = data?.error?.message ?? `Request failed with status ${response.status}`;
    const details = data?.error?.details;
    const firstDetail = details?.[0]?.message;
    throw new ApiError(
      response.status,
      code,
      firstDetail ? `${message}: ${firstDetail}` : message,
      details,
    );
  }

  return data as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string }) {
    return requestJson<AuthResponse>('/auth/register', { method: 'POST', body: payload });
  },

  login(payload: { email: string; password: string }) {
    return requestJson<AuthResponse>('/auth/login', { method: 'POST', body: payload });
  },

  listUpcomingEvents(token: string) {
    return requestJson<{ events: EventItem[] }>('/events', { token });
  },

  searchEvents(token: string, params: SearchEventParams) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value.trim() !== '') {
        query.set(key, value.trim());
      }
    }
    const qs = query.toString();
    return requestJson<{ events: EventItem[] }>(`/events/search${qs ? `?${qs}` : ''}`, {
      token,
    });
  },

  createEvent(token: string, payload: EventPayload) {
    return requestJson<{ event: EventItem }>('/events', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  updateEvent(token: string, id: string, payload: EventPayload) {
    return requestJson<{ event: EventItem }>(`/events/${id}`, {
      method: 'PUT',
      token,
      body: payload,
    });
  },

  deleteEvent(token: string, id: string) {
    return requestJson<{ message: string }>(`/events/${id}`, {
      method: 'DELETE',
      token,
    });
  },

  addSeats(token: string, id: string, seats: number) {
    return requestJson<{ event: EventItem }>(`/events/${id}/add-seats`, {
      method: 'POST',
      token,
      body: { seats },
    });
  },

  bookTickets(token: string, eventId: string, tickets: number) {
    return requestJson<{ booking: Omit<BookingItem, 'event'> }>(`/events/${eventId}/book`, {
      method: 'POST',
      token,
      body: { tickets },
    });
  },

  getMyBookings(token: string) {
    return requestJson<{ bookings: BookingItem[] }>('/bookings/me', { token });
  },

  cancelBooking(token: string, bookingId: string) {
    return requestJson<{ booking: Omit<BookingItem, 'event'> }>(
      `/bookings/${bookingId}/cancel`,
      { method: 'POST', token },
    );
  },
};