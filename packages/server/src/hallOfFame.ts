import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_ELO,
  calculateMultiplayerElo,
  getRankTier,
  type EloResultEntry,
  type RankTierId,
} from '@one-games/poker-shared';
import type { VerifiedUser } from './auth/supabaseAuth.js';

export type EloGameId = 'poker' | 'monopoly' | 'battleship' | 'harbor-race' | 'manifest';
export type SoloGameId = 'fleet-merge' | 'harbor-stack' | 'cargo-balance';
export type GameId = EloGameId | SoloGameId;
export type HallFilterId = 'all' | GameId;

export type AchievementBadgeId =
  | 'champion'
  | 'hot_streak'
  | 'veteran'
  | 'sharpshooter'
  | 'high_roller'
  | 'grand_admiral';

export interface HallEntry {
  rank: number;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gameId: HallFilterId;
  metricMode: 'elo' | 'score' | 'prestige';
  scoreValue: number;
  elo: number;
  peakElo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  gamesActive: number;
  tier: RankTierId;
  badges: AchievementBadgeId[];
}

export interface HallOfFameResponse {
  game: HallFilterId;
  season: 'all' | string;
  currentSeason: string;
  availableSeasons: string[];
  monthlyReady: boolean;
  metricMode: 'elo' | 'score' | 'prestige';
  storage: 'supabase' | 'local';
  entries: HallEntry[];
  me: HallEntry | null;
  totalRankedPlayers: number;
}

const SEASON_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Returns current season key 'YYYY-MM' (defaults to UTC+7 Vietnam time so resets happen at 00:00 on the 1st). */
export function getCurrentSeasonKey(now = new Date()): string {
  const offsetHours = Number(process.env.SEASON_TZ_OFFSET_HOURS ?? 7);
  const shifted = new Date(now.getTime() + (Number.isFinite(offsetHours) ? offsetHours : 7) * 3_600_000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isValidSeasonFilter(raw: string): boolean {
  return raw === 'all' || raw === 'current' || SEASON_KEY_RE.test(raw);
}

export function resolveSeasonFilter(raw?: string | null, now = new Date()): 'all' | string {
  const clean = (raw ?? 'all').trim();
  if (!clean || clean === 'all') return 'all';
  if (clean === 'current') return getCurrentSeasonKey(now);
  return SEASON_KEY_RE.test(clean) ? clean : 'all';
}

export const ELO_GAMES: readonly EloGameId[] = [
  'poker',
  'monopoly',
  'battleship',
  'harbor-race',
  'manifest',
];

export const SOLO_GAMES: readonly SoloGameId[] = [
  'fleet-merge',
  'harbor-stack',
  'cargo-balance',
];

export const ALL_GAMES: readonly GameId[] = [...ELO_GAMES, ...SOLO_GAMES];

const SOLO_HIGH_ROLLER_THRESHOLD: Record<SoloGameId, number> = {
  'fleet-merge': 8000,
  'harbor-stack': 4000,
  'cargo-balance': 1200,
};

const SOLO_MAX_SANE_SCORE: Record<SoloGameId, number> = {
  'fleet-merge': 2_000_000,
  'harbor-stack': 500_000,
  'cargo-balance': 500_000,
};

export function isSoloGame(id: string): id is SoloGameId {
  return (SOLO_GAMES as readonly string[]).includes(id);
}

export function isValidHallFilter(id: string): id is HallFilterId {
  return id === 'all' || (ALL_GAMES as readonly string[]).includes(id);
}

/** Maps a solo arcade high score to a visual metallic tier crest so solo players earn rank emblems too. */
export function soloScoreToTier(gameId: SoloGameId, bestScore: number): RankTierId {
  const high = SOLO_HIGH_ROLLER_THRESHOLD[gameId];
  if (bestScore >= high * 2.5) return 'grand_royale';
  if (bestScore >= high * 1.6) return 'diamond';
  if (bestScore >= high) return 'platinum';
  if (bestScore >= high * 0.55) return 'gold';
  if (bestScore >= high * 0.25) return 'silver';
  return 'bronze';
}

export function prestigeToTier(prestige: number): RankTierId {
  if (prestige >= 2200) return 'grand_royale';
  if (prestige >= 1650) return 'diamond';
  if (prestige >= 1200) return 'platinum';
  if (prestige >= 800) return 'gold';
  if (prestige >= 400) return 'silver';
  return 'bronze';
}

export function computeAchievementBadges(params: {
  rank: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  peakElo: number;
  bestScore: number;
  gamesActive: number;
  gameId: HallFilterId;
}): AchievementBadgeId[] {
  const badges: AchievementBadgeId[] = [];
  if (params.rank === 1 && params.gamesPlayed > 0) badges.push('champion');
  if (params.streak >= 3) badges.push('hot_streak');
  if (params.gamesPlayed >= 10) badges.push('veteran');
  if (params.gamesPlayed >= 5 && params.wins / params.gamesPlayed >= 0.6) {
    badges.push('sharpshooter');
  }
  const soloThreshold = isSoloGame(params.gameId)
    ? SOLO_HIGH_ROLLER_THRESHOLD[params.gameId]
    : 5000;
  if (params.peakElo >= 1500 || params.bestScore >= soloThreshold) {
    badges.push('high_roller');
  }
  if (params.gamesActive >= 2) {
    badges.push('grand_admiral');
  }
  return badges;
}

interface RawRatingRow {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gameId: GameId;
  elo: number;
  peakElo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
}

interface LocalHallFile {
  profiles: Record<
    string,
    { userId: string; displayName: string; avatarUrl: string | null }
  >;
  ratings: Record<string, RawRatingRow>; // key = `${userId}:${gameId}`
  monthlyRatings: Record<string, RawRatingRow>; // key = `${seasonKey}:${userId}:${gameId}`
}

export class HallOfFameService {
  private hasBestScoreColumn = true;
  private hasMonthlyTable = true;

  constructor(
    private sb: SupabaseClient | null,
    private localFilePath: string,
    private pokerFallbackPath: string,
  ) {}

  private readLocal(): LocalHallFile {
    const out: LocalHallFile = { profiles: {}, ratings: {}, monthlyRatings: {} };
    try {
      if (fs.existsSync(this.localFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.localFilePath, 'utf-8')) as Partial<LocalHallFile>;
        if (parsed?.profiles) out.profiles = parsed.profiles;
        if (parsed?.ratings) out.ratings = parsed.ratings;
        if (parsed?.monthlyRatings) out.monthlyRatings = parsed.monthlyRatings;
      }
    } catch {
      /* ignore */
    }
    // Also merge any local poker-elo.json records seamlessly for dev/test parity
    try {
      if (fs.existsSync(this.pokerFallbackPath)) {
        const poker = JSON.parse(fs.readFileSync(this.pokerFallbackPath, 'utf-8')) as {
          profiles?: Record<string, any>;
        };
        for (const p of Object.values(poker.profiles ?? {})) {
          if (!p?.userId) continue;
          if (!out.profiles[p.userId]) {
            out.profiles[p.userId] = {
              userId: p.userId,
              displayName: p.displayName ?? 'Player',
              avatarUrl: p.avatarUrl ?? null,
            };
          }
          out.ratings[`${p.userId}:poker`] = {
            userId: p.userId,
            displayName: p.displayName ?? 'Player',
            avatarUrl: p.avatarUrl ?? null,
            gameId: 'poker',
            elo: p.elo ?? DEFAULT_ELO,
            peakElo: p.peakElo ?? DEFAULT_ELO,
            bestScore: 0,
            gamesPlayed: p.gamesPlayed ?? 0,
            wins: p.wins ?? 0,
            streak: p.streak ?? 0,
          };
        }
      }
    } catch {
      /* ignore */
    }
    return out;
  }

  private saveLocal(data: LocalHallFile) {
    try {
      fs.mkdirSync(path.dirname(this.localFilePath), { recursive: true });
      fs.writeFileSync(this.localFilePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      /* ignore */
    }
  }

  private async fetchAllRatings(): Promise<RawRatingRow[]> {
    if (!this.sb) {
      const local = this.readLocal();
      return Object.values(local.ratings).filter(
        (r) => r.gamesPlayed > 0 || r.bestScore > 0,
      );
    }

    let res: { data: any[] | null; error: { message: string } | null };
    if (this.hasBestScoreColumn) {
      res = await this.sb
        .from('game_ratings')
        .select(
          'user_id, game_id, elo, peak_elo, best_score, games_played, wins, streak, profiles!inner(display_name, avatar_url)',
        )
        .gt('games_played', 0)
        .limit(500);
      if (res.error && /best_score/i.test(res.error.message)) {
        this.hasBestScoreColumn = false;
        res = await this.sb
          .from('game_ratings')
          .select(
            'user_id, game_id, elo, peak_elo, games_played, wins, streak, profiles!inner(display_name, avatar_url)',
          )
          .gt('games_played', 0)
          .limit(500);
      }
    } else {
      res = await this.sb
        .from('game_ratings')
        .select(
          'user_id, game_id, elo, peak_elo, games_played, wins, streak, profiles!inner(display_name, avatar_url)',
        )
        .gt('games_played', 0)
        .limit(500);
    }

    if (res.error || !res.data) return [];

    return res.data
      .filter((row: any) => (ALL_GAMES as readonly string[]).includes(row.game_id))
      .map((row: any) => {
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return {
          userId: row.user_id,
          displayName: prof?.display_name ?? 'Player',
          avatarUrl: prof?.avatar_url ?? null,
          gameId: row.game_id as GameId,
          elo: row.elo ?? DEFAULT_ELO,
          peakElo: row.peak_elo ?? DEFAULT_ELO,
          bestScore: row.best_score ?? 0,
          gamesPlayed: row.games_played ?? 0,
          wins: row.wins ?? 0,
          streak: row.streak ?? 0,
        };
      });
  }

  private async fetchMonthlyRatings(seasonKey: string): Promise<RawRatingRow[]> {
    if (!this.sb) {
      const local = this.readLocal();
      const prefix = `${seasonKey}:`;
      return Object.entries(local.monthlyRatings)
        .filter(([k, r]) => k.startsWith(prefix) && (r.gamesPlayed > 0 || r.bestScore > 0))
        .map(([, r]) => r);
    }

    const res = await this.sb
      .from('game_ratings_monthly')
      .select(
        'user_id, game_id, elo, peak_elo, best_score, games_played, wins, streak, profiles!inner(display_name, avatar_url)',
      )
      .eq('season_key', seasonKey)
      .gt('games_played', 0)
      .limit(500);

    if (res.error) {
      if (/game_ratings_monthly|does not exist|schema cache/i.test(res.error.message)) {
        this.hasMonthlyTable = false;
      }
      return [];
    }
    this.hasMonthlyTable = true;
    if (!res.data) return [];

    return res.data
      .filter((row: any) => (ALL_GAMES as readonly string[]).includes(row.game_id))
      .map((row: any) => {
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return {
          userId: row.user_id,
          displayName: prof?.display_name ?? 'Player',
          avatarUrl: prof?.avatar_url ?? null,
          gameId: row.game_id as GameId,
          elo: row.elo ?? DEFAULT_ELO,
          peakElo: row.peak_elo ?? DEFAULT_ELO,
          bestScore: row.best_score ?? 0,
          gamesPlayed: row.games_played ?? 0,
          wins: row.wins ?? 0,
          streak: row.streak ?? 0,
        };
      });
  }

  private async listAvailableSeasons(currentSeason: string): Promise<string[]> {
    const set = new Set<string>([currentSeason]);
    if (!this.sb) {
      const local = this.readLocal();
      for (const k of Object.keys(local.monthlyRatings)) {
        const season = k.split(':')[0];
        if (SEASON_KEY_RE.test(season)) set.add(season);
      }
      return Array.from(set).sort().reverse();
    }

    const res = await this.sb
      .from('game_ratings_monthly')
      .select('season_key')
      .gt('games_played', 0)
      .limit(500);
    if (res.error) {
      if (/game_ratings_monthly|does not exist|schema cache/i.test(res.error.message)) {
        this.hasMonthlyTable = false;
      }
      return Array.from(set).sort().reverse();
    }
    this.hasMonthlyTable = true;
    for (const row of res.data ?? []) {
      if (typeof row?.season_key === 'string' && SEASON_KEY_RE.test(row.season_key)) {
        set.add(row.season_key);
      }
    }
    return Array.from(set).sort().reverse();
  }

  async getHallOfFame(
    filter: HallFilterId,
    limit = 50,
    viewerUserId?: string | null,
    rawSeason: string = 'all',
  ): Promise<HallOfFameResponse> {
    const safeLimit = Math.max(1, Math.min(100, limit));
    const currentSeason = getCurrentSeasonKey();
    const season = resolveSeasonFilter(rawSeason);
    const [rows, availableSeasons] = await Promise.all([
      season === 'all' ? this.fetchAllRatings() : this.fetchMonthlyRatings(season),
      this.listAvailableSeasons(currentSeason),
    ]);
    const monthlyReady = !this.sb || this.hasMonthlyTable;

    // Count how many distinct games each user has active records in (for Grand Admiral badge)
    const activeGamesByUser = new Map<string, Set<GameId>>();
    for (const r of rows) {
      let set = activeGamesByUser.get(r.userId);
      if (!set) {
        set = new Set();
        activeGamesByUser.set(r.userId, set);
      }
      set.add(r.gameId);
    }

    if (filter === 'all') {
      // Aggregate cross-game prestige ranking
      const byUser = new Map<
        string,
        {
          userId: string;
          displayName: string;
          avatarUrl: string | null;
          prestige: number;
          maxElo: number;
          maxPeakElo: number;
          maxBestScore: number;
          gamesPlayed: number;
          wins: number;
          bestStreak: number;
          gamesActive: number;
        }
      >();

      for (const r of rows) {
        const cur = byUser.get(r.userId) ?? {
          userId: r.userId,
          displayName: r.displayName,
          avatarUrl: r.avatarUrl,
          prestige: 0,
          maxElo: DEFAULT_ELO,
          maxPeakElo: DEFAULT_ELO,
          maxBestScore: 0,
          gamesPlayed: 0,
          wins: 0,
          bestStreak: 0,
          gamesActive: activeGamesByUser.get(r.userId)?.size ?? 1,
        };

        const soloBonus = isSoloGame(r.gameId)
          ? Math.min(600, Math.round((r.bestScore / SOLO_HIGH_ROLLER_THRESHOLD[r.gameId]) * 260))
          : Math.max(0, r.elo - 1000);
        cur.prestige += soloBonus + r.wins * 35 + r.gamesPlayed * 8;
        cur.maxElo = Math.max(cur.maxElo, r.elo);
        cur.maxPeakElo = Math.max(cur.maxPeakElo, r.peakElo);
        cur.maxBestScore = Math.max(cur.maxBestScore, r.bestScore);
        cur.gamesPlayed += r.gamesPlayed;
        cur.wins += r.wins;
        cur.bestStreak = Math.max(cur.bestStreak, r.streak);
        byUser.set(r.userId, cur);
      }

      const sorted = Array.from(byUser.values())
        .sort((a, b) => b.prestige - a.prestige || b.wins - a.wins)
        .map((u, idx): HallEntry => {
          const rank = idx + 1;
          const tier = prestigeToTier(u.prestige);
          const badges = computeAchievementBadges({
            rank,
            gamesPlayed: u.gamesPlayed,
            wins: u.wins,
            streak: u.bestStreak,
            peakElo: u.maxPeakElo,
            bestScore: u.maxBestScore,
            gamesActive: u.gamesActive,
            gameId: 'all',
          });
          return {
            rank,
            userId: u.userId,
            displayName: u.displayName,
            avatarUrl: u.avatarUrl,
            gameId: 'all',
            metricMode: 'prestige',
            scoreValue: u.prestige,
            elo: u.maxElo,
            peakElo: u.maxPeakElo,
            bestScore: u.maxBestScore,
            gamesPlayed: u.gamesPlayed,
            wins: u.wins,
            streak: u.bestStreak,
            gamesActive: u.gamesActive,
            tier,
            badges,
          };
        });

      const me = viewerUserId
        ? (sorted.find((e) => e.userId === viewerUserId) ?? null)
        : null;

      return {
        game: 'all',
        season,
        currentSeason,
        availableSeasons,
        monthlyReady,
        metricMode: 'prestige',
        storage: this.sb ? 'supabase' : 'local',
        entries: sorted.slice(0, safeLimit),
        me,
        totalRankedPlayers: sorted.length,
      };
    }

    const solo = isSoloGame(filter);
    const metricMode: 'elo' | 'score' = solo ? 'score' : 'elo';
    const filtered = rows
      .filter((r) => r.gameId === filter)
      .sort((a, b) =>
        solo
          ? b.bestScore - a.bestScore || b.gamesPlayed - a.gamesPlayed
          : b.elo - a.elo || b.wins - a.wins,
      )
      .map((r, idx): HallEntry => {
        const rank = idx + 1;
        const gamesActive = activeGamesByUser.get(r.userId)?.size ?? 1;
        const tier = solo ? soloScoreToTier(filter, r.bestScore) : getRankTier(r.elo).id;
        const badges = computeAchievementBadges({
          rank,
          gamesPlayed: r.gamesPlayed,
          wins: r.wins,
          streak: r.streak,
          peakElo: r.peakElo,
          bestScore: r.bestScore,
          gamesActive,
          gameId: filter,
        });
        return {
          rank,
          userId: r.userId,
          displayName: r.displayName,
          avatarUrl: r.avatarUrl,
          gameId: filter,
          metricMode,
          scoreValue: solo ? r.bestScore : r.elo,
          elo: r.elo,
          peakElo: r.peakElo,
          bestScore: r.bestScore,
          gamesPlayed: r.gamesPlayed,
          wins: r.wins,
          streak: r.streak,
          gamesActive,
          tier,
          badges,
        };
      });

    const me = viewerUserId
      ? (filtered.find((e) => e.userId === viewerUserId) ?? null)
      : null;

    return {
      game: filter,
      season,
      currentSeason,
      availableSeasons,
      monthlyReady,
      metricMode,
      storage: this.sb ? 'supabase' : 'local',
      entries: filtered.slice(0, safeLimit),
      me,
      totalRankedPlayers: filtered.length,
    };
  }

  async submitSoloScore(
    user: VerifiedUser,
    gameId: SoloGameId,
    rawScore: number,
    seasonKey: string = getCurrentSeasonKey(),
  ): Promise<{ bestScore: number; gamesPlayed: number; tier: RankTierId; isNewBest: boolean }> {
    const score = Math.max(0, Math.min(SOLO_MAX_SANE_SCORE[gameId], Math.round(rawScore)));
    if (!Number.isFinite(score) || score <= 0) {
      throw new Error('invalid_score');
    }

    if (!this.sb) {
      const data = this.readLocal();
      if (!data.profiles[user.id]) {
        data.profiles[user.id] = {
          userId: user.id,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
        };
      }
      const key = `${user.id}:${gameId}`;
      const prev = data.ratings[key];
      const nextBest = Math.max(prev?.bestScore ?? 0, score);
      const isNewBest = score > (prev?.bestScore ?? 0);
      const gamesPlayed = (prev?.gamesPlayed ?? 0) + 1;
      data.ratings[key] = {
        userId: user.id,
        displayName: data.profiles[user.id].displayName,
        avatarUrl: data.profiles[user.id].avatarUrl,
        gameId,
        elo: DEFAULT_ELO,
        peakElo: DEFAULT_ELO,
        bestScore: nextBest,
        gamesPlayed,
        wins: isNewBest ? (prev?.wins ?? 0) + 1 : (prev?.wins ?? 0),
        streak: isNewBest ? (prev?.streak ?? 0) + 1 : 0,
      };

      // Dual-write independent monthly season high score
      const mKey = `${seasonKey}:${user.id}:${gameId}`;
      const mPrev = data.monthlyRatings[mKey];
      const mNextBest = Math.max(mPrev?.bestScore ?? 0, score);
      const mIsNewBest = score > (mPrev?.bestScore ?? 0);
      data.monthlyRatings[mKey] = {
        userId: user.id,
        displayName: data.profiles[user.id].displayName,
        avatarUrl: data.profiles[user.id].avatarUrl,
        gameId,
        elo: DEFAULT_ELO,
        peakElo: DEFAULT_ELO,
        bestScore: mNextBest,
        gamesPlayed: (mPrev?.gamesPlayed ?? 0) + 1,
        wins: mIsNewBest ? (mPrev?.wins ?? 0) + 1 : (mPrev?.wins ?? 0),
        streak: mIsNewBest ? (mPrev?.streak ?? 0) + 1 : 0,
      };

      this.saveLocal(data);
      return {
        bestScore: nextBest,
        gamesPlayed,
        tier: soloScoreToTier(gameId, nextBest),
        isNewBest,
      };
    }

    // Ensure profile exists
    await this.sb.from('profiles').upsert(
      {
        id: user.id,
        display_name: user.displayName,
        avatar_url: user.avatarUrl,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    );

    const { data: existing, error: selErr } = await this.sb
      .from('game_ratings')
      .select('best_score, games_played, wins, streak')
      .eq('user_id', user.id)
      .eq('game_id', gameId)
      .maybeSingle();

    if (selErr && /best_score/i.test(selErr.message)) {
      this.hasBestScoreColumn = false;
      throw new Error('migration_002_required');
    }
    this.hasBestScoreColumn = true;

    const prevBest = existing?.best_score ?? 0;
    const nextBest = Math.max(prevBest, score);
    const isNewBest = score > prevBest;
    const gamesPlayed = (existing?.games_played ?? 0) + 1;
    const nowIso = new Date().toISOString();

    await this.sb.from('game_ratings').upsert(
      {
        user_id: user.id,
        game_id: gameId,
        elo: DEFAULT_ELO,
        peak_elo: DEFAULT_ELO,
        best_score: nextBest,
        games_played: gamesPlayed,
        wins: (existing?.wins ?? 0) + (isNewBest ? 1 : 0),
        podiums: 0,
        streak: isNewBest ? (existing?.streak ?? 0) + 1 : 0,
        updated_at: nowIso,
      },
      { onConflict: 'user_id,game_id' },
    );

    // Dual-write independent monthly season high score (resilient if migration 003 not yet applied)
    try {
      const { data: mExisting, error: mErr } = await this.sb
        .from('game_ratings_monthly')
        .select('best_score, games_played, wins, streak')
        .eq('season_key', seasonKey)
        .eq('user_id', user.id)
        .eq('game_id', gameId)
        .maybeSingle();
      if (mErr) {
        if (/game_ratings_monthly|does not exist|schema cache/i.test(mErr.message)) {
          this.hasMonthlyTable = false;
        }
      } else {
        this.hasMonthlyTable = true;
        const mPrevBest = mExisting?.best_score ?? 0;
        const mNextBest = Math.max(mPrevBest, score);
        const mIsNewBest = score > mPrevBest;
        await this.sb.from('game_ratings_monthly').upsert(
          {
            season_key: seasonKey,
            user_id: user.id,
            game_id: gameId,
            elo: DEFAULT_ELO,
            peak_elo: DEFAULT_ELO,
            best_score: mNextBest,
            games_played: (mExisting?.games_played ?? 0) + 1,
            wins: (mExisting?.wins ?? 0) + (mIsNewBest ? 1 : 0),
            podiums: 0,
            streak: mIsNewBest ? (mExisting?.streak ?? 0) + 1 : 0,
            updated_at: nowIso,
          },
          { onConflict: 'season_key,user_id,game_id' },
        );
      }
    } catch {
      /* keep all-time submission resilient */
    }

    return {
      bestScore: nextBest,
      gamesPlayed,
      tier: soloScoreToTier(gameId, nextBest),
      isNewBest,
    };
  }

  /**
   * Records an independent monthly seasonal ELO match into game_ratings_monthly (Option 1:
   * each month YYYY-MM starts fresh at 1200 ELO while All-Time ELO accumulates forever).
   */
  async recordMonthlyMultiplayerElo(
    gameId: EloGameId,
    rawParticipants: Array<{
      userId: string;
      name: string;
      avatarUrl?: string | null;
      placement: number;
    }>,
    seasonKey: string = getCurrentSeasonKey(),
  ): Promise<EloResultEntry[]> {
    const seen = new Set<string>();
    const unique = rawParticipants.filter((p) => {
      if (!p.userId || seen.has(p.userId)) return false;
      seen.add(p.userId);
      return true;
    });
    if (unique.length < 2) return [];

    if (!this.sb) {
      const data = this.readLocal();
      const enriched = unique.map((p) => {
        if (!data.profiles[p.userId]) {
          data.profiles[p.userId] = {
            userId: p.userId,
            displayName: p.name,
            avatarUrl: p.avatarUrl ?? null,
          };
        }
        const mKey = `${seasonKey}:${p.userId}:${gameId}`;
        const prev = data.monthlyRatings[mKey];
        return {
          ...p,
          name: data.profiles[p.userId].displayName,
          avatarUrl: data.profiles[p.userId].avatarUrl,
          elo: prev?.elo ?? DEFAULT_ELO,
          gamesPlayed: prev?.gamesPlayed ?? 0,
        };
      });

      const results = calculateMultiplayerElo(enriched).sort(
        (a, b) => a.placement - b.placement,
      );

      for (const r of results) {
        const mKey = `${seasonKey}:${r.userId}:${gameId}`;
        const prev = data.monthlyRatings[mKey];
        const won = r.placement === 1;
        data.monthlyRatings[mKey] = {
          userId: r.userId,
          displayName: r.name,
          avatarUrl: r.avatarUrl,
          gameId,
          elo: r.eloAfter,
          peakElo: Math.max(prev?.peakElo ?? DEFAULT_ELO, r.eloAfter),
          bestScore: prev?.bestScore ?? 0,
          gamesPlayed: (prev?.gamesPlayed ?? 0) + 1,
          wins: (prev?.wins ?? 0) + (won ? 1 : 0),
          streak: won ? Math.max(0, prev?.streak ?? 0) + 1 : Math.min(0, prev?.streak ?? 0) - 1,
        };
      }
      this.saveLocal(data);
      return results;
    }

    try {
      const enriched = await Promise.all(
        unique.map(async (p) => {
          const { data: prof } = await this.sb!
            .from('profiles')
            .select('display_name, avatar_url')
            .eq('id', p.userId)
            .maybeSingle();
          const { data: rating, error: selErr } = await this.sb!
            .from('game_ratings_monthly')
            .select('elo, peak_elo, games_played, wins, podiums, streak')
            .eq('season_key', seasonKey)
            .eq('user_id', p.userId)
            .eq('game_id', gameId)
            .maybeSingle();
          if (selErr && /game_ratings_monthly|does not exist|schema cache/i.test(selErr.message)) {
            this.hasMonthlyTable = false;
            throw new Error('monthly_table_missing');
          }
          this.hasMonthlyTable = true;
          return {
            ...p,
            name: prof?.display_name ?? p.name,
            avatarUrl: prof?.avatar_url ?? p.avatarUrl ?? null,
            elo: rating?.elo ?? DEFAULT_ELO,
            peakElo: rating?.peak_elo ?? DEFAULT_ELO,
            gamesPlayed: rating?.games_played ?? 0,
            wins: rating?.wins ?? 0,
            podiums: rating?.podiums ?? 0,
            streak: rating?.streak ?? 0,
          };
        }),
      );

      const results = calculateMultiplayerElo(enriched).sort(
        (a, b) => a.placement - b.placement,
      );
      const byId = new Map(enriched.map((e) => [e.userId, e]));
      const nowIso = new Date().toISOString();

      await Promise.all(
        results.map(async (r) => {
          const prev = byId.get(r.userId)!;
          const won = r.placement === 1;
          const podium = r.placement <= Math.min(3, Math.ceil(results.length / 2));
          await this.sb!.from('game_ratings_monthly').upsert(
            {
              season_key: seasonKey,
              user_id: r.userId,
              game_id: gameId,
              elo: r.eloAfter,
              peak_elo: Math.max(prev.peakElo, r.eloAfter),
              games_played: prev.gamesPlayed + 1,
              wins: prev.wins + (won ? 1 : 0),
              podiums: prev.podiums + (podium ? 1 : 0),
              streak: won ? Math.max(0, prev.streak) + 1 : Math.min(0, prev.streak) - 1,
              updated_at: nowIso,
            },
            { onConflict: 'season_key,user_id,game_id' },
          );
        }),
      );
      return results;
    } catch {
      return [];
    }
  }

  /**
   * Records a completed Ranked multiplayer match for Monopoly, Battleship, or Harbor Race
   * using the same Sit-and-Go Pairwise ELO math as Poker.
   * Automatically deduplicates participants by userId and requires >= 2 distinct signed-in humans.
   */
  async recordMultiplayerElo(
    gameId: EloGameId,
    rawParticipants: Array<{
      userId: string;
      name: string;
      avatarUrl?: string | null;
      placement: number;
    }>,
    seasonKey: string = getCurrentSeasonKey(),
  ): Promise<EloResultEntry[]> {
    // Deduplicate by userId (prevents same Google account farming itself)
    const seen = new Set<string>();
    const unique = rawParticipants.filter((p) => {
      if (!p.userId || seen.has(p.userId)) return false;
      seen.add(p.userId);
      return true;
    });
    if (unique.length < 2) return [];

    if (!this.sb) {
      const data = this.readLocal();
      const enriched = unique.map((p) => {
        if (!data.profiles[p.userId]) {
          data.profiles[p.userId] = {
            userId: p.userId,
            displayName: p.name,
            avatarUrl: p.avatarUrl ?? null,
          };
        }
        const key = `${p.userId}:${gameId}`;
        const prev = data.ratings[key];
        return {
          ...p,
          name: data.profiles[p.userId].displayName,
          avatarUrl: data.profiles[p.userId].avatarUrl,
          elo: prev?.elo ?? DEFAULT_ELO,
          gamesPlayed: prev?.gamesPlayed ?? 0,
        };
      });

      const results = calculateMultiplayerElo(enriched).sort(
        (a, b) => a.placement - b.placement,
      );

      for (const r of results) {
        const key = `${r.userId}:${gameId}`;
        const prev = data.ratings[key];
        const won = r.placement === 1;
        data.ratings[key] = {
          userId: r.userId,
          displayName: r.name,
          avatarUrl: r.avatarUrl,
          gameId,
          elo: r.eloAfter,
          peakElo: Math.max(prev?.peakElo ?? DEFAULT_ELO, r.eloAfter),
          bestScore: prev?.bestScore ?? 0,
          gamesPlayed: (prev?.gamesPlayed ?? 0) + 1,
          wins: (prev?.wins ?? 0) + (won ? 1 : 0),
          streak: won ? Math.max(0, prev?.streak ?? 0) + 1 : Math.min(0, prev?.streak ?? 0) - 1,
        };
      }
      this.saveLocal(data);
      await this.recordMonthlyMultiplayerElo(gameId, unique, seasonKey);
      return results;
    }

    // Supabase Postgres persistence
    const enriched = await Promise.all(
      unique.map(async (p) => {
        await this.sb!.from('profiles').upsert(
          {
            id: p.userId,
            display_name: p.name,
            avatar_url: p.avatarUrl ?? null,
          },
          { onConflict: 'id', ignoreDuplicates: true },
        );
        const { data: prof } = await this.sb!
          .from('profiles')
          .select('display_name, avatar_url')
          .eq('id', p.userId)
          .maybeSingle();
        const { data: rating } = await this.sb!
          .from('game_ratings')
          .select('elo, peak_elo, games_played, wins, podiums, streak')
          .eq('user_id', p.userId)
          .eq('game_id', gameId)
          .maybeSingle();

        return {
          ...p,
          name: prof?.display_name ?? p.name,
          avatarUrl: prof?.avatar_url ?? p.avatarUrl ?? null,
          elo: rating?.elo ?? DEFAULT_ELO,
          peakElo: rating?.peak_elo ?? DEFAULT_ELO,
          gamesPlayed: rating?.games_played ?? 0,
          wins: rating?.wins ?? 0,
          podiums: rating?.podiums ?? 0,
          streak: rating?.streak ?? 0,
        };
      }),
    );

    const results = calculateMultiplayerElo(enriched).sort(
      (a, b) => a.placement - b.placement,
    );
    const byId = new Map(enriched.map((e) => [e.userId, e]));
    const nowIso = new Date().toISOString();

    await Promise.all(
      results.map(async (r) => {
        const prev = byId.get(r.userId)!;
        const won = r.placement === 1;
        const podium = r.placement <= Math.min(3, Math.ceil(results.length / 2));
        await this.sb!.from('game_ratings').upsert(
          {
            user_id: r.userId,
            game_id: gameId,
            elo: r.eloAfter,
            peak_elo: Math.max(prev.peakElo, r.eloAfter),
            games_played: prev.gamesPlayed + 1,
            wins: prev.wins + (won ? 1 : 0),
            podiums: prev.podiums + (podium ? 1 : 0),
            streak: won ? Math.max(0, prev.streak) + 1 : Math.min(0, prev.streak) - 1,
            updated_at: nowIso,
          },
          { onConflict: 'user_id,game_id' },
        );
      }),
    );

    await this.recordMonthlyMultiplayerElo(gameId, unique, seasonKey);
    return results;
  }

  /** Admin: list raw per-game ratings across all users (supports game filter & search). */
  async adminListRatings(
    filter: HallFilterId = 'all',
    search = '',
  ): Promise<
    Array<{
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      gameId: GameId;
      metricMode: 'elo' | 'score';
      elo: number;
      peakElo: number;
      bestScore: number;
      gamesPlayed: number;
      wins: number;
      streak: number;
      tier: RankTierId;
    }>
  > {
    const rows = await this.fetchAllRatings();
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => (filter === 'all' ? true : r.gameId === filter))
      .filter((r) =>
        !q
          ? true
          : r.displayName.toLowerCase().includes(q) ||
            r.userId.toLowerCase().includes(q),
      )
      .map((r) => {
        const solo = isSoloGame(r.gameId);
        return {
          userId: r.userId,
          displayName: r.displayName,
          avatarUrl: r.avatarUrl,
          gameId: r.gameId,
          metricMode: (solo ? 'score' : 'elo') as 'elo' | 'score',
          elo: r.elo,
          peakElo: r.peakElo,
          bestScore: r.bestScore,
          gamesPlayed: r.gamesPlayed,
          wins: r.wins,
          streak: r.streak,
          tier: solo
            ? soloScoreToTier(r.gameId as SoloGameId, r.bestScore)
            : getRankTier(r.elo).id,
        };
      })
      .sort((a, b) => {
        if (a.metricMode === 'score' && b.metricMode === 'score') {
          return b.bestScore - a.bestScore;
        }
        return b.elo - a.elo || b.bestScore - a.bestScore;
      });
  }

  /** Admin: update or reset a player's ELO / best score for a specific game. */
  async adminUpdateRating(
    userId: string,
    gameId: GameId,
    patch: { elo?: number; bestScore?: number; reset?: boolean },
  ): Promise<{ ok: boolean }> {
    const cleanUserId = userId.trim();
    if (!cleanUserId || !(ALL_GAMES as readonly string[]).includes(gameId)) {
      throw new Error('invalid_target');
    }

    const solo = isSoloGame(gameId);
    const nextElo = patch.reset
      ? DEFAULT_ELO
      : patch.elo !== undefined
        ? Math.max(100, Math.min(4000, Math.round(patch.elo)))
        : undefined;
    const nextBestScore = patch.reset
      ? 0
      : patch.bestScore !== undefined
        ? Math.max(
            0,
            Math.min(
              solo ? SOLO_MAX_SANE_SCORE[gameId as SoloGameId] : 2_000_000,
              Math.round(patch.bestScore),
            ),
          )
        : undefined;

    if (!this.sb) {
      const data = this.readLocal();
      const key = `${cleanUserId}:${gameId}`;
      const prev = data.ratings[key];
      if (prev) {
        if (patch.reset) {
          prev.elo = DEFAULT_ELO;
          prev.peakElo = DEFAULT_ELO;
          prev.bestScore = 0;
          prev.gamesPlayed = 0;
          prev.wins = 0;
          prev.streak = 0;
        } else {
          if (nextElo !== undefined) {
            prev.elo = nextElo;
            prev.peakElo = Math.max(prev.peakElo, nextElo);
          }
          if (nextBestScore !== undefined) {
            prev.bestScore = nextBestScore;
          }
        }
        this.saveLocal(data);
      }

      if (gameId === 'poker' && this.pokerFallbackPath && fs.existsSync(this.pokerFallbackPath)) {
        try {
          const pData = JSON.parse(fs.readFileSync(this.pokerFallbackPath, 'utf-8'));
          const p = pData?.profiles?.[cleanUserId];
          if (p) {
            if (patch.reset) {
              p.elo = DEFAULT_ELO;
              p.peakElo = DEFAULT_ELO;
              p.gamesPlayed = 0;
              p.wins = 0;
              p.podiums = 0;
              p.streak = 0;
              p.tier = getRankTier(DEFAULT_ELO).id;
            } else if (nextElo !== undefined) {
              p.elo = nextElo;
              p.peakElo = Math.max(p.peakElo ?? DEFAULT_ELO, nextElo);
              p.tier = getRankTier(nextElo).id;
            }
            fs.writeFileSync(this.pokerFallbackPath, JSON.stringify(pData, null, 2), 'utf-8');
          }
        } catch {
          /* ignore */
        }
      }
      return { ok: true };
    }

    const updateFields: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.reset) {
      updateFields.elo = DEFAULT_ELO;
      updateFields.peak_elo = DEFAULT_ELO;
      updateFields.games_played = 0;
      updateFields.wins = 0;
      updateFields.podiums = 0;
      updateFields.streak = 0;
      if (this.hasBestScoreColumn) updateFields.best_score = 0;
    } else {
      if (nextElo !== undefined) {
        updateFields.elo = nextElo;
        updateFields.peak_elo = nextElo;
      }
      if (nextBestScore !== undefined && this.hasBestScoreColumn) {
        updateFields.best_score = nextBestScore;
      }
    }

    const { error } = await this.sb
      .from('game_ratings')
      .update(updateFields)
      .eq('user_id', cleanUserId)
      .eq('game_id', gameId);
    if (error) throw new Error(error.message);
    return { ok: true };
  }

  /** Admin: permanently delete a player's rating record for a specific game (e.g. test data cleanup). */
  async adminDeleteRating(userId: string, gameId: GameId): Promise<{ ok: boolean }> {
    const cleanUserId = userId.trim();
    if (!cleanUserId || !(ALL_GAMES as readonly string[]).includes(gameId)) {
      throw new Error('invalid_target');
    }

    if (!this.sb) {
      const data = this.readLocal();
      delete data.ratings[`${cleanUserId}:${gameId}`];
      this.saveLocal(data);

      if (gameId === 'poker' && this.pokerFallbackPath && fs.existsSync(this.pokerFallbackPath)) {
        try {
          const pData = JSON.parse(fs.readFileSync(this.pokerFallbackPath, 'utf-8'));
          if (pData?.profiles?.[cleanUserId]) {
            delete pData.profiles[cleanUserId];
            fs.writeFileSync(this.pokerFallbackPath, JSON.stringify(pData, null, 2), 'utf-8');
          }
        } catch {
          /* ignore */
        }
      }
      return { ok: true };
    }

    const { error } = await this.sb
      .from('game_ratings')
      .delete()
      .eq('user_id', cleanUserId)
      .eq('game_id', gameId);
    if (error) throw new Error(error.message);
    return { ok: true };
  }
}
