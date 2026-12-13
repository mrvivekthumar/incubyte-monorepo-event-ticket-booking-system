import { z } from 'zod';

const envSchema = z.object({
  PORT: z.preprocess(
    (value) => {
      if (value === undefined || (typeof value === 'string' && value.trim() === '')) {
        return undefined;
      }
      return Number(value);
    },
    z
      .number({ invalid_type_error: 'PORT must be a number between 1 and 65535' })
      .int('PORT must be an integer')
      .min(1, 'PORT must be at least 1')
      .max(65535, 'PORT must be at most 65535')
      .default(3000),
  ),
  DATABASE_URL: z
    .string({ required_error: 'DATABASE_URL is required' })
    .trim()
    .min(1, 'DATABASE_URL must not be empty'),
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required' })
    .trim()
    .min(16, 'JWT_SECRET must be at least 16 characters'),
  CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
});

export interface AppConfig {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  corsOrigin: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const parsed = envSchema.safeParse(env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return {
    port: parsed.data.PORT,
    databaseUrl: parsed.data.DATABASE_URL,
    jwtSecret: parsed.data.JWT_SECRET,
    corsOrigin: parsed.data.CORS_ORIGIN,
  };
}
