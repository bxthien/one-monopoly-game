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

export interface MatchHistoryEntry {
  id: string;
  userId: string;
  gameId: GameId;
  metricMode: 'elo' | 'score';
  placement: number | null;
  playersCount: number;
  eloBefore: number | null;
  eloAfter: number | null;
  delta: number | null;
  score: number | null;
  createdAt: string;
}

export interface PlayerBadgeProgress {
  id: AchievementBadgeId;
  earned: boolean;
  current: number;
  target: number;
  unit: 'rank' | 'streak' | 'games' | 'winrate' | 'elo' | 'games_active';
}

export interface PlayerGameStat {
  gameId: GameId;
  metricMode: 'elo' | 'score';
  rank: number | null;
  elo: number;
  peakElo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  tier: RankTierId;
  monthlyRank: number | null;
  monthlyElo: number | null;
  monthlyBestScore: number | null;
  monthlyGames: number;
  monthlyWins: number;
}

export interface PlayerProfilePayload {
  profile: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    joinedAt: string | null;
  };
  isSelf: boolean;
  currentSeason: string;
  historyReady: boolean;
  overall: {
    rank: number | null;
    prestige: number;
    tier: RankTierId;
    totalGames: number;
    totalWins: number;
    winRate: number;
    bestStreak: number;
    gamesActive: number;
    badges: AchievementBadgeId[];
  };
  badgeProgress: PlayerBadgeProgress[];
  games: PlayerGameStat[];
  recentMatches: MatchHistoryEntry[];
}

export interface PlayerSearchSummary {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  rank: number | null;
  prestige: number;
  tier: RankTierId;
  gamesPlayed: number;
  wins: number;
  gamesActive: number;
}

interface LocalHallFile {
  profiles: Record<
    string,
    { userId: string; displayName: string; avatarUrl: string | null }
  >;
  ratings: Record<string, RawRatingRow>; // key = `${userId}:${gameId}`
  monthlyRatings: Record<string, RawRatingRow>; // key = `${seasonKey}:${userId}:${gameId}`
  history: MatchHistoryEntry[];
}

export class HallOfFameService {
  private hasBestScoreColumn = true;
  private hasMonthlyTable = true;
  private hasHistoryTable = true;

  constructor(
    private sb: SupabaseClient | null,
    private localFilePath: string,
    private pokerFallbackPath: string,
  ) {}

  private readLocal(): LocalHallFile {
    const out: LocalHallFile = { profiles: {}, ratings: {}, monthlyRatings: {}, history: [] };
    try {
      if (fs.existsSync(this.localFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.localFilePath, 'utf-8')) as Partial<LocalHallFile>;
        if (parsed?.profiles) out.profiles = parsed.profiles;
        if (parsed?.ratings) out.ratings = parsed.ratings;
        if (parsed?.monthlyRatings) out.monthlyRatings = parsed.monthlyRatings;
        if (Array.isArray(parsed?.history)) out.history = parsed.history;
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
      await this.appendMatchHistory([
        {
          userId: user.id,
          gameId,
          metricMode: 'score',
          placement: null,
          playersCount: 1,
          eloBefore: null,
          eloAfter: null,
          delta: null,
          score,
        },
      ]);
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

    await this.appendMatchHistory([
      {
        userId: user.id,
        gameId,
        metricMode: 'score',
        placement: null,
        playersCount: 1,
        eloBefore: null,
        eloAfter: null,
        delta: null,
        score,
      },
    ]);

    return {
      bestScore: nextBest,
      gamesPlayed,
      tier: soloScoreToTier(gameId, nextBest),
      isNewBest,
    };
  }

  /** Appends compact match history records for Profile timeline (resilient if migration 004 not yet run). */
  async appendMatchHistory(
    entries: Array<Omit<MatchHistoryEntry, 'id' | 'createdAt'>>,
  ): Promise<void> {
    if (!entries.length) return;
    const nowIso = new Date().toISOString();

    if (!this.sb) {
      const data = this.readLocal();
      for (const e of entries) {
        data.history.unshift({
          ...e,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: nowIso,
        });
      }
      data.history = data.history.slice(0, 500);
      this.saveLocal(data);
      return;
    }

    try {
      const { error } = await this.sb.from('match_history').insert(
        entries.map((e) => ({
          user_id: e.userId,
          game_id: e.gameId,
          metric_mode: e.metricMode,
          placement: e.placement,
          players_count: e.playersCount,
          elo_before: e.eloBefore,
          elo_after: e.eloAfter,
          delta: e.delta,
          score: e.score,
          created_at: nowIso,
        })),
      );
      if (error) {
        if (/match_history|does not exist|schema cache/i.test(error.message)) {
          this.hasHistoryTable = false;
        }
      } else {
        this.hasHistoryTable = true;
      }
    } catch {
      /* never fail gameplay on history write */
    }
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
      await this.appendMatchHistory(
        results.map((r) => ({
          userId: r.userId,
          gameId,
          metricMode: 'elo' as const,
          placement: r.placement,
          playersCount: results.length,
          eloBefore: r.eloBefore,
          eloAfter: r.eloAfter,
          delta: r.delta,
          score: null,
        })),
      );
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
    await this.appendMatchHistory(
      results.map((r) => ({
        userId: r.userId,
        gameId,
        metricMode: 'elo' as const,
        placement: r.placement,
        playersCount: results.length,
        eloBefore: r.eloBefore,
        eloAfter: r.eloAfter,
        delta: r.delta,
        score: null,
      })),
    );
    return results;
  }

  /** Search registered players (for viewing other people's profiles). Empty query returns Top active players. */
  async searchPlayers(query = '', limit = 16): Promise<PlayerSearchSummary[]> {
    const safeLimit = Math.max(1, Math.min(50, limit));
    const q = query.trim().toLowerCase();
    const overall = await this.getHallOfFame('all', 200, null, 'all');
    const byId = new Map(overall.entries.map((e) => [e.userId, e]));

    const allProfiles: Array<{ userId: string; displayName: string; avatarUrl: string | null }> = [];

    if (!this.sb) {
      const local = this.readLocal();
      for (const p of Object.values(local.profiles)) {
        allProfiles.push(p);
      }
    } else {
      let req = this.sb.from('profiles').select('id, display_name, avatar_url').limit(200);
      if (q) {
        req = req.ilike('display_name', `%${q}%`);
      }
      const { data } = await req;
      for (const row of data ?? []) {
        allProfiles.push({
          userId: row.id,
          displayName: row.display_name ?? 'Player',
          avatarUrl: row.avatar_url ?? null,
        });
      }
    }

    const seen = new Set<string>();
    const merged: PlayerSearchSummary[] = [];
    for (const p of allProfiles) {
      if (seen.has(p.userId)) continue;
      seen.add(p.userId);
      if (q && !p.displayName.toLowerCase().includes(q) && !p.userId.toLowerCase().includes(q)) {
        continue;
      }
      const entry = byId.get(p.userId);
      merged.push({
        userId: p.userId,
        displayName: entry?.displayName ?? p.displayName,
        avatarUrl: entry?.avatarUrl ?? p.avatarUrl,
        rank: entry?.rank ?? null,
        prestige: entry?.scoreValue ?? 0,
        tier: entry?.tier ?? getRankTier(DEFAULT_ELO).id,
        gamesPlayed: entry?.gamesPlayed ?? 0,
        wins: entry?.wins ?? 0,
        gamesActive: entry?.gamesActive ?? 0,
      });
    }

    return merged
      .sort((a, b) => b.prestige - a.prestige || b.gamesPlayed - a.gamesPlayed || a.displayName.localeCompare(b.displayName))
      .slice(0, safeLimit);
  }

  /** Fetch complete public profile for any player (self or another user) across all 8 games + recent match history. */
  async getPlayerProfile(
    targetUserId: string,
    viewerUserId?: string | null,
  ): Promise<PlayerProfilePayload | null> {
    const cleanId = targetUserId.trim();
    if (!cleanId) return null;

    let profile: { userId: string; displayName: string; avatarUrl: string | null; joinedAt: string | null } | null = null;
    if (!this.sb) {
      const local = this.readLocal();
      const p = local.profiles[cleanId];
      if (p) {
        profile = { ...p, joinedAt: null };
      }
    } else {
      const { data } = await this.sb
        .from('profiles')
        .select('id, display_name, avatar_url, created_at')
        .eq('id', cleanId)
        .maybeSingle();
      if (data) {
        profile = {
          userId: data.id,
          displayName: data.display_name ?? 'Player',
          avatarUrl: data.avatar_url ?? null,
          joinedAt: data.created_at ?? null,
        };
      }
    }

    if (!profile) return null;

    const currentSeason = getCurrentSeasonKey();
    const [allRows, monthlyRows, overallAll] = await Promise.all([
      this.fetchAllRatings(),
      this.fetchMonthlyRatings(currentSeason),
      this.getHallOfFame('all', 500, cleanId, 'all'),
    ]);

    const myAllRows = allRows.filter((r) => r.userId === cleanId);
    const myMonthRows = monthlyRows.filter((r) => r.userId === cleanId);
    const myAllByGame = new Map(myAllRows.map((r) => [r.gameId, r]));
    const myMonthByGame = new Map(myMonthRows.map((r) => [r.gameId, r]));

    // Compute per-game ranks
    const games: PlayerGameStat[] = ALL_GAMES.map((gameId) => {
      const solo = isSoloGame(gameId);
      const r = myAllByGame.get(gameId);
      const m = myMonthByGame.get(gameId);

      let rank: number | null = null;
      if (r && (r.gamesPlayed > 0 || r.bestScore > 0)) {
        const sortedAll = allRows
          .filter((x) => x.gameId === gameId)
          .sort((a, b) =>
            solo
              ? b.bestScore - a.bestScore || b.gamesPlayed - a.gamesPlayed
              : b.elo - a.elo || b.wins - a.wins,
          );
        const idx = sortedAll.findIndex((x) => x.userId === cleanId);
        if (idx >= 0) rank = idx + 1;
      }

      let monthlyRank: number | null = null;
      if (m && (m.gamesPlayed > 0 || m.bestScore > 0)) {
        const sortedM = monthlyRows
          .filter((x) => x.gameId === gameId)
          .sort((a, b) =>
            solo
              ? b.bestScore - a.bestScore || b.gamesPlayed - a.gamesPlayed
              : b.elo - a.elo || b.wins - a.wins,
          );
        const idx = sortedM.findIndex((x) => x.userId === cleanId);
        if (idx >= 0) monthlyRank = idx + 1;
      }

      const elo = r?.elo ?? DEFAULT_ELO;
      const bestScore = r?.bestScore ?? 0;
      const tier = solo ? soloScoreToTier(gameId, bestScore) : getRankTier(elo).id;

      return {
        gameId,
        metricMode: solo ? 'score' : 'elo',
        rank,
        elo,
        peakElo: r?.peakElo ?? DEFAULT_ELO,
        bestScore,
        gamesPlayed: r?.gamesPlayed ?? 0,
        wins: r?.wins ?? 0,
        streak: r?.streak ?? 0,
        tier,
        monthlyRank,
        monthlyElo: m ? m.elo : null,
        monthlyBestScore: m ? m.bestScore : null,
        monthlyGames: m?.gamesPlayed ?? 0,
        monthlyWins: m?.wins ?? 0,
      };
    });

    const overallMe = overallAll.me;
    const totalGames = myAllRows.reduce((s, r) => s + r.gamesPlayed, 0);
    const totalWins = myAllRows.reduce((s, r) => s + r.wins, 0);
    const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;
    const bestStreak = myAllRows.reduce((m, r) => Math.max(m, r.streak), 0);
    const maxPeakElo = myAllRows.reduce((m, r) => Math.max(m, r.peakElo), DEFAULT_ELO);
    const maxSoloRatio = myAllRows
      .filter((r) => isSoloGame(r.gameId))
      .reduce((m, r) => Math.max(m, r.bestScore / SOLO_HIGH_ROLLER_THRESHOLD[r.gameId as SoloGameId]), 0);
    const gamesActive = myAllRows.filter((r) => r.gamesPlayed > 0 || r.bestScore > 0).length;
    const hasAnyRank1 = overallMe?.rank === 1 || games.some((g) => g.rank === 1);

    const badges = overallMe?.badges ?? [];
    const earnedSet = new Set(badges);
    if (hasAnyRank1) earnedSet.add('champion');

    const badgeProgress: PlayerBadgeProgress[] = [
      {
        id: 'champion',
        earned: earnedSet.has('champion'),
        current: hasAnyRank1 ? 1 : 0,
        target: 1,
        unit: 'rank',
      },
      {
        id: 'hot_streak',
        earned: earnedSet.has('hot_streak') || bestStreak >= 3,
        current: Math.min(3, Math.max(0, bestStreak)),
        target: 3,
        unit: 'streak',
      },
      {
        id: 'veteran',
        earned: earnedSet.has('veteran') || totalGames >= 10,
        current: Math.min(10, totalGames),
        target: 10,
        unit: 'games',
      },
      {
        id: 'sharpshooter',
        earned: earnedSet.has('sharpshooter') || (totalGames >= 5 && winRate >= 60),
        current: totalGames >= 5 ? Math.min(60, winRate) : Math.round((totalGames / 5) * 30),
        target: 60,
        unit: 'winrate',
      },
      {
        id: 'high_roller',
        earned: earnedSet.has('high_roller') || maxPeakElo >= 1500 || maxSoloRatio >= 1,
        current:
          maxSoloRatio >= 1
            ? 1500
            : Math.min(1500, Math.max(maxPeakElo, Math.round(maxSoloRatio * 1500))),
        target: 1500,
        unit: 'elo',
      },
      {
        id: 'grand_admiral',
        earned: earnedSet.has('grand_admiral') || gamesActive >= 2,
        current: Math.min(2, gamesActive),
        target: 2,
        unit: 'games_active',
      },
    ];

    // Fetch recent match history (last 20 matches across all games)
    let recentMatches: MatchHistoryEntry[] = [];
    if (!this.sb) {
      const local = this.readLocal();
      recentMatches = local.history.filter((h) => h.userId === cleanId).slice(0, 20);
    } else {
      const { data: histRows, error: histErr } = await this.sb
        .from('match_history')
        .select('id, user_id, game_id, metric_mode, placement, players_count, elo_before, elo_after, delta, score, created_at')
        .eq('user_id', cleanId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (histErr) {
        if (/match_history|does not exist|schema cache/i.test(histErr.message)) {
          this.hasHistoryTable = false;
        }
      } else {
        this.hasHistoryTable = true;
        recentMatches = (histRows ?? []).map((row: any) => ({
          id: row.id,
          userId: row.user_id,
          gameId: row.game_id as GameId,
          metricMode: row.metric_mode as 'elo' | 'score',
          placement: row.placement ?? null,
          playersCount: row.players_count ?? 1,
          eloBefore: row.elo_before ?? null,
          eloAfter: row.elo_after ?? null,
          delta: row.delta ?? null,
          score: row.score ?? null,
          createdAt: row.created_at,
        }));
      }

      // Also merge recent Poker matches from poker_matches if not already duplicated
      if (recentMatches.length < 20) {
        const { data: pokerRows } = await this.sb
          .from('poker_matches')
          .select('id, players, created_at')
          .contains('participant_ids', [cleanId])
          .order('created_at', { ascending: false })
          .limit(10);
        for (const pm of pokerRows ?? []) {
          const players = Array.isArray(pm.players) ? pm.players : [];
          const mine = players.find((p: any) => p?.userId === cleanId);
          if (!mine) continue;
          const dup = recentMatches.some(
            (m) =>
              m.gameId === 'poker' &&
              Math.abs(new Date(m.createdAt).getTime() - new Date(pm.created_at).getTime()) < 5000,
          );
          if (!dup) {
            recentMatches.push({
              id: `poker-${pm.id}`,
              userId: cleanId,
              gameId: 'poker',
              metricMode: 'elo',
              placement: mine.placement ?? null,
              playersCount: players.length || 2,
              eloBefore: mine.eloBefore ?? null,
              eloAfter: mine.eloAfter ?? null,
              delta: mine.delta ?? null,
              score: null,
              createdAt: pm.created_at,
            });
          }
        }
        recentMatches.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        recentMatches = recentMatches.slice(0, 20);
      }
    }

    return {
      profile,
      isSelf: Boolean(viewerUserId && viewerUserId === cleanId),
      currentSeason,
      historyReady: !this.sb || this.hasHistoryTable,
      overall: {
        rank: overallMe?.rank ?? null,
        prestige: overallMe?.scoreValue ?? 0,
        tier: overallMe?.tier ?? getRankTier(DEFAULT_ELO).id,
        totalGames,
        totalWins,
        winRate,
        bestStreak,
        gamesActive,
        badges: Array.from(earnedSet),
      },
      badgeProgress,
      games,
      recentMatches,
    };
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
