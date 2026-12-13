import { Router } from 'express';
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

  return router;
}
