import type { Booking, Event, PrismaClient } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import { assertEventBookable, calculateTotalPricePaise } from './bookings.domain.js';

export type BookingWithEvent = Booking & { event: Event };

export interface CreateBookingWithDecrementParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface BookingRepository {
  createBookingWithSeatDecrement(params: CreateBookingWithDecrementParams): Promise<Booking>;
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
}

export function createPrismaBookingRepository(prisma: PrismaClient): BookingRepository {
  return {
    async createBookingWithSeatDecrement(
      params: CreateBookingWithDecrementParams,
    ): Promise<Booking> {
      return prisma.$transaction(async (tx) => {
        const event = await tx.event.findUnique({ where: { id: params.eventId } });
        if (!event) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }

        assertEventBookable(event, params.tickets, params.now);

        const updated = await tx.event.updateMany({
          where: {
            id: params.eventId,
            seatsAvailable: { gte: params.tickets },
          },
          data: {
            seatsAvailable: { decrement: params.tickets },
          },
        });

        if (updated.count === 0) {
          throw new AppError(409, 'NOT_ENOUGH_SEATS', 'Not enough seats available');
        }

        const totalPricePaise = calculateTotalPricePaise(event.ticketPricePaise, params.tickets);

        return tx.booking.create({
          data: {
            userId: params.userId,
            eventId: params.eventId,
            tickets: params.tickets,
            totalPricePaise,
            status: 'CONFIRMED',
            bookedAt: params.now,
          },
        });
      });
    },

    async findByUserId(userId: string): Promise<BookingWithEvent[]> {
      return prisma.booking.findMany({
        where: { userId },
        include: { event: true },
        orderBy: { bookedAt: 'desc' },
      });
    },
  };
}
