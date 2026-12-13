import dotenv from 'dotenv';
import { hashPassword } from '../src/lib/password.js';
import { disconnectPrisma, getPrismaClient } from '../src/lib/prisma.js';

dotenv.config();

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main(): Promise<void> {
  const prisma = getPrismaClient();

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@eventbook.local').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@1234';
  const adminHash = await hashPassword(adminPassword);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'Event Admin',
      email: adminEmail,
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  const demoUserHash = await hashPassword('User@1234');
  await prisma.user.upsert({
    where: { email: 'user@eventbook.local' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'user@eventbook.local',
      passwordHash: demoUserHash,
      role: 'USER',
    },
  });

  const sampleEvents = [
    {
      code: 'CON-101',
      name: 'Indie Electric Night',
      venue: 'Mumbai Dome',
      category: 'concert' as const,
      startsAt: daysFromNow(7),
      ticketPricePaise: 149900,
      seatsAvailable: 120,
    },
    {
      code: 'TECH-202',
      name: 'TypeScript India Conf',
      venue: 'Bengaluru Convention Centre',
      category: 'conference' as const,
      startsAt: daysFromNow(14),
      ticketPricePaise: 299900,
      seatsAvailable: 80,
    },
    {
      code: 'SPRT-303',
      name: 'Pro Kabaddi Final',
      venue: 'Hyderabad Arena',
      category: 'sports' as const,
      startsAt: daysFromNow(21),
      ticketPricePaise: 99900,
      seatsAvailable: 0,
    },
    {
      code: 'THTR-404',
      name: 'Shakespeare Under Stars',
      venue: 'Prithvi Amphitheatre, Mumbai',
      category: 'theatre' as const,
      startsAt: daysFromNow(28),
      ticketPricePaise: 79900,
      seatsAvailable: 45,
    },
    {
      code: 'CON-505',
      name: 'Acoustic Sunset Sessions',
      venue: 'Pune Courtyard',
      category: 'concert' as const,
      startsAt: daysFromNow(35),
      ticketPricePaise: 59900,
      seatsAvailable: 60,
    },
    {
      code: 'PAST-001',
      name: 'Winter Jazz Archive',
      venue: 'Delhi Jazz Club',
      category: 'concert' as const,
      startsAt: daysFromNow(-5),
      ticketPricePaise: 89900,
      seatsAvailable: 25,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { code: event.code },
      update: {},
      create: event,
    });
  }

  console.log(
    'Seed completed: admin@eventbook.local / Admin@1234, user@eventbook.local / User@1234',
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectPrisma();
  });
