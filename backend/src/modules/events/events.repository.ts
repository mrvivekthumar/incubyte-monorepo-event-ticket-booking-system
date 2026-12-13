import { Prisma } from '@prisma/client';
import type { Event, PrismaClient } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import type { CreateEventInput } from './events.schemas.js';

export interface EventRepository {
  findByCode(code: string): Promise<Event | null>;
  findUpcoming(now: Date): Promise<Event[]>;
  create(data: CreateEventInput): Promise<Event>;
}

export function createPrismaEventRepository(prisma: PrismaClient): EventRepository {
  return {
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
  };
}
