import { Router } from 'express';
import { uuidParamSchema } from '../../lib/schemas.js';
import { authenticate, requireAuthUser } from '../../middleware/auth.js';
import type { BookingService } from './bookings.service.js';

export function createBookingsRouter(bookingService: BookingService, jwtSecret: string): Router {
  const router = Router();

  router.use(authenticate(jwtSecret));

  router.get('/me', async (req, res) => {
    const { userId } = requireAuthUser(req);
    const bookings = await bookingService.getMyBookings(userId);
    res.status(200).json({ bookings });
  });

  router.post('/:id/cancel', async (req, res) => {
    const { id } = uuidParamSchema.parse(req.params);
    const { userId } = requireAuthUser(req);
    const booking = await bookingService.cancelBooking(userId, id);
    res.status(200).json({ booking });
  });

  return router;
}
