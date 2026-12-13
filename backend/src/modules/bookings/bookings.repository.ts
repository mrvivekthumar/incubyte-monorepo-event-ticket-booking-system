import type { Booking, Event, PrismaClient } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import {
  assertBookingCancellable,
  assertEventBookable,
  calculateTotalPricePaise,
} from './bookings.domain.js';

export type BookingWithEvent = Booking & { event: Event };

export interface CreateBookingWithDecrementParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingParams {
  bookingId: string;
  userId: string;
  now: Date;
}

export interface BookingRepository {
  createBookingWithSeatDecrement(params: CreateBookingWithDecrementParams): Promise<Booking>;
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  cancelBookingWithSeatReturn(params: CancelBookingParams): Promise<Booking>;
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

    async cancelBookingWithSeatReturn(params: CancelBookingParams): Promise<Booking> {
      return prisma.$transaction(async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { id: params.bookingId },
          include: { event: true },
        });

        if (!booking) {
          throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
        }

        assertBookingCancellable(booking, booking.event, params.userId, params.now);

        const updated = await tx.booking.updateMany({
          where: {
            id: params.bookingId,
            status: 'CONFIRMED',
          },
          data: {
            status: 'CANCELLED',
            cancelledAt: params.now,
          },
        });

        if (updated.count === 0) {
          throw new AppError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled');
        }

        await tx.event.update({
          where: { id: booking.eventId },
          data: {
            seatsAvailable: { increment: booking.tickets },
          },
        });

        return tx.booking.findUniqueOrThrow({ where: { id: params.bookingId } });
      });
    },
  };
}
