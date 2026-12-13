import { Prisma } from '@prisma/client';
import type { PrismaClient, Role, User } from '@prisma/client';
import { AppError } from '../../errors/AppError.js';

export interface CreateUserParams {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  create(params: CreateUserParams): Promise<User>;
}

export function createPrismaUserRepository(prisma: PrismaClient): UserRepository {
  return {
    async findByEmail(email: string): Promise<User | null> {
      return prisma.user.findUnique({ where: { email } });
    },

    async create(params: CreateUserParams): Promise<User> {
      try {
        return await prisma.user.create({ data: params });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered');
        }
        throw error;
      }
    },
  };
}
