import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_ELO,
  calculateMultiplayerElo,
  getRankTier,
  type EloResultEntry,
  type RankTierId,
} from '@one-games/poker-shared';
import type { VerifiedUser } from '../auth/supabaseAuth.js';

export interface PlayerRatingSummary {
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

export interface PokerMatchRecord {
  id: string;
  roomCode: string;
  handsPlayed: number;
  startingStack: number;
  players: EloResultEntry[];
  createdAt: string;
}

export interface LeaderboardPayload {
  storage: 'supabase' | 'local';
  entries: PlayerRatingSummary[];
  me: PlayerRatingSummary | null;
}

export interface RecordMatchInput {
  roomCode: string;
  handsPlayed: number;
  startingStack: number;
  participants: Array<{
    userId: string;
    name: string;
    avatarUrl?: string | null;
    placement: number;
  }>;
}

export interface PokerEloStore {
  readonly mode: 'supabase' | 'local';
  ensureProfile(user: VerifiedUser): Promise<PlayerRatingSummary>;
  updateDisplayName(userId: string, displayName: string): Promise<PlayerRatingSummary | null>;
  getRating(userId: string): Promise<PlayerRatingSummary | null>;
  recordRankedMatch(input: RecordMatchInput): Promise<EloResultEntry[]>;
  getLeaderboard(limit?: number, viewerUserId?: string | null): Promise<LeaderboardPayload>;
  getPlayerHistory(userId: string, limit?: number): Promise<PokerMatchRecord[]>;
}

const GAME_ID = 'poker';

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned.length >= 2 ? cleaned : '';
}

function toSummary(row: {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  podiums: number;
  streak: number;
  rank?: number;
}): PlayerRatingSummary {
  return {
    ...row,
    tier: getRankTier(row.elo).id,
  };
}

// ============================================================================
// 1. Supabase Postgres Store (Production)
// ============================================================================
class SupabasePokerEloStore implements PokerEloStore {
  readonly mode = 'supabase' as const;

  constructor(private sb: SupabaseClient) {}

  async ensureProfile(user: VerifiedUser): Promise<PlayerRatingSummary> {
    const { data: existingProfile } = await this.sb
      .from('profiles')
      .select('id, display_name, avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    let displayName = existingProfile?.display_name ?? user.displayName;
    let avatarUrl = existingProfile?.avatar_url ?? user.avatarUrl;

    if (!existingProfile) {
      await this.sb.from('profiles').upsert(
        {
          id: user.id,
          display_name: user.displayName,
          avatar_url: user.avatarUrl,
        },
        { onConflict: 'id' },
      );
      displayName = user.displayName;
      avatarUrl = user.avatarUrl;
    } else if (!existingProfile.avatar_url && user.avatarUrl) {
      await this.sb
        .from('profiles')
        .update({ avatar_url: user.avatarUrl, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      avatarUrl = user.avatarUrl;
    }

    const { data: existingRating } = await this.sb
      .from('game_ratings')
      .select('elo, peak_elo, games_played, wins, podiums, streak')
      .eq('user_id', user.id)
      .eq('game_id', GAME_ID)
      .maybeSingle();

    if (!existingRating) {
      await this.sb.from('game_ratings').upsert(
        {
          user_id: user.id,
          game_id: GAME_ID,
          elo: DEFAULT_ELO,
          peak_elo: DEFAULT_ELO,
          games_played: 0,
          wins: 0,
          podiums: 0,
          streak: 0,
        },
        { onConflict: 'user_id,game_id' },
      );
      return toSummary({
        userId: user.id,
        displayName,
        avatarUrl,
        elo: DEFAULT_ELO,
        peakElo: DEFAULT_ELO,
        gamesPlayed: 0,
        wins: 0,
        podiums: 0,
        streak: 0,
      });
    }

    return toSummary({
      userId: user.id,
      displayName,
      avatarUrl,
      elo: existingRating.elo,
      peakElo: existingRating.peak_elo,
      gamesPlayed: existingRating.games_played,
      wins: existingRating.wins,
      podiums: existingRating.podiums,
      streak: existingRating.streak,
    });
  }

  async updateDisplayName(userId: string, rawName: string): Promise<PlayerRatingSummary | null> {
    const displayName = sanitizeDisplayName(rawName);
    if (!displayName) throw new Error('invalid_name');

    const { error } = await this.sb
      .from('profiles')
      .update({ display_name: displayName, updated_at: new Date().toISOString() })
      .eq('id', userId);
    if (error) throw new Error(error.message);

    return this.getRating(userId);
  }

  async getRating(userId: string): Promise<PlayerRatingSummary | null> {
    const { data: profile } = await this.sb
      .from('profiles')
      .select('id, display_name, avatar_url')
      .eq('id', userId)
      .maybeSingle();
    if (!profile) return null;

    const { data: rating } = await this.sb
      .from('game_ratings')
      .select('elo, peak_elo, games_played, wins, podiums, streak')
      .eq('user_id', userId)
      .eq('game_id', GAME_ID)
      .maybeSingle();

    return toSummary({
      userId: profile.id,
      displayName: profile.display_name,
      avatarUrl: profile.avatar_url ?? null,
      elo: rating?.elo ?? DEFAULT_ELO,
      peakElo: rating?.peak_elo ?? DEFAULT_ELO,
      gamesPlayed: rating?.games_played ?? 0,
      wins: rating?.wins ?? 0,
      podiums: rating?.podiums ?? 0,
      streak: rating?.streak ?? 0,
    });
  }

  async recordRankedMatch(input: RecordMatchInput): Promise<EloResultEntry[]> {
    if (input.participants.length < 2) return [];

    // Ensure every participant exists and fetch latest persisted ratings
    const enriched = await Promise.all(
      input.participants.map(async (p) => {
        const current = await this.ensureProfile({
          id: p.userId,
          email: null,
          displayName: p.name,
          avatarUrl: p.avatarUrl ?? null,
        });
        return {
          ...p,
          name: current.displayName,
          avatarUrl: current.avatarUrl,
          elo: current.elo,
          gamesPlayed: current.gamesPlayed,
          peakElo: current.peakElo,
          wins: current.wins,
          podiums: current.podiums,
          streak: current.streak,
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
        await this.sb.from('game_ratings').upsert(
          {
            user_id: r.userId,
            game_id: GAME_ID,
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

    await this.sb.from('poker_matches').insert({
      room_code: input.roomCode,
      hands_played: input.handsPlayed,
      starting_stack: input.startingStack,
      players: results,
      participant_ids: results.map((r) => r.userId),
    });

    return results;
  }

  async getLeaderboard(limit = 50, viewerUserId?: string | null): Promise<LeaderboardPayload> {
    const safeLimit = Math.max(1, Math.min(100, limit));
    const { data: rows } = await this.sb
      .from('game_ratings')
      .select(
        'user_id, elo, peak_elo, games_played, wins, podiums, streak, profiles!inner(display_name, avatar_url)',
      )
      .eq('game_id', GAME_ID)
      .gt('games_played', 0)
      .order('elo', { ascending: false })
      .order('wins', { ascending: false })
      .limit(safeLimit);

    const entries: PlayerRatingSummary[] = (rows ?? []).map((row: any, idx: number) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return toSummary({
        userId: row.user_id,
        displayName: prof?.display_name ?? 'Player',
        avatarUrl: prof?.avatar_url ?? null,
        elo: row.elo,
        peakElo: row.peak_elo,
        gamesPlayed: row.games_played,
        wins: row.wins,
        podiums: row.podiums,
        streak: row.streak,
        rank: idx + 1,
      });
    });

    let me: PlayerRatingSummary | null = null;
    if (viewerUserId) {
      me = entries.find((e) => e.userId === viewerUserId) ?? (await this.getRating(viewerUserId));
      if (me && me.rank === undefined && me.gamesPlayed > 0) {
        const { count } = await this.sb
          .from('game_ratings')
          .select('user_id', { count: 'exact', head: true })
          .eq('game_id', GAME_ID)
          .gt('games_played', 0)
          .gt('elo', me.elo);
        me = { ...me, rank: (count ?? 0) + 1 };
      }
    }

    return { storage: 'supabase', entries, me };
  }

  async getPlayerHistory(userId: string, limit = 20): Promise<PokerMatchRecord[]> {
    const safeLimit = Math.max(1, Math.min(50, limit));
    const { data } = await this.sb
      .from('poker_matches')
      .select('id, room_code, hands_played, starting_stack, players, created_at')
      .contains('participant_ids', [userId])
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    return (data ?? []).map((row: any) => ({
      id: row.id,
      roomCode: row.room_code,
      handsPlayed: row.hands_played,
      startingStack: row.starting_stack,
      players: Array.isArray(row.players) ? row.players : [],
      createdAt: row.created_at,
    }));
  }
}

// ============================================================================
// 2. Local JSON Fallback Store (Dev / Test when SUPABASE_* env vars are unset)
// ============================================================================
interface LocalStoreData {
  profiles: Record<string, PlayerRatingSummary>;
  matches: PokerMatchRecord[];
}

class LocalFilePokerEloStore implements PokerEloStore {
  readonly mode = 'local' as const;
  private data: LocalStoreData = { profiles: {}, matches: [] };

  constructor(private filePath: string) {
    this.load();
  }

  private load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as LocalStoreData;
        if (parsed && typeof parsed === 'object') {
          this.data = {
            profiles: parsed.profiles ?? {},
            matches: Array.isArray(parsed.matches) ? parsed.matches : [],
          };
        }
      }
    } catch {
      this.data = { profiles: {}, matches: [] };
    }
  }

  private save() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch {
      /* ignore write errors in restricted environments */
    }
  }

  async ensureProfile(user: VerifiedUser): Promise<PlayerRatingSummary> {
    const existing = this.data.profiles[user.id];
    if (existing) {
      if (!existing.avatarUrl && user.avatarUrl) {
        existing.avatarUrl = user.avatarUrl;
        this.save();
      }
      return { ...existing };
    }
    const created = toSummary({
      userId: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      elo: DEFAULT_ELO,
      peakElo: DEFAULT_ELO,
      gamesPlayed: 0,
      wins: 0,
      podiums: 0,
      streak: 0,
    });
    this.data.profiles[user.id] = created;
    this.save();
    return { ...created };
  }

  async updateDisplayName(userId: string, rawName: string): Promise<PlayerRatingSummary | null> {
    const displayName = sanitizeDisplayName(rawName);
    if (!displayName) throw new Error('invalid_name');
    const existing = this.data.profiles[userId];
    if (!existing) return null;
    existing.displayName = displayName;
    this.save();
    return { ...existing };
  }

  async getRating(userId: string): Promise<PlayerRatingSummary | null> {
    const p = this.data.profiles[userId];
    return p ? { ...p } : null;
  }

  async recordRankedMatch(input: RecordMatchInput): Promise<EloResultEntry[]> {
    if (input.participants.length < 2) return [];
    const enriched = await Promise.all(
      input.participants.map(async (p) => {
        const current = await this.ensureProfile({
          id: p.userId,
          email: null,
          displayName: p.name,
          avatarUrl: p.avatarUrl ?? null,
        });
        return {
          ...p,
          name: current.displayName,
          avatarUrl: current.avatarUrl,
          elo: current.elo,
          gamesPlayed: current.gamesPlayed,
        };
      }),
    );

    const results = calculateMultiplayerElo(enriched).sort(
      (a, b) => a.placement - b.placement,
    );

    for (const r of results) {
      const prev = this.data.profiles[r.userId];
      if (!prev) continue;
      const won = r.placement === 1;
      const podium = r.placement <= Math.min(3, Math.ceil(results.length / 2));
      prev.elo = r.eloAfter;
      prev.peakElo = Math.max(prev.peakElo, r.eloAfter);
      prev.gamesPlayed += 1;
      prev.wins += won ? 1 : 0;
      prev.podiums += podium ? 1 : 0;
      prev.streak = won ? Math.max(0, prev.streak) + 1 : Math.min(0, prev.streak) - 1;
      prev.tier = r.tierAfter;
    }

    this.data.matches.unshift({
      id: randomUUID(),
      roomCode: input.roomCode,
      handsPlayed: input.handsPlayed,
      startingStack: input.startingStack,
      players: results,
      createdAt: new Date().toISOString(),
    });
    if (this.data.matches.length > 200) {
      this.data.matches.length = 200;
    }
    this.save();
    return results;
  }

  async getLeaderboard(limit = 50, viewerUserId?: string | null): Promise<LeaderboardPayload> {
    const sorted = Object.values(this.data.profiles)
      .filter((p) => p.gamesPlayed > 0)
      .sort((a, b) => b.elo - a.elo || b.wins - a.wins)
      .map((p, idx) => ({ ...p, rank: idx + 1 }));

    const entries = sorted.slice(0, Math.max(1, Math.min(100, limit)));
    let me: PlayerRatingSummary | null = null;
    if (viewerUserId) {
      me =
        sorted.find((p) => p.userId === viewerUserId) ??
        (this.data.profiles[viewerUserId] ? { ...this.data.profiles[viewerUserId] } : null);
    }
    return { storage: 'local', entries, me };
  }

  async getPlayerHistory(userId: string, limit = 20): Promise<PokerMatchRecord[]> {
    return this.data.matches
      .filter((m) => m.players.some((p) => p.userId === userId))
      .slice(0, Math.max(1, Math.min(50, limit)));
  }
}

export function createPokerEloStore(
  supabaseClient: SupabaseClient | null,
  localFallbackPath: string,
): PokerEloStore {
  if (supabaseClient) {
    return new SupabasePokerEloStore(supabaseClient);
  }
  return new LocalFilePokerEloStore(localFallbackPath);
}
