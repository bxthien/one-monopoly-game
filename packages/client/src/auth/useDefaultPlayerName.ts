import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.js';

function resolveSignedInName(auth: ReturnType<typeof useAuth>): string {
  const profileName = auth.profile?.displayName?.trim();
  if (profileName) return profileName;
  const meta = (auth.session?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const raw =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (auth.session?.user?.email ? auth.session.user.email.split('@')[0] : '');
  return raw.trim().slice(0, 20);
}

/**
 * Defaults a game's player name input to the signed-in Google user's display name,
 * updating automatically once the Google session finishes loading, while still letting
 * the user manually type a custom name without being overwritten.
 */
export function useDefaultPlayerName(
  fallback: string | (() => string),
): [string, (next: string) => void] {
  const auth = useAuth();
  const signedInName = resolveSignedInName(auth);
  const userEditedRef = useRef(false);

  const [value, setRawValue] = useState<string>(() => {
    if (signedInName) return signedInName;
    return typeof fallback === 'function' ? fallback() : fallback;
  });

  useEffect(() => {
    if (signedInName && !userEditedRef.current) {
      setRawValue(signedInName);
    }
  }, [signedInName]);

  const setValue = useCallback((next: string) => {
    userEditedRef.current = true;
    setRawValue(next);
  }, []);

  return [value, setValue];
}
