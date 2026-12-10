import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface VerifiedUser {
  id: string;
  google?: boolean;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
}

export type TokenVerifier = (token: string | null | undefined) => Promise<VerifiedUser | null>;

/** Loads key=value pairs from .env if present (never overrides already-set process.env). */
export function loadLocalEnv(searchDirs: string[]): void {
  for (const dir of searchDirs) {
    const file = path.join(dir, '.env');
    if (!fs.existsSync(file)) continue;
    try {
      const lines = fs.readFileSync(file, 'utf-8').split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    } catch {
      /* ignore unreadable .env */
    }
  }
}

export function extractBearerToken(
  authHeader: string | string[] | undefined,
): string | null {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw) return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1].trim() : null;
}

export interface SupabaseAuthService {
  readonly enabled: boolean;
  readonly client: SupabaseClient | null;
  verifyToken: TokenVerifier;
}

export function createSupabaseAuthService(options?: {
  url?: string;
  serviceRoleKey?: string;
  customVerifier?: TokenVerifier;
}): SupabaseAuthService {
  const url = options?.url ?? process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '';
  const serviceRoleKey =
    options?.serviceRoleKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

  if (options?.customVerifier) {
    return {
      enabled: true,
      client: null,
      verifyToken: options.customVerifier,
    };
  }

  if (!url || !serviceRoleKey) {
    return {
      enabled: false,
      client: null,
      verifyToken: async () => null,
    };
  }

  const client = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // Short 45s cache avoids repeated Auth API round-trips on bursts of socket/REST calls
  const cache = new Map<string, { user: VerifiedUser; exp: number }>();

  const verifyToken: TokenVerifier = async (token) => {
    if (!token || token.length < 16) return null;
    const now = Date.now();
    const hit = cache.get(token);
    if (hit && hit.exp > now) return hit.user;
    if (hit) cache.delete(token);

    try {
      const { data, error } = await client.auth.getUser(token);
      if (error || !data?.user) return null;
      const u = data.user;
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const rawName =
        (typeof meta.full_name === 'string' && meta.full_name) ||
        (typeof meta.name === 'string' && meta.name) ||
        (u.email ? u.email.split('@')[0] : 'Player');
      const displayName = rawName.trim().slice(0, 20) || 'Player';
      const avatarUrl =
        (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
        (typeof meta.picture === 'string' && meta.picture) ||
        null;

      const verified: VerifiedUser = {
        id: u.id,
        google: u.app_metadata?.provider === 'google' || u.identities?.some(identity => identity.provider === 'google') === true,
        email: u.email ?? null,
        displayName,
        avatarUrl,
      };
      if (cache.size > 500) cache.clear();
      cache.set(token, { user: verified, exp: now + 45_000 });
      return verified;
    } catch {
      return null;
    }
  };

  return {
    enabled: true,
    client,
    verifyToken,
  };
}
