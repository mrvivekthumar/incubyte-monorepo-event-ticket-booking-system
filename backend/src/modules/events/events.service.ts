import type { Event } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import type { Clock } from '../../lib/clock.js';
import type { EventRepository } from './events.repository.js';
import type { CreateEventInput, SearchEventsInput } from './events.schemas.js';

export interface EventService {
  createEvent(input: CreateEventInput): Promise<Event>;
  listUpcomingEvents(): Promise<Event[]>;
  updateEvent(id: string, input: CreateEventInput): Promise<Event>;
  deleteEvent(id: string): Promise<void>;
  addSeats(id: string, seats: number): Promise<Event>;
  searchEvents(filters: SearchEventsInput): Promise<Event[]>;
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

    async updateEvent(id: string, input: CreateEventInput): Promise<Event> {
      const existing = await eventRepo.findById(id);
      if (!existing) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const byCode = await eventRepo.findByCode(input.code);
      if (byCode && byCode.id !== id) {
        throw new AppError(409, 'EVENT_CODE_TAKEN', 'Event code already exists');
      }

      return eventRepo.update(id, input);
    },

    async deleteEvent(id: string): Promise<void> {
      const outcome = await eventRepo.deleteIfNoConfirmedBookings(id);
      if (outcome === 'NOT_FOUND') {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      if (outcome === 'HAS_CONFIRMED_BOOKINGS') {
        throw new AppError(
          409,
          'EVENT_HAS_BOOKINGS',
          'Cannot delete event with confirmed bookings',
        );
      }
    },

    async addSeats(id: string, seats: number): Promise<Event> {
      return eventRepo.incrementSeats(id, seats);
    },

    async searchEvents(filters: SearchEventsInput): Promise<Event[]> {
      return eventRepo.search(filters);
    },
  };
}
