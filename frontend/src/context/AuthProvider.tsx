import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import type { AuthResponse, PublicUser } from '../types/api';
import { AuthContext } from './authContext';

const STORAGE_KEY = 'stagepass_auth';

interface StoredAuth {
  token: string | null;
  user: PublicUser | null;
}

function readStoredAuth(): StoredAuth {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { token: null, user: null };
    }
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (typeof parsed.token === 'string' && parsed.user) {
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    // Ignore corrupted storage
  }
  return { token: null, user: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth>(() => readStoredAuth());

  const loginWithAuthResponse = useCallback((data: AuthResponse) => {
    const next = { token: data.token, user: data.user };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setAuth(next);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth({ token: null, user: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token: auth.token,
        user: auth.user,
        loginWithAuthResponse,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}