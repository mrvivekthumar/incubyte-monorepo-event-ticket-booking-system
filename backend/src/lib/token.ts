import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError.js';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: Role;
}

export function signAuthToken(payload: AuthTokenPayload, secret: string): string {
  return jwt.sign(payload, secret, { expiresIn: '24h' });
}

export function verifyAuthToken(token: string, secret: string): AuthTokenPayload {
  try {
    const decoded = jwt.verify(token, secret);
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.userId !== 'string' ||
      typeof decoded.email !== 'string' ||
      (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
    ) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token');
    }

    return {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token');
  }
}
