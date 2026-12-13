import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'tickets is required',
      invalid_type_error: 'tickets must be a whole number of at least 1',
    })
    .int('tickets must be a whole number of at least 1')
    .min(1, 'tickets must be a whole number of at least 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
