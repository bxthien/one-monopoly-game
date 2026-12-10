import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { RankTierId } from '@one-games/poker-shared';
import {
  getSupabaseClient,
  initSupabaseClient,
  setCurrentAccessToken,
} from './supabaseClient.js';

export interface PlatformProfile {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  podiums: number;
  streak: number;
  tier: RankTierId;
  rank?: number;
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  accessToken: string | null;
  profile: PlatformProfile | null;
  error: string;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  updateDisplayName: (nextName: string) => Promise<boolean>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  configured: false,
  loading: false,
  session: null,
  accessToken: null,
  profile: null,
  error: '',
  signInWithGoogle: async () => {},
  signOut: async () => {},
  updateDisplayName: async () => false,
  refreshProfile: async () => {},
});

function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sbClient, setSbClient] = useState<SupabaseClient | null>(() => getSupabaseClient());
  const [loading, setLoading] = useState<boolean>(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<PlatformProfile | null>(null);
  const [error, setError] = useState<string>('');

  const configured = Boolean(sbClient);
  const accessToken = session?.access_token ?? null;
  setCurrentAccessToken(accessToken);

  const fetchProfile = useCallback(async (token: string | null) => {
    if (!token) {
      setProfile(null);
      return;
    }
    try {
      const res = await fetch(`${apiBase()}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authenticated: boolean;
        profile: PlatformProfile | null;
      };
      if (data.authenticated && data.profile) {
        setProfile(data.profile);
        try {
          localStorage.setItem('royale.name', data.profile.displayName);
        } catch {
          /* ignore */
        }
      } else {
        setProfile(null);
      }
    } catch {
      /* retain cached profile on transient offline blip */
    }
  }, []);

  // Fallback for Docker/Render deployments where env vars are injected at runtime instead of Vite build time
  useEffect(() => {
    if (sbClient) return;
    let active = true;
    void fetch(`${apiBase()}/api/auth/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: { supabaseUrl?: string; supabaseAnonKey?: string } | null) => {
        if (!active) return;
        if (cfg?.supabaseUrl && cfg?.supabaseAnonKey) {
          const initialized = initSupabaseClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
          setSbClient(initialized);
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sbClient]);

  useEffect(() => {
    if (!sbClient) return;
    let active = true;

    void sbClient.auth.getSession().then(({ data }) => {
      if (!active) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      setLoading(false);
      void fetchProfile(nextSession?.access_token ?? null);
    });

    const { data: sub } = sbClient.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setError('');
      void fetchProfile(nextSession?.access_token ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [sbClient, fetchProfile]);

  const signInWithGoogle = useCallback(async () => {
    setError('');
    if (!sbClient) {
      setError('supabase_not_configured');
      return;
    }
    const redirectTo = window.location.origin + window.location.pathname + window.location.search;
    const { error: authErr } = await sbClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (authErr) {
      setError(authErr.message);
    }
  }, [sbClient]);

  const signOut = useCallback(async () => {
    setError('');
    if (sbClient) {
      await sbClient.auth.signOut();
    }
    setSession(null);
    setProfile(null);
  }, [sbClient]);

  const updateDisplayName = useCallback(
    async (nextName: string): Promise<boolean> => {
      if (!accessToken) return false;
      try {
        const res = await fetch(`${apiBase()}/api/auth/profile`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ displayName: nextName }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as { profile: PlatformProfile | null };
        if (data.profile) {
          setProfile(data.profile);
          try {
            localStorage.setItem('royale.name', data.profile.displayName);
          } catch {
            /* ignore */
          }
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [accessToken],
  );

  const refreshProfile = useCallback(async () => {
    await fetchProfile(accessToken);
  }, [accessToken, fetchProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured,
      loading,
      session,
      accessToken,
      profile,
      error,
      signInWithGoogle,
      signOut,
      updateDisplayName,
      refreshProfile,
    }),
    [
      configured,
      loading,
      session,
      accessToken,
      profile,
      error,
      signInWithGoogle,
      signOut,
      updateDisplayName,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
