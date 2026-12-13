import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env.js';

const VALID_DATABASE_URL =
  'postgresql://postgres:postgres@localhost:5432/event_booking?schema=public';
const VALID_JWT_SECRET = 'test-secret-with-at-least-16-chars';

describe('loadConfig', () => {
  it('defaults port to 3000 when PORT is absent', () => {
    const config = loadConfig({
      DATABASE_URL: VALID_DATABASE_URL,
      JWT_SECRET: VALID_JWT_SECRET,
    });

    expect(config.port).toBe(3000);
  });

  it('converts PORT string to a number', () => {
    const config = loadConfig({
      PORT: '4000',
      DATABASE_URL: VALID_DATABASE_URL,
      JWT_SECRET: VALID_JWT_SECRET,
    });

    expect(config.port).toBe(4000);
  });

  it('rejects non-numeric PORT with a clear message', () => {
    expect(() =>
      loadConfig({
        PORT: 'not-a-number',
        DATABASE_URL: VALID_DATABASE_URL,
        JWT_SECRET: VALID_JWT_SECRET,
      }),
    ).toThrow(/PORT/i);
  });

  it('rejects out-of-range PORT values with a clear message', () => {
    expect(() =>
      loadConfig({
        PORT: '0',
        DATABASE_URL: VALID_DATABASE_URL,
        JWT_SECRET: VALID_JWT_SECRET,
      }),
    ).toThrow(/PORT/i);

    expect(() =>
      loadConfig({
        PORT: '65536',
        DATABASE_URL: VALID_DATABASE_URL,
        JWT_SECRET: VALID_JWT_SECRET,
      }),
    ).toThrow(/PORT/i);
  });

  it('rejects missing or empty DATABASE_URL with a clear message', () => {
    expect(() => loadConfig({ JWT_SECRET: VALID_JWT_SECRET })).toThrow(/DATABASE_URL/i);
    expect(() => loadConfig({ DATABASE_URL: '   ', JWT_SECRET: VALID_JWT_SECRET })).toThrow(
      /DATABASE_URL/i,
    );
  });

  it('rejects missing or too-short JWT_SECRET with a clear message', () => {
    expect(() => loadConfig({ DATABASE_URL: VALID_DATABASE_URL })).toThrow(/JWT_SECRET/i);
    expect(() => loadConfig({ DATABASE_URL: VALID_DATABASE_URL, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/i,
    );
  });

  it('returns the validated config object for a valid environment', () => {
    const config = loadConfig({
      PORT: '8080',
      DATABASE_URL: VALID_DATABASE_URL,
      JWT_SECRET: VALID_JWT_SECRET,
    });

    expect(config).toEqual({
      port: 8080,
      databaseUrl: VALID_DATABASE_URL,
      jwtSecret: VALID_JWT_SECRET,
      corsOrigin: 'http://localhost:5173',
    });
  });
});
