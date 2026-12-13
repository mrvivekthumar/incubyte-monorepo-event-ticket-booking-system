import { Router } from 'express';
import { uuidParamSchema } from '../../lib/schemas.js';
import { authenticate, requireAuthUser, requireRole } from '../../middleware/auth.js';
import { bookTicketsSchema } from '../bookings/bookings.schemas.js';
import type { BookingService } from '../bookings/bookings.service.js';
import { addSeatsSchema, eventBodySchema, searchEventsQuerySchema } from './events.schemas.js';
import type { EventService } from './events.service.js';

export function createEventsRouter(
  eventService: EventService,
  bookingService: BookingService,
  jwtSecret: string,
): Router {
  const router = Router();

  router.use(authenticate(jwtSecret));

  router.post('/', requireRole('ADMIN'), async (req, res) => {
    const input = eventBodySchema.parse(req.body);
    const event = await eventService.createEvent(input);
    res.status(201).json({ event });
  });

  router.get('/', async (_req, res) => {
    const events = await eventService.listUpcomingEvents();
    res.status(200).json({ events });
  });

  router.get('/search', async (req, res) => {
    const filters = searchEventsQuerySchema.parse(req.query);
    const events = await eventService.searchEvents(filters);
    res.status(200).json({ events });
  });

  router.put('/:id', requireRole('ADMIN'), async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const input = eventBodySchema.parse(req.body);
    const event = await eventService.updateEvent(id, input);
    res.status(200).json({ event });
  });

  router.delete('/:id', requireRole('ADMIN'), async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    await eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted' });
  });

  router.post('/:id/add-seats', requireRole('ADMIN'), async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const { seats } = addSeatsSchema.parse(req.body);
    const event = await eventService.addSeats(id, seats);
    res.status(200).json({ event });
  });

  router.post('/:id/book', requireRole('USER'), async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const { tickets } = bookTicketsSchema.parse(req.body);
    const { userId } = requireAuthUser(req);
    const booking = await bookingService.bookTickets(userId, id, tickets);
    res.status(201).json({ booking });
  });

  return router;
}
