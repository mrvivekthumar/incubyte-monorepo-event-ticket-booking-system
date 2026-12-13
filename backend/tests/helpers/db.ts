import type { PrismaClient } from '@prisma/client';

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE`;
}
