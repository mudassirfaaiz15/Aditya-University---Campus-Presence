import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export type AccountType = 'student' | 'operator' | 'official';
export type AppRole = 'student' | 'operator' | 'official' | 'admin';

export interface Profile {
  id: string;
  account_type: AccountType;
  identifier: string;
  full_name: string;
  department: string | null;
  academic_year: string | null;
  section: string | null;
  contact_email: string | null;
  avatar_url: string | null;
}

export interface MyContext {
  profile: Profile | null;
  roles: AppRole[];
  linked_faculty_id: string | null;
  assigned_faculty_ids: string[];
  can_manage_placements: boolean;
  registry_status: 'verified' | 'pending_verification' | 'not_registered' | null;
}

export const loginEmail = (kind: AccountType, identifier: string) =>
  `${identifier.toUpperCase().replace(/[^A-Z0-9_-]/g, '').toLowerCase()}@${kind === 'student' ? 'students' : 'staff'}.campus-presence.app`;

interface AuthValue {
  session: Session | null;
  loading: boolean;
  ctx: MyContext | null;
  ctxLoading: boolean;
  isAdmin: boolean;
  isOfficial: boolean;
  isOperator: boolean;
  isStudent: boolean;
  refreshContext: () => Promise<unknown>;
  signOut: () => Promise<void>;
}

const AuthCtx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    // Restores the persisted session (survives refresh, tab close and browser restart).
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_OUT') qc.clear();
    });
    return () => sub.subscription.unsubscribe();
  }, [qc]);

  const uid = session?.user.id;
  const ctxQuery = useQuery({
    queryKey: ['my-context', uid],
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_my_context');
      if (error) throw error;
      return data as MyContext;
    },
  });

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthValue>(() => {
    const roles = ctxQuery.data?.roles ?? [];
    return {
      session,
      loading,
      ctx: ctxQuery.data ?? null,
      ctxLoading: !!uid && ctxQuery.isPending,
      isAdmin: roles.includes('admin'),
      isOfficial: roles.includes('official'),
      isOperator: roles.includes('operator'),
      isStudent: roles.includes('student'),
      refreshContext: () => ctxQuery.refetch(),
      signOut,
    };
  }, [session, loading, ctxQuery, uid, signOut]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
