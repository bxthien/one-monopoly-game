import type { TableOptions } from './types.js';

export const DEFAULT_ELO = 1200;
export const MIN_ELO = 100;
export const MAX_ELO = 4000;

export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'grand_royale';

export interface RankTier {
  id: RankTierId;
  order: number;
  minElo: number;
  color: string;
  bg: string;
}

export const RANK_TIERS: readonly RankTier[] = [
  { id: 'bronze', order: 0, minElo: 0, color: '#cd7f32', bg: 'rgba(205, 127, 50, 0.16)' },
  { id: 'silver', order: 1, minElo: 1150, color: '#cbd5e1', bg: 'rgba(203, 213, 225, 0.16)' },
  { id: 'gold', order: 2, minElo: 1300, color: '#f5c542', bg: 'rgba(245, 197, 66, 0.18)' },
  { id: 'platinum', order: 3, minElo: 1500, color: '#5eead4', bg: 'rgba(94, 234, 212, 0.16)' },
  { id: 'diamond', order: 4, minElo: 1700, color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.18)' },
  { id: 'grand_royale', order: 5, minElo: 1900, color: '#f472b6', bg: 'rgba(244, 114, 182, 0.2)' },
];

export function getRankTier(elo: number): RankTier {
  let matched = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (elo >= tier.minElo) matched = tier;
  }
  return matched;
}

export interface EloParticipant {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  /** 1 = Champion, 2 = Runner-up, ... N = First eliminated */
  placement: number;
  elo: number;
  gamesPlayed: number;
}

export interface EloResultEntry {
  userId: string;
  name: string;
  avatarUrl: string | null;
  placement: number;
  eloBefore: number;
  eloAfter: number;
  delta: number;
  tierBefore: RankTierId;
  tierAfter: RankTierId;
  promoted: boolean;
}

export interface RankedEligibility {
  ranked: boolean;
  reason: 'ok' | 'rebuy_enabled' | 'need_two_signed_in';
}

export function getRankedEligibility(
  options: Pick<TableOptions, 'rebuy'>,
  signedInHumans: number,
): RankedEligibility {
  if (options.rebuy) return { ranked: false, reason: 'rebuy_enabled' };
  if (signedInHumans < 2) return { ranked: false, reason: 'need_two_signed_in' };
  return { ranked: true, reason: 'ok' };
}

/**
 * Sit-and-Go Multiplayer Pairwise ELO calculation.
 * Compares every authenticated human player against all other authenticated humans
 * at the table, scaling gracefully from Heads-Up (2P) up to full 6-max tables.
 */
export function calculateMultiplayerElo(
  participants: readonly EloParticipant[],
): EloResultEntry[] {
  const n = participants.length;
  if (n < 2) {
    return participants.map((p) => {
      const tier = getRankTier(p.elo).id;
      return {
        userId: p.userId,
        name: p.name,
        avatarUrl: p.avatarUrl ?? null,
        placement: p.placement,
        eloBefore: p.elo,
        eloAfter: p.elo,
        delta: 0,
        tierBefore: tier,
        tierAfter: tier,
        promoted: false,
      };
    });
  }

  const tableScale = 1 + (n - 2) * 0.12;

  return participants.map((p, i) => {
    let scoreDiffSum = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const opp = participants[j];
      const actual =
        p.placement < opp.placement
          ? 1
          : p.placement > opp.placement
            ? 0
            : 0.5;
      const expected = 1 / (1 + Math.pow(10, (opp.elo - p.elo) / 400));
      scoreDiffSum += actual - expected;
    }

    const avgDiff = scoreDiffSum / (n - 1);
    const k = p.gamesPlayed < 10 ? 36 : 24;
    let delta = Math.round(k * tableScale * avgDiff);
    if (delta === 0 && avgDiff > 0.05) delta = 1;
    if (delta === 0 && avgDiff < -0.05) delta = -1;

    const eloAfter = Math.max(MIN_ELO, Math.min(MAX_ELO, p.elo + delta));
    const appliedDelta = eloAfter - p.elo;
    const tierBefore = getRankTier(p.elo);
    const tierAfter = getRankTier(eloAfter);

    return {
      userId: p.userId,
      name: p.name,
      avatarUrl: p.avatarUrl ?? null,
      placement: p.placement,
      eloBefore: p.elo,
      eloAfter,
      delta: appliedDelta,
      tierBefore: tierBefore.id,
      tierAfter: tierAfter.id,
      promoted: tierAfter.order > tierBefore.order,
    };
  });
}
