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

const optionalTrimmedString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

function optionalQueryDate(bound: 'start' | 'end') {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z
      .union([z.string().datetime({ offset: true }), z.string().date()])
      .transform((value) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return new Date(bound === 'start' ? `${value}T00:00:00.000Z` : `${value}T23:59:59.999Z`);
        }
        return new Date(value);
      })
      .optional(),
  );
}

const optionalNonNegativeIntQuery = z.preprocess(
  (value) => {
    if (value === undefined || (typeof value === 'string' && value.trim() === '')) {
      return undefined;
    }
    return typeof value === 'string' ? Number(value) : value;
  },
  z
    .number({ invalid_type_error: 'Price filter must be a non-negative integer' })
    .int('Price filter must be a whole integer')
    .min(0, 'Price filter must be at least 0')
    .optional(),
);

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z
        .enum(EVENT_CATEGORIES, {
          errorMap: () => ({ message: 'Category must be concert, conference, sports, or theatre' }),
        })
        .optional(),
    ),
    from: optionalQueryDate('start'),
    to: optionalQueryDate('end'),
    minPrice: optionalNonNegativeIntQuery,
    maxPrice: optionalNonNegativeIntQuery,
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && data.from > data.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['from'],
        message: 'from date must not be after to date',
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice must not exceed maxPrice',
      });
    }
  });

export type SearchEventsInput = z.infer<typeof searchEventsQuerySchema>;

export type CreateEventInput = z.infer<typeof eventBodySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
