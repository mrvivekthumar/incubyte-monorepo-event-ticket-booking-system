import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors/AppError.js';
import {
  assertBookingCancellable,
  assertEventBookable,
  calculateTotalPricePaise,
} from '../src/modules/bookings/bookings.domain.js';
import { normalizeEventCode } from '../src/modules/events/events.domain.js';

describe('pure domain rules (no database)', () => {
  const now = new Date('2026-12-20T10:00:00.000Z');
  const futureStart = new Date('2026-12-25T18:00:00.000Z');

  it('normalizes event codes by trimming and uppercasing', () => {
    expect(normalizeEventCode('  conf-2026 ')).toBe('CONF-2026');
  });

  it('calculates total price in integer paise', () => {
    expect(calculateTotalPricePaise(49900, 3)).toBe(149700);
  });

  it('allows booking when event is in the future and seats are sufficient', () => {
    expect(() =>
      assertEventBookable({ startsAt: futureStart, seatsAvailable: 5 }, 5, now),
    ).not.toThrow();
  });

  it('rejects booking at or after event start time and when seats are insufficient', () => {
    expect(() => assertEventBookable({ startsAt: now, seatsAvailable: 5 }, 1, now)).toThrowError(
      AppError,
    );

    expect(() =>
      assertEventBookable({ startsAt: futureStart, seatsAvailable: 2 }, 3, now),
    ).toThrowError(AppError);
  });

  it('allows cancelling own confirmed booking before event start', () => {
    expect(() =>
      assertBookingCancellable(
        { userId: 'user-1', status: 'CONFIRMED' },
        { startsAt: futureStart },
        'user-1',
        now,
      ),
    ).not.toThrow();
  });

  it('rejects cancelling by non-owner, already cancelled booking, or started event', () => {
    expect(() =>
      assertBookingCancellable(
        { userId: 'user-1', status: 'CONFIRMED' },
        { startsAt: futureStart },
        'user-2',
        now,
      ),
    ).toThrowError(AppError);

    expect(() =>
      assertBookingCancellable(
        { userId: 'user-1', status: 'CANCELLED' },
        { startsAt: futureStart },
        'user-1',
        now,
      ),
    ).toThrowError(AppError);

    expect(() =>
      assertBookingCancellable(
        { userId: 'user-1', status: 'CONFIRMED' },
        { startsAt: now },
        'user-1',
        now,
      ),
    ).toThrowError(AppError);
  });
});
