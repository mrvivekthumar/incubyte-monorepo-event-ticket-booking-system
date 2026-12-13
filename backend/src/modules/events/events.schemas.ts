import { z } from 'zod';
import { normalizeEventCode } from './events.domain.js';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export const eventBodySchema = z.object({
  code: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(1, 'Event code is required')
    .transform(normalizeEventCode),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(1, 'Event name is required'),
  venue: z.string({ required_error: 'Venue is required' }).trim().min(1, 'Venue is required'),
  category: z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({ message: 'Category must be concert, conference, sports, or theatre' }),
  }),
  startsAt: z
    .string({ required_error: 'startsAt is required' })
    .datetime({ offset: true, message: 'startsAt must be a valid ISO datetime string' })
    .transform((value) => new Date(value)),
  ticketPricePaise: z
    .number({ required_error: 'ticketPricePaise is required' })
    .int('ticketPricePaise must be a whole integer')
    .positive('ticketPricePaise must be greater than 0'),
  seatsAvailable: z
    .number({ required_error: 'seatsAvailable is required' })
    .int('seatsAvailable must be a whole integer')
    .min(0, 'seatsAvailable must be at least 0'),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'seats is required',
      invalid_type_error: 'seats must be a whole number of at least 1',
    })
    .int('seats must be a whole number of at least 1')
    .min(1, 'seats must be a whole number of at least 1'),
});

export type CreateEventInput = z.infer<typeof eventBodySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
