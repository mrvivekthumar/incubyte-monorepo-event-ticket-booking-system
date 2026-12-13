import type {
  Booking,
  BookingStatus,
  Event,
  EventCategory,
  PrismaClient,
  Role,
  User,
} from '@prisma/client';

let seq = 0;
function nextId(): number {
  seq += 1;
  return seq;
}

export interface CreateUserInput {
  name?: string;
  email?: string;
  passwordHash?: string;
  role?: Role;
}

export async function createUser(
  prisma: PrismaClient,
  overrides: CreateUserInput = {},
): Promise<User> {
  const n = nextId();
  return prisma.user.create({
    data: {
      name: overrides.name ?? `User ${n}`,
      email: (overrides.email ?? `user-${n}@example.com`).trim().toLowerCase(),
      passwordHash: overrides.passwordHash ?? 'factory-password-hash',
      role: overrides.role ?? 'USER',
    },
  });
}

export interface CreateEventInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: Date;
  ticketPricePaise?: number;
  seatsAvailable?: number;
}

export async function createEvent(
  prisma: PrismaClient,
  overrides: CreateEventInput = {},
): Promise<Event> {
  const n = nextId();
  return prisma.event.create({
    data: {
      code: (overrides.code ?? `EVT-${n}`).trim().toUpperCase(),
      name: overrides.name ?? `Event ${n}`,
      venue: overrides.venue ?? `Venue ${n}`,
      category: overrides.category ?? 'concert',
      startsAt: overrides.startsAt ?? new Date('2026-12-25T18:00:00.000Z'),
      ticketPricePaise: overrides.ticketPricePaise ?? 50000,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    },
  });
}

export interface CreateBookingInput {
  userId?: string;
  eventId?: string;
  tickets?: number;
  totalPricePaise?: number;
  status?: BookingStatus;
  bookedAt?: Date;
  cancelledAt?: Date | null;
}

export async function createBooking(
  prisma: PrismaClient,
  overrides: CreateBookingInput = {},
): Promise<Booking> {
  const userId = overrides.userId ?? (await createUser(prisma)).id;
  const tickets = overrides.tickets ?? 1;

  let eventId = overrides.eventId;
  let unitPricePaise = 50000;

  if (!eventId) {
    const event = await createEvent(prisma);
    eventId = event.id;
    unitPricePaise = event.ticketPricePaise;
  } else if (overrides.totalPricePaise === undefined) {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    unitPricePaise = event.ticketPricePaise;
  }

  return prisma.booking.create({
    data: {
      userId,
      eventId,
      tickets,
      totalPricePaise: overrides.totalPricePaise ?? unitPricePaise * tickets,
      status: overrides.status ?? 'CONFIRMED',
      bookedAt: overrides.bookedAt ?? new Date('2026-12-20T10:00:00.000Z'),
      cancelledAt: overrides.cancelledAt ?? null,
    },
  });
}
