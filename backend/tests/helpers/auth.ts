import type { User } from '@prisma/client';
import { signAuthToken } from '../../src/lib/token.js';

export function authHeaderFor(
  user: Pick<User, 'id' | 'email' | 'role'>,
  jwtSecret: string,
): string {
  const token = signAuthToken(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    jwtSecret,
  );
  return `Bearer ${token}`;
}
