import type { Role, User } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import { hashPassword } from '../../lib/password.js';
import { signAuthToken } from '../../lib/token.js';
import type { UserRepository } from './auth.repository.js';
import type { RegisterInput } from './auth.schemas.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface AuthService {
  register(input: RegisterInput): Promise<AuthResult>;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function buildAuthResult(user: User, jwtSecret: string): AuthResult {
  const token = signAuthToken({ userId: user.id, email: user.email, role: user.role }, jwtSecret);
  return { token, user: toPublicUser(user) };
}

export function createAuthService(userRepo: UserRepository, jwtSecret: string): AuthService {
  return {
    async register(input: RegisterInput): Promise<AuthResult> {
      const existing = await userRepo.findByEmail(input.email);
      if (existing) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered');
      }

      const passwordHash = await hashPassword(input.password);
      const user = await userRepo.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'USER',
      });

      return buildAuthResult(user, jwtSecret);
    },
  };
}
