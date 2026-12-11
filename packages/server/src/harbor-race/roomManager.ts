import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  CAPTURE_STYLES,
  DEFAULT_OPTIONS,
  chooseBotMove,
  createRace,
  legalMoves,
  moveRace,
  rollRace,
  type CaptureStyle,
  type RaceEvent,
  type RaceOptions,
  type RaceState,
} from '@one-games/harbor-race-shared';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_LENGTH = 6;
const DEFAULT_TURN_MS = 30_000;
const DEFAULT_BOT_DELAY_MS = 1_350;
const DEFAULT_REJOIN_MS = 90_000;
const SOCIAL_COOLDOWN_MS = 850;

export const HARBOR_RACE_REACTIONS = ['⚓', '🚢', '💥', '👏', '😂', '🔥', '🎲', '🐙'] as const;
export const HARBOR_RACE_QUICK_CHAT = ['welcome', 'nice', 'hurry', 'unlucky', 'good-luck', 'gg'] as const;

export type SeatCount = 2 | 3 | 4;
export type KnockoutStyle = CaptureStyle;

export class HarborRaceError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

function readStyle(style: unknown): KnockoutStyle {
  if (style === undefined) return 'random';
  if (style === 'random' || CAPTURE_STYLES.some((valid) => style === valid)) {
    return style as KnockoutStyle;
  }
  throw new HarborRaceError('INVALID_STYLE', 'Choose a supported knockout style.');
}

function playerName(name: unknown, fallback: string): string {
  if (typeof name !== 'string') return fallback;
  const clean = name.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '').trim();
  return [...clean].slice(0, 28).join('') || fallback;
}

function readRoomId(id: unknown): string {
  if (typeof id !== 'string' || id.length > 20) {
    throw new HarborRaceError('ROOM_NOT_FOUND', 'Room code was not found.');
  }
  return id.trim().toUpperCase();
}

function readSeatCount(count: unknown): SeatCount {
  if (count === undefined) return 4;
  if (count === 2 || count === 3 || count === 4) return count;
  throw new HarborRaceError('INVALID_SEAT_COUNT', 'Choose between two and four seats.');
}

function readRaceOptions(raw: unknown, base: RaceOptions = DEFAULT_OPTIONS): RaceOptions {
  if (raw === undefined) return { ...base };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HarborRaceError('INVALID_OPTIONS', 'Choose supported race rules.');
  }
  const {
    mode = base.mode,
    diceCount = base.diceCount,
    finish = base.finish,
    launchRule = base.launchRule,
    boardEvents = base.boardEvents,
    knockoutBonus = base.knockoutBonus,
  } = raw as Record<string, unknown>;
  if (
    (mode !== 'classic' && mode !== 'quick') ||
    (diceCount !== 1 && diceCount !== 2) ||
    (finish !== 'exact' && finish !== 'bounce') ||
    (launchRule !== 'one-six' && launchRule !== 'six') ||
    typeof boardEvents !== 'boolean' ||
    typeof knockoutBonus !== 'boolean'
  ) {
    throw new HarborRaceError('INVALID_OPTIONS', 'Choose supported race rules.');
  }
  return { mode, diceCount, finish, launchRule, boardEvents, knockoutBonus };
}

interface Member {
  id: string;
  name: string;
  seat: number;
  isBot: boolean;
  knockoutStyle: KnockoutStyle;
  socketId?: string;
  sessionToken?: string;
  rejoinTimer?: ReturnType<typeof setTimeout>;
  socialAt?: number;
}

interface Room {
  id: string;
  hostId: string;
  seatCount: SeatCount;
  players: Member[];
  options: RaceOptions;
  state: RaceState | null;
  round: number;
  deadlineAt: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  rematchVotes: Set<string>;
}

export interface HarborRaceRoomView {
  id: string;
  hostId: string;
  seatCount: SeatCount;
  players: Array<Pick<Member, 'id' | 'name' | 'seat' | 'isBot' | 'knockoutStyle'> & { isOnline: boolean }>;
  options: RaceOptions;
  state: RaceState | null;
  round: number;
  deadlineAt: number | null;
  rematchVotes: string[];
  events: RaceEvent[];
}

export interface HarborRaceIdentity {
  roomId: string;
  playerId: string;
  sessionToken: string;
  reconnected: boolean;
  replacedSocketId?: string;
}

export interface HarborRaceRoomOptions {
  turnMs?: number;
  botDelayMs?: number;
  rejoinMs?: number;
  rollDice?: (count: number) => number[];
}

interface CreateInput {
  playerName?: unknown;
  seatCount?: unknown;
  knockoutStyle?: unknown;
  options?: unknown;
}

interface JoinInput {
  roomId?: unknown;
  playerName?: unknown;
  knockoutStyle?: unknown;
  sessionToken?: unknown;
}

export class HarborRaceRoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly memberships = new Map<string, { room: Room; player: Member }>();
  private readonly turnMs: number;
  private readonly botDelayMs: number;
  private readonly rejoinMs: number;
  private readonly rollDice: NonNullable<HarborRaceRoomOptions['rollDice']>;

  constructor(
    private readonly publish: (room: HarborRaceRoomView) => void,
    options: HarborRaceRoomOptions = {},
  ) {
    this.turnMs = options.turnMs ?? DEFAULT_TURN_MS;
    this.botDelayMs = options.botDelayMs ?? DEFAULT_BOT_DELAY_MS;
    this.rejoinMs = options.rejoinMs ?? DEFAULT_REJOIN_MS;
    this.rollDice = options.rollDice ?? ((count) => Array.from({ length: count }, () => randomInt(1, 7)));
  }

  create(socketId: string, input: CreateInput): HarborRaceIdentity {
    this.requireFreeSocket(socketId);
    const player = this.createPlayer(input.playerName, readStyle(input.knockoutStyle), 0);
    const room: Room = {
      id: this.createRoomId(),
      hostId: player.id,
      seatCount: readSeatCount(input.seatCount),
      players: [player],
      options: readRaceOptions(input.options),
      state: null,
      round: 0,
      deadlineAt: null,
      timer: null,
      rematchVotes: new Set(),
    };
    this.rooms.set(room.id, room);
    return this.connectPlayer(room, player, socketId, false);
  }

  join(socketId: string, input: JoinInput, allowNew: boolean): HarborRaceIdentity {
    const room = this.rooms.get(readRoomId(input.roomId));
    if (!room) throw new HarborRaceError('ROOM_NOT_FOUND', 'Room code was not found.');

    if (input.sessionToken !== undefined) {
      const token = input.sessionToken;
      const player = typeof token === 'string' && token.length === 43
        ? room.players.find((candidate) => candidate.sessionToken === token)
        : undefined;
      if (!player) throw new HarborRaceError('INVALID_SESSION', 'This saved seat could not be restored.');
      const membership = this.memberships.get(socketId);
      if (membership && membership.player !== player) this.requireFreeSocket(socketId);
      return this.connectPlayer(room, player, socketId, true);
    }

    if (!allowNew) throw new HarborRaceError('GAME_DISABLED', 'Harbor Race is currently disabled.');
    this.requireFreeSocket(socketId);
    this.requireLobby(room);
    const seat = this.openSeat(room);
    const player = this.createPlayer(input.playerName, readStyle(input.knockoutStyle), seat);
    room.players.push(player);
    return this.connectPlayer(room, player, socketId, false);
  }

  snapshot(roomId: string, events: RaceEvent[] = []): HarborRaceRoomView | undefined {
    const room = this.rooms.get(roomId);
    return room && {
      id: room.id,
      hostId: room.hostId,
      seatCount: room.seatCount,
      players: room.players
        .map(({ id, name, seat, isBot, knockoutStyle, socketId }) => ({
          id, name, seat, isBot, knockoutStyle, isOnline: isBot || !!socketId,
        }))
        .sort((a, b) => a.seat - b.seat),
      options: room.options,
      state: room.state,
      deadlineAt: room.deadlineAt,
      rematchVotes: [...room.rematchVotes],
      round: room.round,
      events,
    };
  }

  publishRoom(roomId: string): void {
    const room = this.snapshot(roomId);
    if (room) this.publish(room);
  }

  connectedSockets(roomId: string): string[] {
    return this.rooms.get(roomId)?.players.flatMap((player) => player.socketId ? [player.socketId] : []) ?? [];
  }

  configure(socketId: string, roomId: unknown, options: unknown): void {
    const room = this.requireHost(socketId, roomId);
    this.requireLobby(room);
    room.options = readRaceOptions(options, room.options);
    this.publishRoom(room.id);
  }

  addBot(socketId: string, roomId: unknown): void {
    const room = this.requireHost(socketId, roomId);
    this.requireLobby(room);
    const seat = this.openSeat(room);
    room.players.push({
      id: `bot-${randomUUID()}`,
      name: ['Pilot Bay', 'Pilot Cove', 'Pilot Reef', 'Pilot Tide'][seat],
      seat,
      knockoutStyle: 'random',
      isBot: true,
    });
    this.publishRoom(room.id);
  }

  removeBot(socketId: string, roomId: unknown, botId: unknown): void {
    const room = this.requireHost(socketId, roomId);
    this.requireLobby(room);
    const bots = room.players.filter((player) => player.isBot);
    const bot = botId === undefined ? bots.at(-1) : bots.find((player) => player.id === botId);
    if (!bot) throw new HarborRaceError('BOT_NOT_FOUND', 'This bot seat was not found.');
    room.players = room.players.filter((player) => player !== bot);
    this.publishRoom(room.id);
  }

  setStyle(socketId: string, roomId: unknown, style: unknown): void {
    const { room, player } = this.requireMember(socketId, roomId);
    player.knockoutStyle = readStyle(style);
    this.publishRoom(room.id);
  }

  start(socketId: string, roomId: unknown): void {
    const room = this.requireHost(socketId, roomId);
    this.requireLobby(room);
    this.beginRound(room);
  }

  roll(socketId: string, roomId: unknown, revision: unknown, round: unknown): void {
    const { room } = this.requireTurn(socketId, roomId, revision, round, 'roll');
    this.rollFor(room);
  }

  move(socketId: string, roomId: unknown, moveId: unknown, revision: unknown, round: unknown): void {
    const { room, player, state } = this.requireTurn(socketId, roomId, revision, round, 'move');
    if (typeof moveId !== 'string' || !legalMoves(state).some((move) => move.id === moveId)) {
      throw new HarborRaceError('INVALID_MOVE', 'Choose one of the highlighted moves.');
    }
    this.moveFor(room, player, moveId);
  }

  rematch(socketId: string, roomId: unknown): void {
    const { room, player } = this.requireMember(socketId, roomId);
    if (room.state?.phase !== 'finished') {
      throw new HarborRaceError('ROUND_IN_PROGRESS', 'Finish the current race before starting a rematch.');
    }
    if (room.players.length < 2) {
      throw new HarborRaceError('NOT_ENOUGH_PLAYERS', 'At least two players are needed to race.');
    }
    room.rematchVotes.add(player.id);
    if (!this.maybeBeginRematch(room)) this.publishRoom(room.id);
  }

  social(socketId: string, roomId: unknown, kind: 'reaction' | 'quick_chat', value: unknown) {
    const { room, player } = this.requireMember(socketId, roomId);
    const allowed = kind === 'reaction' ? HARBOR_RACE_REACTIONS : HARBOR_RACE_QUICK_CHAT;
    if (!allowed.some((preset) => preset === value)) {
      throw new HarborRaceError('INVALID_PRESET', 'Choose one of the available presets.');
    }
    const now = Date.now();
    if (player.socialAt !== undefined && now - player.socialAt < SOCIAL_COOLDOWN_MS) {
      throw new HarborRaceError('SOCIAL_COOLDOWN', 'Give other players a moment to read.');
    }
    player.socialAt = now;
    return { roomId: room.id, playerId: player.id, playerName: player.name, at: now };
  }

  leave(socketId: string, roomId: unknown): void {
    const { room, player } = this.requireMember(socketId, roomId);
    this.releaseSeat(room, player);
  }

  disconnect(socketId: string): void {
    const membership = this.memberships.get(socketId);
    if (!membership) return;
    const { room, player } = membership;
    this.memberships.delete(socketId);
    player.socketId = undefined;
    player.rejoinTimer = setTimeout(() => this.releaseSeat(room, player), this.rejoinMs);
    player.rejoinTimer.unref();
    if (!room.players.some((member) => member.socketId)) this.clearTurnTimer(room);
    this.publishRoom(room.id);
  }

  listAdminRooms() {
    return Array.from(this.rooms.values()).map((room) => {
      const players = room.players.map((p) => ({
        name: p.name,
        isBot: p.isBot,
        isOnline: Boolean(p.socketId) || p.isBot,
      }));
      const status: 'lobby' | 'playing' | 'finished' = !room.state
        ? 'lobby'
        : room.state.phase === 'finished'
          ? 'finished'
          : 'playing';
      return {
        gameId: 'harbor-race' as const,
        roomId: room.id,
        status,
        humanCount: players.filter((p) => !p.isBot).length,
        botCount: players.filter((p) => p.isBot).length,
        spectatorCount: 0,
        players,
      };
    });
  }

  forceCloseRoom(roomId: string): boolean {
    const clean = roomId.trim().toUpperCase();
    const room = this.rooms.get(clean);
    if (!room) return false;
    this.dispose(room);
    return true;
  }

  disposeAll(): void {
    for (const room of this.rooms.values()) this.dispose(room);
  }

  private createRoomId(): string {
    let id: string;
    do {
      id = Array.from({ length: ROOM_ID_LENGTH }, () => ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)]).join('');
    } while (this.rooms.has(id));
    return id;
  }

  private createPlayer(name: unknown, knockoutStyle: KnockoutStyle, seat: number): Member {
    return {
      id: randomUUID(),
      sessionToken: randomBytes(32).toString('base64url'),
      name: playerName(name, `Captain ${seat + 1}`),
      seat,
      knockoutStyle,
      isBot: false,
    };
  }

  private connectPlayer(room: Room, player: Member, socketId: string, reconnected: boolean): HarborRaceIdentity {
    const replacedSocketId = player.socketId === socketId ? undefined : player.socketId;
    if (replacedSocketId) this.memberships.delete(replacedSocketId);
    this.clearRejoinTimer(player);
    player.socketId = socketId;
    this.memberships.set(socketId, { room, player });
    if (!room.timer) this.scheduleTurn(room);
    return { roomId: room.id, playerId: player.id, sessionToken: player.sessionToken!, reconnected, replacedSocketId };
  }

  private requireFreeSocket(socketId: string): void {
    if (this.memberships.has(socketId)) {
      throw new HarborRaceError('ALREADY_SEATED', 'Leave your current room before joining another.');
    }
  }

  private requireMember(socketId: string, roomId: unknown) {
    const membership = this.memberships.get(socketId);
    if (!membership || membership.room.id !== readRoomId(roomId)) {
      throw new HarborRaceError('UNAUTHORIZED', 'Join the room to use this action.');
    }
    return membership;
  }

  private requireHost(socketId: string, roomId: unknown): Room {
    const { room, player } = this.requireMember(socketId, roomId);
    if (player.id !== room.hostId) throw new HarborRaceError('HOST_ONLY', 'Only the host can use this action.');
    return room;
  }

  private requireLobby(room: Room): void {
    if (room.state) throw new HarborRaceError('ALREADY_STARTED', 'This room already started racing.');
  }

  private openSeat(room: Room): number {
    for (let seat = 0; seat < room.seatCount; seat += 1) {
      if (!room.players.some((player) => player.seat === seat)) return seat;
    }
    throw new HarborRaceError('ROOM_FULL', 'This room has no open seats.');
  }

  private requireTurn(socketId: string, roomId: unknown, revision: unknown, round: unknown, phase: 'roll' | 'move') {
    const membership = this.requireMember(socketId, roomId);
    const { room, player } = membership;
    const state = room.state;
    if (!state || state.phase !== phase || state.players[state.activeIndex]?.id !== player.id) {
      throw new HarborRaceError('NOT_YOUR_ACTION', 'It is not your turn for this action.');
    }
    if ((round !== undefined && round !== room.round) || (revision !== undefined && revision !== state.revision)) {
      throw new HarborRaceError('STALE_ACTION', 'The race has advanced. Use the latest turn controls.');
    }
    if (room.deadlineAt !== null && room.deadlineAt <= Date.now()) {
      throw new HarborRaceError('TURN_EXPIRED', 'Your turn time has expired.');
    }
    return { ...membership, state };
  }

  private beginRound(room: Room): void {
    if (room.players.length < 2) {
      throw new HarborRaceError('NOT_ENOUGH_PLAYERS', 'At least two players are needed to race.');
    }
    const entrants = [...room.players].sort((a, b) => a.seat - b.seat);
    const state = createRace(entrants.map(({ id, name, isBot }) => ({ id, name, isBot })), room.options);
    room.round += 1;
    room.rematchVotes.clear();
    room.deadlineAt = null;
    this.applyState(room, state);
  }

  private maybeBeginRematch(room: Room): boolean {
    if (room.state?.phase !== 'finished' || room.players.length < 2) return false;
    const humans = room.players.filter((player) => !player.isBot);
    if (humans.length === 0 || !humans.every((player) => room.rematchVotes.has(player.id))) return false;
    this.beginRound(room);
    return true;
  }

  private rollFor(room: Room): void {
    const state = room.state!;
    this.applyState(room, rollRace(state, this.rollDice(room.options.diceCount)));
  }

  private moveFor(room: Room, player: Member, moveId: string): void {
    this.applyState(room, moveRace(room.state!, moveId, player.knockoutStyle));
  }

  private applyState(room: Room, state: RaceState): void {
    const continuingTurn = room.state?.turn === state.turn;
    room.state = state;
    if (state.phase === 'finished') room.deadlineAt = null;
    else if (!continuingTurn || room.deadlineAt === null) room.deadlineAt = Date.now() + this.turnMs;
    this.scheduleTurn(room);
    this.publish(this.snapshot(room.id, state.events)!);
  }

  private scheduleTurn(room: Room): void {
    this.clearTurnTimer(room);
    const state = room.state;
    if (!state || room.deadlineAt === null || !room.players.some((player) => player.socketId)) return;
    const player = room.players.find((candidate) => candidate.id === state.players[state.activeIndex]?.id);
    if (!player) return;
    const remaining = Math.max(0, room.deadlineAt - Date.now());
    const playbackDelay = state.events.some((event) => event.type === 'capture') ? this.botDelayMs * 2 : this.botDelayMs;
    const delay = player.isBot ? Math.min(remaining, playbackDelay) : remaining;
    room.timer = setTimeout(() => {
      room.timer = null;
      if (room.state !== state) return;
      if (state.phase === 'roll') {
        this.rollFor(room);
      } else if (state.phase === 'move') {
        const move = chooseBotMove(state) ?? legalMoves(state)[0];
        if (move) this.moveFor(room, player, move.id);
      }
    }, delay);
    room.timer.unref();
  }

  private releaseSeat(room: Room, player: Member): void {
    if (!room.players.includes(player)) return;
    this.clearRejoinTimer(player);
    if (player.socketId) this.memberships.delete(player.socketId);
    player.socketId = undefined;
    player.sessionToken = undefined;
    room.rematchVotes.delete(player.id);
    const humans = room.players.filter((member) => member !== player && !member.isBot);
    if (humans.length === 0) {
      this.dispose(room);
      return;
    }
    if (room.hostId === player.id) room.hostId = (humans.find((member) => member.socketId) ?? humans[0]).id;
    if (room.state && room.state.phase !== 'finished') {
      player.isBot = true;
      room.state = {
        ...room.state,
        players: room.state.players.map((entrant) => entrant.id === player.id ? { ...entrant, isBot: true } : entrant),
      };
      this.scheduleTurn(room);
    } else {
      room.players = room.players.filter((member) => member !== player);
      if (this.maybeBeginRematch(room)) return;
    }
    this.publishRoom(room.id);
  }

  private clearTurnTimer(room: Room): void {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
  }

  private clearRejoinTimer(player: Member): void {
    if (player.rejoinTimer) clearTimeout(player.rejoinTimer);
    player.rejoinTimer = undefined;
  }

  private dispose(room: Room): void {
    this.clearTurnTimer(room);
    for (const player of room.players) {
      this.clearRejoinTimer(player);
      if (player.socketId) this.memberships.delete(player.socketId);
    }
    this.rooms.delete(room.id);
  }
}
