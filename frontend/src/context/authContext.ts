import { createContext, useContext } from 'react';
import type { AuthResponse, PublicUser } from '../types/api';

export interface AuthContextValue {
  token: string | null;
  user: PublicUser | null;
  loginWithAuthResponse: (auth: AuthResponse) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}