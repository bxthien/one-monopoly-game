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
  type TableOptions,
  type PokerState,
  type BotPersonality,
  type PokerAction,
} from '@one-games/poker-shared';
import type { Namespace } from 'socket.io';
interface Member {
  name: string;
  bot: BotPersonality | null;
  token: string;
  socket: string | null;
  ready: boolean;
  lastReaction: number;
  grace?: NodeJS.Timeout;
}
interface Room {
  code: string;
  host: string;
  members: Member[];
  options: TableOptions;
  state: PokerState | null;
  timer?: NodeJS.Timeout;
  deadline: number;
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
  constructor(private ns: Namespace) {}
  member(
    name: unknown,
    id: string | null,
    bot: BotPersonality | null = null,
  ): Member {
    return {
      name:
        String(name ?? 'Guest')
          .trim()
          .slice(0, 20) || 'Guest',
      bot,
      token: randomUUID(),
      socket: id,
      ready: !!bot,
      lastReaction: 0,
    };
  }
  create(id: string, name: unknown, opts: Partial<TableOptions>) {
    let code: string;
    do {
      code = Array.from({ length: 6 }, () =>
        String.fromCharCode(65 + randomInt(26)),
      ).join('');
    } while (this.rooms.has(code));
    const m = this.member(name, id);
    m.ready = true;
    const r: Room = {
      code,
      host: m.token,
      members: [m],
      options: options(opts),
      state: null,
      deadline: 0,
    };
    this.rooms.set(code, r);
    return r;
  }
  join(code: string, id: string, name: unknown, token?: string) {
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
      return r;
    }
    if (r.state || r.members.length >= r.options.seats) throw Error('full');
    r.members.push(this.member(name, id));
    return r;
  }
  publish(r: Room) {
    r.members.forEach((p, i) => {
      if (p.socket)
        this.ns.to(p.socket).emit('table', {
          code: r.code,
          options: r.options,
          seat: i,
          host: r.host === p.token,
          deadline: r.deadline,
          members: r.members.map((m) => ({
            name: m.name,
            bot: m.bot,
            ready: m.ready,
            connected: !!m.socket,
          })),
          state: r.state ? sanitizeStateForSeat(r.state, i) : null,
        });
    });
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
    }
    this.publish(r);
  }
  command(r: Room, id: string, cmd: string, data: any) {
    const i = r.members.findIndex((m) => m.socket === id);
    if (i < 0) throw Error('seat');
    const m = r.members[i],
      host = m.token === r.host;
    if (cmd === 'reaction') {
      if (
        !['👏', '🕶️', '🔥', '😅', '🥂'].includes(data) ||
        Date.now() - m.lastReaction < 3000
      )
        return;
      m.lastReaction = Date.now();
      r.members.forEach((p) => {
        if (p.socket)
          this.ns.to(p.socket).emit('reaction', { seat: i, text: data });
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
    } else if (cmd === 'next' && r.state?.phase === 'showdown') {
      this.advance(r, startHand(r.state, randomInt));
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
