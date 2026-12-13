import type { Role, User } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { signAuthToken } from '../../lib/token.js';
import type { UserRepository } from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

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
  login(input: LoginInput): Promise<AuthResult>;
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

    async login(input: LoginInput): Promise<AuthResult> {
      const user = await userRepo.findByEmail(input.email);
      if (!user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const valid = await verifyPassword(input.password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      return buildAuthResult(user, jwtSecret);
    },
  };
}
