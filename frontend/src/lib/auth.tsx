import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, api } from './api';
import { queryClient } from './queryClient';
import { getToken, onSessionEnd, setToken } from './session';
import type { User } from '../types';

type Status = 'loading' | 'anonymous' | 'authenticated';

interface AuthContextValue {
  user: User | null;
  status: Status;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => void;
  /** Replaces the cached account after it has been edited. */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** The browser's zone, sent when an account is created so "today" is the right day. */
export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>('loading');

  // Restore the session from the stored token on startup.
  useEffect(() => {
    let active = true;
    const unsubscribe = onSessionEnd(() => {
      if (!active) return;
      setUser(null);
      setStatus('anonymous');
    });

    if (!getToken()) {
      setStatus('anonymous');
    } else {
      api.auth
        .me()
        .then((me) => {
          if (!active) return;
          setUser(me);
          setStatus('authenticated');
        })
        .catch((error: unknown) => {
          if (!active) return;
          // Keep the token if the server simply could not be reached.
          if (!(error instanceof ApiError && error.status === 0)) setToken(null);
          setStatus('anonymous');
        });
    }
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await api.auth.login({ email: email.trim(), password });
    queryClient.clear();
    setToken(session.token);
    setUser(session.user);
    setStatus('authenticated');
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const session = await api.auth.register({
      name: name.trim(),
      email: email.trim(),
      password,
      timezone: deviceTimeZone(),
    });
    queryClient.clear();
    setToken(session.token);
    setUser(session.user);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(() => {
    queryClient.clear();
    setToken(null);
    setUser(null);
    setStatus('anonymous');
  }, []);

  const updateUser = useCallback((next: User) => setUser(next), []);

  const value = useMemo(
    () => ({ user, status, signIn, signUp, signOut, updateUser }),
    [user, status, signIn, signUp, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
