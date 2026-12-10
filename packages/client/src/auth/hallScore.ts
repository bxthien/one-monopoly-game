function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

/** Submits a verified Solo Arcade run score to the multi-game Hall of Fame (no-op for guests). */
export async function submitSoloHallScore(
  accessToken: string | null | undefined,
  gameId: 'fleet-merge' | 'harbor-stack' | 'cargo-balance',
  score: number,
): Promise<void> {
  if (!accessToken || !Number.isFinite(score) || score <= 0) return;
  try {
    await fetch(`${apiBase()}/api/hall-of-fame/score`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ gameId, score: Math.round(score) }),
    });
  } catch {
    /* keep gameplay smooth even offline */
  }
}
