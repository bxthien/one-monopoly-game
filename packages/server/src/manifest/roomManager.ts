import { randomInt, randomUUID } from 'node:crypto';
import type { Namespace } from 'socket.io';
import {
  dealGame,
  defaultRules,
  applyMove,
  project,
  computeStandings,
  botMove,
  type Move,
  type ManifestState,
  type ManifestRules,
  type BotLevel,
} from '@one-games/manifest-shared';
import type { VerifiedUser } from '../auth/supabaseAuth.js';
import type { HallOfFameService } from '../hallOfFame.js';
import {
  DEFAULT_ELO,
  getRankTier,
  type RankTierId,
} from '@one-games/poker-shared';
interface Member {
  name: string;
  token: string;
  socket: string | null;
  bot: BotLevel | null;
  user: VerifiedUser | null;
  elo: number | null;
  tier: RankTierId;
  grace?: NodeJS.Timeout;
  lastSocial: number;
}
export interface ManifestEloDelta {
  seat: number;
  userId: string;
  name: string;
  placement: number;
  eloBefore: number;
  eloAfter: number;
  delta: number;
  tierBefore: RankTierId;
  tierAfter: RankTierId;
}
interface Room {
  code: string;
  members: Member[];
  host: string;
  rules: ManifestRules;
  game: ManifestState | null;
  deadline: number;
  timer?: NodeJS.Timeout;
  catchTimer?: NodeJS.Timeout;
  voted: Set<string>;
  entrants: (VerifiedUser | null)[];
  eloResults: ManifestEloDelta[] | null;
  match: number;
}
const seed = () => randomInt(0x100000000);
export function rulesOf(input: Partial<ManifestRules> = {}): ManifestRules {
  return {
    race: input.race === true,
    stacking: input.stacking !== false,
    jump: input.jump === true,
    sevenZero: input.sevenZero === true,
    chaos: input.chaos === true,
    timer: [0, 15, 20, 30].includes(input.timer!)
      ? input.timer!
      : defaultRules.timer,
  };
}
export class ManifestRooms {
  rooms = new Map<string, Room>();
  constructor(
    private ns: Namespace,
    private hall?: Pick<
      HallOfFameService,
      'recordMultiplayerElo' | 'getHallOfFame'
    >,
  ) {}
  member(
    id: string | null,
    name: unknown,
    bot: BotLevel | null = null,
  ): Member {
    return {
      name:
        String(name || 'Guest')
          .trim()
          .slice(0, 20) || 'Guest',
      socket: id,
      token: randomUUID(),
      bot,
      user: null,
      elo: null,
      tier: 'bronze',
      lastSocial: 0,
    };
  }
  create(id: string, name: unknown, options: Partial<ManifestRules>) {
    let code = '';
    do {
      code = Array.from({ length: 6 }, () =>
        String.fromCharCode(65 + randomInt(26)),
      ).join('');
    } while (this.rooms.has(code));
    const m = this.member(id, name);
    const r: Room = {
      code,
      members: [m],
      host: m.token,
      rules: rulesOf(options),
      game: null,
      voted: new Set(),
      entrants: [],
      eloResults: null,
      deadline: 0,
      match: 0,
    };
    this.rooms.set(code, r);
    return r;
  }
  join(id: string, name: unknown, code: string, token?: string) {
    const r = this.rooms.get(code);
    if (!r) throw Error('missing');
    if (token) {
      const m = r.members.find((x) => x.token === token && !x.bot);
      if (!m) throw Error('expired');
      clearTimeout(m.grace);
      m.grace = undefined;
      if (m.socket && m.socket !== id) this.ns.to(m.socket).emit('replaced');
      m.socket = id;
    } else {
      if (r.game || r.members.length === 6) throw Error('full');
      r.members.push(this.member(id, name));
    }
    return r;
  }
  async identify(r: Room, id: string, user: VerifiedUser | null) {
    const m = r.members.find((x) => x.socket === id);
    if (!m) return;
    m.user = user;
    m.elo = null;
    m.tier = 'bronze';
    if (user) {
      m.name = user.displayName;
      if (user.google) {
        const info = await this.hall
          ?.getHallOfFame('manifest', 1, user.id)
          .catch(() => null);
        if (m.user !== user || m.socket !== id) return;
        const elo = info?.me?.elo ?? DEFAULT_ELO;
        m.elo = elo;
        m.tier = info?.me?.tier ?? getRankTier(elo).id;
      }
    }
    this.publish(r);
  }
  publish(r: Room) {
    r.members.forEach((m, i) => {
      if (m.socket)
        this.ns.to(m.socket).emit('table', {
          code: r.code,
          seat: i,
          host: m.token === r.host,
          rules: r.rules,
          match: r.match,
          deadline: r.deadline,
          votes: r.voted.size,
          voted: r.voted.has(m.token),
          eloResults: r.eloResults,
          members: r.members.map((p) => ({
            name: p.name,
            bot: p.bot,
            connected: !!p.socket,
            avatar: p.user?.avatarUrl ?? null,
            elo: p.elo,
            tier: p.tier,
            ranked: !!p.user?.google,
          })),
          game: r.game ? project(r.game, i) : null,
        });
    });
  }
  private settle(r: Room, s: ManifestState) {
    const used = new Set<string>();
    const seatByUserId = new Map<string, number>();
    const players = computeStandings(s).flatMap((i, rank) => {
      const u = r.entrants[i];
      if (!u?.google || used.has(u.id) || r.members[i].bot) return [];
      used.add(u.id);
      seatByUserId.set(u.id, i);
      return [
        {
          userId: u.id,
          name: u.displayName,
          avatarUrl: u.avatarUrl,
          placement: rank + 1,
        },
      ];
    });
    if (players.length >= 2 && this.hall) {
      const matchSeq = r.match;
      void this.hall
        .recordMultiplayerElo('manifest', players)
        .then((results) => {
          if (!results.length || r.match !== matchSeq || !this.rooms.has(r.code))
            return;
          r.eloResults = results.map((entry) => ({
            seat: seatByUserId.get(entry.userId) ?? -1,
            userId: entry.userId,
            name: entry.name,
            placement: entry.placement,
            eloBefore: entry.eloBefore,
            eloAfter: entry.eloAfter,
            delta: entry.delta,
            tierBefore: getRankTier(entry.eloBefore).id,
            tierAfter: entry.tierAfter,
          }));
          for (const entry of results) {
            const seat = seatByUserId.get(entry.userId);
            if (seat !== undefined && r.members[seat]?.user?.id === entry.userId) {
              r.members[seat].elo = entry.eloAfter;
              r.members[seat].tier = entry.tierAfter;
            }
          }
          for (const p of r.members) {
            if (p.socket) {
              this.ns.to(p.socket).emit('elo:settled', {
                gameId: 'manifest',
                results,
              });
            }
          }
          this.publish(r);
        })
        .catch((e) => console.error('[manifest] settlement', e));
    }
  }
  update(r: Room, s: ManifestState) {
    const old = r.game,
      changed =
        !old ||
        old.turnNumber !== s.turnNumber ||
        old.round !== s.round ||
        old.phase !== s.phase;
    r.game = s;
    clearTimeout(r.catchTimer);
    if (changed || !r.timer) {
      clearTimeout(r.timer);
      r.timer = undefined;
      r.deadline = 0;
      if (s.phase === 'play') {
        const m = r.members[s.turn],
          delay = m.bot ? 950 + randomInt(500) : r.rules.timer * 1000;
        if (delay) {
          r.deadline = Date.now() + delay;
          r.timer = setTimeout(() => {
            r.timer = undefined;
            const g = r.game!;
            const a = m.bot
              ? botMove(g, g.turn, m.bot)
              : ({ type: 'timeout' } as const);
            this.update(r, applyMove(g, g.turn, a, randomInt));
          }, delay);
        }
      }
    }
    if (s.phase === 'play' && s.vulnerable !== null) {
      const j = r.members.findIndex(
        (m, i) => i !== s.vulnerable && m.bot === 'admiral',
      );
      if (j >= 0)
        r.catchTimer = setTimeout(() => {
          const g = r.game!;
          if (g.vulnerable !== null)
            this.update(r, applyMove(g, j, { type: 'catch' }, randomInt));
        }, 730);
    }
    if (s.phase === 'finished' && old?.phase !== 'finished') this.settle(r, s);
    this.publish(r);
  }
  private begin(r: Room) {
    r.match++;
    r.game = null;
    r.eloResults = null;
    r.voted.clear();
    r.entrants = r.members.map((m) => m.user);
    this.update(
      r,
      dealGame(r.members.length, r.rules, seed(), undefined, randomInt),
    );
  }
  command(r: Room, id: string, cmd: string, data: any) {
    const i = r.members.findIndex((p) => p.socket === id);
    if (i < 0) throw Error('expired');
    const m = r.members[i],
      host = m.token === r.host,
      s = r.game;
    if (cmd === 'social') {
      if (
        !Number.isInteger(data) ||
        data < 0 ||
        data > 9 ||
        Date.now() - m.lastSocial < 1800
      )
        return;
      m.lastSocial = Date.now();
      for (const p of r.members)
        if (p.socket)
          this.ns.to(p.socket).emit('social', { seat: i, index: data });
      return;
    }
    if (cmd === 'move' && s) {
      if (
        data.match !== r.match ||
        data.revision !== s.revision ||
        data.move?.type === 'timeout'
      )
        throw Error('stale');
      this.update(r, applyMove(s, i, data.move as Move, randomInt));
      return;
    }
    if (cmd === 'vote' && s?.phase === 'finished') {
      r.voted.add(m.token);
      if (r.members.every((p) => p.bot || r.voted.has(p.token))) this.begin(r);
      else this.publish(r);
      return;
    }
    if (!host) throw Error('host');
    if (cmd === 'next' && s?.phase === 'round') {
      this.update(r, dealGame(r.members.length, r.rules, seed(), s, randomInt));
      return;
    }
    if (s) throw Error('active');
    if (cmd === 'rules') r.rules = rulesOf(data);
    else if (
      cmd === 'bot' &&
      ['admiral', 'cadet'].includes(data) &&
      r.members.length < 6
    )
      r.members.push(
        this.member(
          null,
          (data === 'admiral' ? 'Admiral ' : 'Cadet ') + (r.members.length + 1),
          data,
        ),
      );
    else if (cmd === 'remove' && Number.isInteger(data) && r.members[data]?.bot)
      r.members.splice(data, 1);
    else if (cmd === 'start' && r.members.length >= 2) {
      this.begin(r);
      return;
    } else throw Error('invalid');
    this.publish(r);
  }
  disconnect(r: Room, id: string, immediate = false) {
    const m = r.members.find((p) => p.socket === id);
    if (!m) return;
    m.socket = null;
    const expire = () => {
      m.grace = undefined;
      if (!r.members.some((p) => p.socket || p.grace)) {
        this.dispose(r);
        return;
      }
      if (r.host === m.token)
        r.host = (r.members.find((p) => p.socket) ??
          r.members.find((p) => p.grace))!.token;
      if (!r.game) r.members.splice(r.members.indexOf(m), 1);
      else {
        m.bot = 'cadet';
        m.user = null;
        if (r.game.turn === r.members.indexOf(m)) {
          clearTimeout(r.timer);
          r.timer = undefined;
          this.update(r, r.game);
        }
        if (
          r.game.phase === 'finished' &&
          r.members.every((p) => p.bot || r.voted.has(p.token))
        )
          this.begin(r);
      }
      this.publish(r);
    };
    if (immediate) expire();
    else m.grace = setTimeout(expire, 60_000);
    this.publish(r);
  }
  dispose(r: Room) {
    clearTimeout(r.timer);
    clearTimeout(r.catchTimer);
    r.members.forEach((p) => clearTimeout(p.grace));
    this.rooms.delete(r.code);
  }
}
