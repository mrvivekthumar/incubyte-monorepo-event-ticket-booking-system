import type { Booking } from '@prisma/client';
import type { Clock } from '../../lib/clock.js';
import type { BookingRepository, BookingWithEvent } from './bookings.repository.js';

export interface BookingService {
  bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking>;
  getMyBookings(userId: string): Promise<BookingWithEvent[]>;
  cancelBooking(userId: string, bookingId: string): Promise<Booking>;
}

export function createBookingService(bookingRepo: BookingRepository, clock: Clock): BookingService {
  return {
    async bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking> {
      return bookingRepo.createBookingWithSeatDecrement({
        userId,
        eventId,
        tickets,
        now: clock.now(),
      });
    },

    async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
      return bookingRepo.findByUserId(userId);
    },

    async cancelBooking(userId: string, bookingId: string): Promise<Booking> {
      return bookingRepo.cancelBookingWithSeatReturn({
        bookingId,
        userId,
        now: clock.now(),
      });
    },
  };
}
