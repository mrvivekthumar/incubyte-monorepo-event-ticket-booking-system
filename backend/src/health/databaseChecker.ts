import type { PrismaClient } from '@prisma/client';

export interface DatabaseChecker {
  check(): Promise<boolean>;
}

export function createPrismaDatabaseChecker(prisma: PrismaClient): DatabaseChecker {
  return {
    async check(): Promise<boolean> {
      try {
        await prisma.$queryRaw`SELECT 1`;
        return true;
      } catch {
        return false;
      }
    },
  };
}
