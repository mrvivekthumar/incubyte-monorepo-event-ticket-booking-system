import type { AuthTokenPayload } from '../lib/token.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthTokenPayload;
  }
}

export {};
