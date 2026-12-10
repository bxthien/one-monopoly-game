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
