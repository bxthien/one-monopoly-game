import crypto from 'node:crypto';
import { extractBearerToken, type SupabaseAuthService } from '../auth/supabaseAuth.js';

export interface AdminAuthResult {
  authorized: boolean;
  method: 'google' | 'key' | null;
  identity: string | null;
  googleAdminConfigured: boolean;
}

export interface AdminRoomSummary {
  gameId: 'monopoly' | 'battleship' | 'harbor-race' | 'poker' | 'manifest';
  roomId: string;
  status: 'lobby' | 'playing' | 'finished';
  humanCount: number;
  botCount: number;
  spectatorCount: number;
  players: Array<{ name: string; isBot: boolean; isOnline: boolean }>;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function parseAdminEmails(raw?: string): Set<string> {
  const set = new Set<string>();
  const source = raw ?? process.env.ADMIN_EMAILS ?? '';
  for (const part of source.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean && clean.includes('@')) set.add(clean);
  }
  return set;
}

export function createAdminAuthenticator(options: {
  adminKey: string;
  adminEmails?: Set<string>;
  authService: Pick<SupabaseAuthService, 'verifyToken'>;
}) {
  const adminEmails = options.adminEmails ?? parseAdminEmails();

  return {
    get googleAdminConfigured(): boolean {
      return adminEmails.size > 0;
    },
    get adminEmailsCount(): number {
      return adminEmails.size;
    },
    async authenticate(headers: {
      'x-admin-key'?: string | string[];
      authorization?: string | string[];
    }): Promise<AdminAuthResult> {
      const rawKey = Array.isArray(headers['x-admin-key'])
        ? headers['x-admin-key'][0]
        : headers['x-admin-key'];
      if (typeof rawKey === 'string' && rawKey.trim() && safeEqual(rawKey.trim(), options.adminKey)) {
        return {
          authorized: true,
          method: 'key',
          identity: 'Admin Key',
          googleAdminConfigured: adminEmails.size > 0,
        };
      }

      const bearer = extractBearerToken(headers.authorization);
      if (bearer && adminEmails.size > 0) {
        const verified = await options.authService.verifyToken(bearer).catch(() => null);
        const email = verified?.email?.trim().toLowerCase();
        if (verified && email && adminEmails.has(email)) {
          return {
            authorized: true,
            method: 'google',
            identity: verified.email ?? verified.displayName,
            googleAdminConfigured: true,
          };
        }
      }

      return {
        authorized: false,
        method: null,
        identity: null,
        googleAdminConfigured: adminEmails.size > 0,
      };
    },
  };
}
