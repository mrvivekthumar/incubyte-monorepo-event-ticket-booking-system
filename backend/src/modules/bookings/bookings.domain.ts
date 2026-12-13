import type { BookingStatus } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';

export function assertEventBookable(
  event: { startsAt: Date; seatsAvailable: number },
  tickets: number,
  now: Date,
): void {
  if (event.startsAt <= now) {
    throw new AppError(
      409,
      'EVENT_ALREADY_STARTED',
      'Cannot book tickets for an event that has already started',
    );
  }

  if (tickets > event.seatsAvailable) {
    throw new AppError(409, 'NOT_ENOUGH_SEATS', 'Not enough seats available');
  }
}

export function calculateTotalPricePaise(ticketPricePaise: number, tickets: number): number {
  return ticketPricePaise * tickets;
}

export function assertBookingCancellable(
  booking: { userId: string; status: BookingStatus },
  event: { startsAt: Date },
  callerUserId: string,
  now: Date,
): void {
  if (booking.userId !== callerUserId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings');
  }

  if (booking.status === 'CANCELLED') {
    throw new AppError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled');
  }

  if (event.startsAt <= now) {
    throw new AppError(
      409,
      'EVENT_ALREADY_STARTED',
      'Cannot cancel a booking after the event has started',
    );
  }
}
