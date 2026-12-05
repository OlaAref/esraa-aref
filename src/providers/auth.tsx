import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { User as AuthUser } from '@supabase/supabase-js';
import { bilingual, initialsOf } from '@/lib/people';
import { session } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { authService } from '@/services/auth';
import { peopleService, toUser } from '@/services/people';
import type { Role, User } from '@/types';

/**
 * Supabase Auth session + the user's row in `profiles` (name and role).
 * `ready` is false until the stored session has been checked, so guards
 * don't bounce a signed-in user to /login on refresh.
 */
interface AuthValue {
  user: User | null;
  role: Role;
  ready: boolean;
  /** True after arriving from a password-reset email link. */
  recovery: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  endRecovery: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function fallbackUser(u: AuthUser): User {
  const name = (u.user_metadata?.full_name as string) || u.email?.split('@')[0] || '';
  return { id: u.id, email: u.email ?? '', role: 'student', name: bilingual(name), initials: initialsOf(name) };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(() => /type=recovery/.test(window.location.hash));
  const loading = useRef<string | null>(null);

  const load = useCallback(
    async (authUser: AuthUser | null): Promise<User | null> => {
      if (!authUser) {
        // Unsent assessment answers are kept locally; don't leave them for the next person on this device.
        try {
          Object.keys(localStorage).filter((k) => k.startsWith('folio.answers.')).forEach((k) => localStorage.removeItem(k));
        } catch {
          /* ignore */
        }
        session.userId = null;
        session.role = 'student';
        setUser(null);
        qc.clear();
        return null;
      }
      loading.current = authUser.id;
      let u: User;
      try {
        const p = await peopleService.profile(authUser.id);
        u = p ? toUser(p) : fallbackUser(authUser);
      } catch {
        u = fallbackUser(authUser);
      }
      if (session.userId !== u.id || session.role !== u.role) qc.clear();
      session.userId = u.id;
      session.role = u.role;
      setUser(u);
      return u;
    },
    [qc],
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session?.user ?? null).finally(() => setReady(true)));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') {
        void load(null);
        return;
      }
      // Defer: calling Supabase inside this callback can deadlock the auth lock.
      if ((event === 'SIGNED_IN' || event === 'USER_UPDATED') && s?.user && s.user.id !== loading.current) {
        const au = s.user;
        setTimeout(() => void load(au), 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  useEffect(() => {
    document.documentElement.dataset.role = user?.role ?? 'student';
  }, [user]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const au = await authService.signIn(email, password);
      const u = await load(au);
      return u!;
    },
    [load],
  );

  const signOut = useCallback(async () => {
    await authService.signOut();
    await load(null);
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await load(data.user);
  }, [load]);

  const endRecovery = useCallback(() => setRecovery(false), []);

  const value = useMemo<AuthValue>(
    () => ({ user, role: user?.role ?? 'student', ready, recovery, signIn, signOut, refresh, endRecovery }),
    [user, ready, recovery, signIn, signOut, refresh, endRecovery],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
