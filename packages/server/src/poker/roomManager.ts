import { randomInt, randomUUID } from 'node:crypto';
import {
  defaults,
  personalities,
  createTable,
  startHand,
  applyAction,
  advanceStreet,
  botAction,
  sanitizeStateForSeat,
  getLegalActions,
  getRankedEligibility,
  type TableOptions,
  type PokerState,
  type BotPersonality,
  type PokerAction,
  type EloResultEntry,
  type RankTierId,
} from '@one-games/poker-shared';
import type { Namespace } from 'socket.io';
import type { PokerEloStore } from './eloStore.js';

export interface MemberAuthInfo {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  elo: number;
  tier: RankTierId;
}

interface Member {
  name: string;
  bot: BotPersonality | null;
  token: string;
  socket: string | null;
  ready: boolean;
  lastReaction: number;
  lastChat: number;
  lastThrow: number;
  grace?: NodeJS.Timeout;
  userId: string | null;
  avatarUrl: string | null;
  elo: number | null;
  tier: RankTierId | null;
  eliminatedAtHand: number | null;
  forfeited: boolean;
}

export interface PokerChatEntry {
  id: string;
  seat: number;
  name: string;
  text: string;
  at: number;
}

const ALLOWED_REACTIONS = [
  '👏',
  '🕶️',
  '🔥',
  '😅',
  '🥂',
  '😂',
  '💀',
  '🤑',
  '😈',
  '🙏',
] as const;

const ALLOWED_THROWS = [
  'tomato',
  'hammer',
  'bow',
  'bomb',
  'egg',
  'rose',
] as const;

interface Room {
  code: string;
  host: string;
  members: Member[];
  options: TableOptions;
  state: PokerState | null;
  timer?: NodeJS.Timeout;
  deadline: number;
  rankedMatch: boolean;
  eloSettled: boolean;
  eloSummary: EloResultEntry[] | null;
  chatLog: PokerChatEntry[];
}

const options = (o: Partial<TableOptions> = {}): TableOptions => {
  const allowed = (x: unknown, values: number[], fallback: number) =>
    typeof x === 'number' && values.includes(x) ? x : fallback;
  return {
    stack: allowed(o.stack, [1000, 2500, 5000, 10000], defaults.stack),
    blind: allowed(o.blind, [20, 50, 100], defaults.blind),
    escalation: allowed(o.escalation, [0, 5, 10], 0),
    timer: allowed(o.timer, [0, 15, 25, 45], 25),
    seats: allowed(o.seats, [2, 3, 4, 5, 6], 6),
    rebuy: o.rebuy === true,
  };
};

export class PokerRooms {
  rooms = new Map<string, Room>();

  constructor(
    private ns: Namespace,
    private eloStore?: PokerEloStore,
    private onMonthlyElo?: (
      participants: Array<{
        userId: string;
        name: string;
        avatarUrl?: string | null;
        placement: number;
      }>,
    ) => Promise<unknown>,
    private onMatchHistory?: (results: EloResultEntry[]) => Promise<unknown>,
  ) {}

  member(
    name: unknown,
    id: string | null,
    bot: BotPersonality | null = null,
    auth: MemberAuthInfo | null = null,
  ): Member {
    const resolvedName =
      auth?.displayName ||
      String(name ?? 'Guest')
        .trim()
        .slice(0, 20) ||
      'Guest';
    return {
      name: resolvedName,
      bot,
      token: randomUUID(),
      socket: id,
      ready: !!bot,
      lastReaction: 0,
      lastChat: 0,
      lastThrow: 0,
      userId: bot ? null : (auth?.userId ?? null),
      avatarUrl: bot ? null : (auth?.avatarUrl ?? null),
      elo: bot ? null : (auth?.elo ?? null),
      tier: bot ? null : (auth?.tier ?? null),
      eliminatedAtHand: null,
      forfeited: false,
    };
  }

  create(
    id: string,
    name: unknown,
    opts: Partial<TableOptions>,
    auth: MemberAuthInfo | null = null,
  ) {
    let code: string;
    do {
      code = Array.from({ length: 6 }, () =>
        String.fromCharCode(65 + randomInt(26)),
      ).join('');
    } while (this.rooms.has(code));
    const m = this.member(name, id, null, auth);
    m.ready = true;
    const r: Room = {
      code,
      host: m.token,
      members: [m],
      options: options(opts),
      state: null,
      deadline: 0,
      rankedMatch: false,
      eloSettled: false,
      eloSummary: null,
      chatLog: [],
    };
    this.rooms.set(code, r);
    return r;
  }

  join(
    code: string,
    id: string,
    name: unknown,
    token?: string,
    auth: MemberAuthInfo | null = null,
  ) {
    const r = this.rooms.get(code);
    if (!r) throw Error('room');
    const old = token
      ? r.members.find((m) => m.token === token && !m.bot)
      : null;
    if (token && !old) throw Error('expired');
    if (old) {
      clearTimeout(old.grace);
      old.grace = undefined;
      old.socket = id;
      if (auth && (!old.userId || old.userId === auth.userId)) {
        old.userId = auth.userId;
        old.name = auth.displayName;
        old.avatarUrl = auth.avatarUrl;
        old.elo = auth.elo;
        old.tier = auth.tier;
      }
      if (r.chatLog.length > 0) {
        this.ns.to(id).emit('chat:history', r.chatLog);
      }
      return r;
    }
    if (r.state || r.members.length >= r.options.seats) throw Error('full');
    if (auth && r.members.some((m) => m.userId === auth.userId)) {
      throw Error('duplicate_account');
    }
    r.members.push(this.member(name, id, null, auth));
    if (r.chatLog.length > 0) {
      this.ns.to(id).emit('chat:history', r.chatLog);
    }
    return r;
  }

  identify(r: Room, socketId: string, auth: MemberAuthInfo | null) {
    const m = r.members.find((p) => p.socket === socketId && !p.bot);
    if (!m || !auth) return;
    const duplicate = r.members.some(
      (p) => p !== m && !p.bot && p.userId && p.userId === auth.userId,
    );
    if (duplicate) return;
    m.userId = auth.userId;
    m.name = auth.displayName;
    m.avatarUrl = auth.avatarUrl;
    m.elo = auth.elo;
    m.tier = auth.tier;
    this.publish(r);
  }

  private currentEligibility(r: Room) {
    const signedInHumans = r.members.filter((m) => !m.bot && !!m.userId).length;
    return getRankedEligibility(r.options, signedInHumans);
  }

  publish(r: Room) {
    const elig = this.currentEligibility(r);
    const ranked = r.state ? r.rankedMatch : elig.ranked;
    const rankedReason = r.state ? (r.rankedMatch ? 'ok' : elig.reason) : elig.reason;

    r.members.forEach((p, i) => {
      if (p.socket)
        this.ns.to(p.socket).emit('table', {
          code: r.code,
          options: r.options,
          seat: i,
          host: r.host === p.token,
          deadline: r.deadline,
          ranked,
          rankedReason,
          eloSummary: r.eloSummary,
          members: r.members.map((m) => ({
            name: m.name,
            bot: m.bot,
            ready: m.ready,
            connected: !!m.socket,
            userId: m.userId,
            avatarUrl: m.avatarUrl,
            elo: m.elo,
            tier: m.tier,
          })),
          state: r.state ? sanitizeStateForSeat(r.state, i) : null,
        });
    });
  }

  private persistRankedSettlement(
    r: Room,
    s: PokerState,
    mode: 'elimination' | 'cashout',
  ): boolean {
    if (!r.rankedMatch || r.eloSettled || r.options.rebuy || !this.eloStore) return false;

    const seenUsers = new Set<string>();
    const authParticipants = r.members
      .map((m, idx) => ({
        member: m,
        seat: s.seats[idx],
      }))
      .filter((entry) => {
        if (!entry.member.userId || entry.member.bot || !entry.seat) return false;
        if (seenUsers.has(entry.member.userId)) return false;
        seenUsers.add(entry.member.userId);
        return true;
      });

    if (authParticipants.length < 2) return false;

    r.eloSettled = true;

    const rankedOrder = [...authParticipants].sort((a, b) => {
      if (mode === 'cashout') {
        if (b.seat.chips !== a.seat.chips) return b.seat.chips - a.seat.chips;
      } else {
        const aAlive = a.seat.chips > 0 ? 1 : 0;
        const bAlive = b.seat.chips > 0 ? 1 : 0;
        if (aAlive !== bAlive) return bAlive - aAlive;
        if (aAlive && bAlive && b.seat.chips !== a.seat.chips) {
          return b.seat.chips - a.seat.chips;
        }
      }
      const aHand = a.member.forfeited ? -1 : (a.member.eliminatedAtHand ?? 0);
      const bHand = b.member.forfeited ? -1 : (b.member.eliminatedAtHand ?? 0);
      return bHand - aHand;
    });

    let currentPlacement = 1;
    const participants = rankedOrder.map((entry, idx) => {
      if (idx > 0) {
        const prev = rankedOrder[idx - 1];
        const diff =
          mode === 'cashout'
            ? prev.seat.chips !== entry.seat.chips ||
              (prev.member.forfeited ? -1 : (prev.member.eliminatedAtHand ?? 0)) !==
                (entry.member.forfeited ? -1 : (entry.member.eliminatedAtHand ?? 0))
            : (prev.seat.chips > 0) !== (entry.seat.chips > 0) ||
              (prev.seat.chips > 0 && prev.seat.chips !== entry.seat.chips) ||
              (prev.member.forfeited ? -1 : (prev.member.eliminatedAtHand ?? 0)) !==
                (entry.member.forfeited ? -1 : (entry.member.eliminatedAtHand ?? 0));
        if (diff) currentPlacement = idx + 1;
      }
      return {
        userId: entry.member.userId!,
        name: entry.member.name,
        avatarUrl: entry.member.avatarUrl,
        placement: currentPlacement,
      };
    });

    void this.onMonthlyElo?.(participants).catch(() => {
      /* keep table playable even if monthly persistence fails transiently */
    });

    void this.eloStore
      .recordRankedMatch({
        roomCode: r.code,
        handsPlayed: s.hand,
        startingStack: r.options.stack,
        participants,
      })
      .then((results) => {
        r.eloSummary = results;
        for (const res of results) {
          const m = r.members.find((p) => p.userId === res.userId);
          if (m) {
            m.elo = res.eloAfter;
            m.tier = res.tierAfter;
          }
        }
        void this.onMatchHistory?.(results).catch(() => {});
        this.publish(r);
      })
      .catch(() => {
        /* keep table playable even if persistence fails transiently */
      });

    return true;
  }

  private settleRankedTableIfComplete(r: Room, s: PokerState) {
    if (s.phase !== 'showdown') return;

    // Record bust hand for every newly eliminated player
    s.seats.forEach((seat, idx) => {
      const m = r.members[idx];
      if (!m) return;
      if (seat.chips <= 0 && m.eliminatedAtHand === null) {
        m.eliminatedAtHand = s.hand;
      }
    });

    if (!r.rankedMatch || r.eloSettled || r.options.rebuy || !this.eloStore) return;
    const survivors = s.seats.filter((seat) => seat.chips > 0);
    const aliveAuthHumans = r.members.filter(
      (m, idx) => !m.bot && !!m.userId && (s.seats[idx]?.chips ?? 0) > 0,
    );

    // Settle when only 1 seat survives overall OR <= 1 authenticated human still has chips (even if bots remain)
    if (survivors.length > 1 && aliveAuthHumans.length > 1) return;

    this.persistRankedSettlement(r, s, 'elimination');
  }

  advance(r: Room, s: PokerState) {
    clearTimeout(r.timer);
    r.state = s;
    r.deadline = 0;
    if (s.phase !== 'showdown') {
      const bot = s.seats[s.actor]?.bot,
        delay = s.allInRunout
          ? 1250
          : bot
            ? 750 + randomInt(851)
            : r.options.timer * 1000;
      if (delay) {
        r.deadline = Date.now() + delay;
        r.timer = setTimeout(() => {
          const next = s.allInRunout
            ? advanceStreet(s)
            : applyAction(
                s,
                s.actor,
                bot
                  ? botAction(s)
                  : {
                      type: getLegalActions(s, s.actor).owed ? 'fold' : 'check',
                    },
              );
          this.advance(r, next);
        }, delay);
      }
    } else {
      this.settleRankedTableIfComplete(r, s);
    }
    this.publish(r);
  }

  command(r: Room, id: string, cmd: string, data: any) {
    const i = r.members.findIndex((m) => m.socket === id);
    if (i < 0) throw Error('seat');
    const m = r.members[i],
      host = m.token === r.host;
    if (cmd === 'reaction') {
      const now = Date.now();
      if (
        typeof data !== 'string' ||
        !(ALLOWED_REACTIONS as readonly string[]).includes(data) ||
        now - m.lastReaction < 100
      )
        return;
      m.lastReaction = now;
      const payload = { id: randomUUID(), seat: i, text: data, at: now };
      r.members.forEach((p) => {
        if (p.socket) this.ns.to(p.socket).emit('reaction', payload);
      });
      return;
    }
    if (cmd === 'chat') {
      const now = Date.now();
      if (typeof data !== 'string' || now - m.lastChat < 300) return;
      const text = data
        .replace(/[\p{Cc}\p{Bidi_Control}]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);
      if (!text) return;
      m.lastChat = now;
      const entry: PokerChatEntry = {
        id: randomUUID(),
        seat: i,
        name: m.name,
        text,
        at: now,
      };
      r.chatLog.push(entry);
      if (r.chatLog.length > 50) r.chatLog.splice(0, r.chatLog.length - 50);
      r.members.forEach((p) => {
        if (p.socket) this.ns.to(p.socket).emit('chat', entry);
      });
      return;
    }
    if (cmd === 'throw') {
      const now = Date.now();
      const to =
        data && typeof data === 'object' && typeof data.to === 'number'
          ? Math.trunc(data.to)
          : -1;
      const item =
        data && typeof data === 'object' && typeof data.item === 'string'
          ? data.item
          : '';
      if (
        to < 0 ||
        to >= r.members.length ||
        to === i ||
        !(ALLOWED_THROWS as readonly string[]).includes(item) ||
        now - m.lastThrow < 150
      )
        return;
      m.lastThrow = now;
      const payload = { id: randomUUID(), from: i, to, item, at: now };
      r.members.forEach((p) => {
        if (p.socket) this.ns.to(p.socket).emit('throw', payload);
      });
      return;
    }
    if (cmd === 'action' && r.state) {
      this.advance(r, applyAction(r.state, i, data as PokerAction));
      return;
    }
    if (cmd === 'ready' && !r.state) {
      m.ready = !m.ready;
      this.publish(r);
      return;
    }
    if (!host) throw Error('host');
    if (cmd === 'lobby' && r.state?.phase === 'showdown') {
      clearTimeout(r.timer);
      r.state = null;
      r.deadline = 0;
      r.rankedMatch = false;
      r.eloSettled = false;
      r.eloSummary = null;
      r.members.forEach((p) => {
        p.eliminatedAtHand = null;
        p.forfeited = false;
      });
    } else if (cmd === 'next' && r.state?.phase === 'showdown') {
      if (r.eloSettled) throw Error('unavailable');
      this.advance(r, startHand(r.state, randomInt));
      return;
    } else if (
      cmd === 'finish' &&
      r.state?.phase === 'showdown' &&
      r.rankedMatch &&
      !r.eloSettled &&
      !r.options.rebuy &&
      r.state.hand >= 3
    ) {
      clearTimeout(r.timer);
      r.deadline = 0;
      if (!this.persistRankedSettlement(r, r.state, 'cashout')) {
        throw Error('unavailable');
      }
      return;
    } else if (
      !r.state &&
      cmd === 'bot' &&
      personalities.includes(data) &&
      r.members.length < r.options.seats
    )
      r.members.push(this.member(data, null, data));
    else if (!r.state && cmd === 'remove' && r.members[data]?.bot)
      r.members.splice(data, 1);
    else if (
      !r.state &&
      cmd === 'start' &&
      r.members.length >= 2 &&
      r.members.every((p) => p.ready)
    ) {
      const elig = this.currentEligibility(r);
      r.rankedMatch = elig.ranked;
      r.eloSettled = false;
      r.eloSummary = null;
      r.members.forEach((p) => {
        p.eliminatedAtHand = null;
        p.forfeited = false;
      });
      this.advance(r, startHand(createTable(r.members, r.options), randomInt));
      return;
    } else throw Error('unavailable');
    this.publish(r);
  }

  disconnect(r: Room, id: string, immediate = false) {
    const m = r.members.find((p) => p.socket === id);
    if (!m) return;
    m.socket = null;
    const expire = () => {
      if (
        !r.members.some((p) => p.socket) &&
        !r.members.some((p) => p !== m && !p.bot && p.grace)
      ) {
        this.dispose(r);
        return;
      }
      const idx = r.members.indexOf(m);
      if (idx < 0) return;
      if (m.token === r.host)
        r.host =
          (
            r.members.find((p) => p.socket) ??
            r.members.find((p) => p !== m && !p.bot)
          )?.token ?? '';
      if (r.state) {
        m.bot = 'professor';
        m.ready = true;
        // Preserve userId & mark forfeited so leaving mid-ranked table cannot dodge ELO loss
        if (m.userId && m.eliminatedAtHand === null) {
          m.forfeited = true;
          m.eliminatedAtHand = r.state.hand;
        }
        r.state.seats[idx].bot = m.bot;
        if (r.state.actor === idx) this.advance(r, r.state);
      } else r.members.splice(idx, 1);
      m.grace = undefined;
      this.publish(r);
    };
    if (immediate) expire();
    else m.grace = setTimeout(expire, 60_000);
    this.publish(r);
  }

  dispose(r: Room) {
    clearTimeout(r.timer);
    r.members.forEach((m) => clearTimeout(m.grace));
    this.rooms.delete(r.code);
  }
}
