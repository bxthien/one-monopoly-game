import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
const buildUrl = env.VITE_SUPABASE_URL?.trim() ?? '';
const buildAnonKey = env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function makeClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

let clientInstance: SupabaseClient | null =
  buildUrl && buildAnonKey ? makeClient(buildUrl, buildAnonKey) : null;

let currentAccessToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

export function setCurrentAccessToken(token: string | null): void {
  if (currentAccessToken === token) return;
  currentAccessToken = token;
  for (const listener of tokenListeners) {
    try {
      listener(token);
    } catch {
      /* ignore listener error */
    }
  }
}

export function getCurrentAccessToken(): string | null {
  return currentAccessToken;
}

export function onAccessTokenChange(listener: (token: string | null) => void): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  return clientInstance;
}

export function initSupabaseClient(url: string, anonKey: string): SupabaseClient | null {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) return clientInstance;
  if (!clientInstance) {
    clientInstance = makeClient(cleanUrl, cleanKey);
  }
  return clientInstance;
}
