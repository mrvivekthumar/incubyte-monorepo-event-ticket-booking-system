import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { eventBodySchema } from './events.schemas.js';
import type { EventService } from './events.service.js';

export function createEventsRouter(eventService: EventService, jwtSecret: string): Router {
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

  return router;
}
