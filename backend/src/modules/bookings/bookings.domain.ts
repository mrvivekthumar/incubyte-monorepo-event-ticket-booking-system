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
