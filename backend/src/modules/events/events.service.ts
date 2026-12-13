import type { Event } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import type { Clock } from '../../lib/clock.js';
import type { EventRepository } from './events.repository.js';
import type { CreateEventInput } from './events.schemas.js';

export interface EventService {
  createEvent(input: CreateEventInput): Promise<Event>;
  listUpcomingEvents(): Promise<Event[]>;
}

export function createEventService(eventRepo: EventRepository, clock: Clock): EventService {
  return {
    async createEvent(input: CreateEventInput): Promise<Event> {
      const existing = await eventRepo.findByCode(input.code);
      if (existing) {
        throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
      }

      return eventRepo.create(input);
    },

    async listUpcomingEvents(): Promise<Event[]> {
      return eventRepo.findUpcoming(clock.now());
    },
  };
}
