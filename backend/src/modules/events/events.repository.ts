import { Prisma } from '@prisma/client';
import type { Event, PrismaClient } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import type { CreateEventInput, SearchEventsInput } from './events.schemas.js';

export type DeleteEventOutcome = 'DELETED' | 'NOT_FOUND' | 'HAS_CONFIRMED_BOOKINGS';

export interface EventRepository {
  findById(id: string): Promise<Event | null>;
  findByCode(code: string): Promise<Event | null>;
  findUpcoming(now: Date): Promise<Event[]>;
  create(data: CreateEventInput): Promise<Event>;
  update(id: string, data: CreateEventInput): Promise<Event>;
  deleteIfNoConfirmedBookings(id: string): Promise<DeleteEventOutcome>;
  incrementSeats(id: string, seats: number): Promise<Event>;
  search(filters: SearchEventsInput): Promise<Event[]>;
}

export function createPrismaEventRepository(prisma: PrismaClient): EventRepository {
  return {
    async findById(id: string): Promise<Event | null> {
      return prisma.event.findUnique({ where: { id } });
    },

    async findByCode(code: string): Promise<Event | null> {
      return prisma.event.findUnique({ where: { code } });
    },

    async findUpcoming(now: Date): Promise<Event[]> {
      return prisma.event.findMany({
        where: { startsAt: { gte: now } },
        orderBy: { startsAt: 'asc' },
      });
    },

    async create(data: CreateEventInput): Promise<Event> {
      try {
        return await prisma.event.create({ data });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
        }
        throw error;
      }
    },

    async update(id: string, data: CreateEventInput): Promise<Event> {
      try {
        return await prisma.event.update({ where: { id }, data });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
          }
          if (error.code === 'P2025') {
            throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
          }
        }
        throw error;
      }
    },

    async deleteIfNoConfirmedBookings(id: string): Promise<DeleteEventOutcome> {
      try {
        return await prisma.$transaction(async (tx) => {
          const existing = await tx.event.findUnique({ where: { id } });
          if (!existing) {
            return 'NOT_FOUND';
          }

          const confirmedCount = await tx.booking.count({
            where: { eventId: id, status: 'CONFIRMED' },
          });
          if (confirmedCount > 0) {
            return 'HAS_CONFIRMED_BOOKINGS';
          }

          await tx.booking.deleteMany({
            where: { eventId: id, status: 'CANCELLED' },
          });
          await tx.event.delete({ where: { id } });

          return 'DELETED';
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
          return 'HAS_CONFIRMED_BOOKINGS';
        }
        throw error;
      }
    },

    async incrementSeats(id: string, seats: number): Promise<Event> {
      try {
        return await prisma.event.update({
          where: { id },
          data: {
            seatsAvailable: {
              increment: seats,
            },
          },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }
        throw error;
      }
    },

    async search(filters: SearchEventsInput): Promise<Event[]> {
      const where: Prisma.EventWhereInput = {};

      if (filters.name !== undefined) {
        where.name = { contains: filters.name, mode: 'insensitive' };
      }
      if (filters.venue !== undefined) {
        where.venue = { contains: filters.venue, mode: 'insensitive' };
      }
      if (filters.category !== undefined) {
        where.category = filters.category;
      }
      if (filters.from !== undefined || filters.to !== undefined) {
        where.startsAt = {
          ...(filters.from !== undefined ? { gte: filters.from } : {}),
          ...(filters.to !== undefined ? { lte: filters.to } : {}),
        };
      }
      if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        where.ticketPricePaise = {
          ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
          ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
        };
      }

      return prisma.event.findMany({
        where,
        orderBy: { startsAt: 'asc' },
      });
    },
  };
}
