export type Role = 'USER' | 'ADMIN';
export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface EventItem {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: EventItem;
}

export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
}

export interface SearchEventParams {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
}