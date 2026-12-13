import { execFileSync } from 'node:child_process';
import dotenv from 'dotenv';

export default function globalSetup(): void {
  const loaded = dotenv.config({ path: '.env.test', override: true });
  const databaseUrl = loaded.parsed?.DATABASE_URL ?? process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing in .env.test for test globalSetup');
  }

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
    },
  });
}
