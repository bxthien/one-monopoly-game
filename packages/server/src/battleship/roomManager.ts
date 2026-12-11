import crypto from 'node:crypto';
import {
  botShotStyle,
  createInitialState,
  DEFAULT_BATTLESHIP_SETTINGS,
  dispatch,
  generateRandomFleet,
  generateShipNames,
  projectStateForPlayer,
  type AircraftChoice,
  type BattleshipAction,
  type CrewId,
  type BattleshipEvent,
  type BattleshipSettings,
  type BattleshipState,
  type ProjectedBattleshipState,
  type ShipPlacementInput,
  type ShotStyleChoice,
} from '@one-games/battleship-shared';
import { chooseBotShot, type BotDifficulty } from './bot.js';
import { BattleshipTurnTimer } from './turnTimer.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_TURN_SECONDS = new Set([0, 20, 30, 45]);
const ALLOWED_PLACEMENT_SECONDS = new Set([0, 60, 90]);
const DISCONNECT_GRACE_MS = 60_000;
const EMPTY_ROOM_TTL_MS = 5 * 60_000;

export interface BattleshipRoomPlayer {
  id: string;
  name: string;
  crew: CrewId;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  isOnline: boolean;
  sessionToken?: string;
}

export interface BattleshipRoom {
  id: string;
  hostId: string;
  players: BattleshipRoomPlayer[];
  settings: BattleshipSettings;
  gameState: BattleshipState | null;
  isGameStarted: boolean;
  rematchVotes: string[];
  socketToPlayer: Map<string, string>;
  playerToSocket: Map<string, string>;
  timer: BattleshipTurnTimer;
  botTimer: ReturnType<typeof setTimeout> | null;
  botPlacementTimers: ReturnType<typeof setTimeout>[];
  disconnectGraceTimers: Map<string, ReturnType<typeof setTimeout>>;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  roundCounter: number;
}

export interface BattleshipRoomCallbacks {
  onLobbyUpdate: (roomId: string) => void;
  onGameInit: (roomId: string, state: BattleshipState) => void;
  onGameUpdate: (roomId: string, state: BattleshipState, events: BattleshipEvent[]) => void;
  onTimerTick: (
    roomId: string,
    phase: 'PLACEMENT' | 'BATTLE',
    remainingSeconds: number,
    playerId?: string
  ) => void;
}

function sanitizeSettings(raw?: Partial<BattleshipSettings>): Partial<BattleshipSettings> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Partial<BattleshipSettings> = {};
  if (typeof raw.bonusTurnOnHit === 'boolean') {
    clean.bonusTurnOnHit = raw.bonusTurnOnHit;
  }
  if (typeof raw.turnTimeSeconds === 'number' && ALLOWED_TURN_SECONDS.has(raw.turnTimeSeconds)) {
    clean.turnTimeSeconds = raw.turnTimeSeconds as BattleshipSettings['turnTimeSeconds'];
  }
  if (
    typeof raw.placementTimeSeconds === 'number' &&
    ALLOWED_PLACEMENT_SECONDS.has(raw.placementTimeSeconds)
  ) {
    clean.placementTimeSeconds =
      raw.placementTimeSeconds as BattleshipSettings['placementTimeSeconds'];
  }
  return clean;
}

function sanitizeName(name: string, fallback = 'Captain ONE'): string {
  const trimmed = String(name ?? '').trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback;
}

function selectCrew(requested: unknown, fallback: CrewId): CrewId {
  return requested === 'brine' || requested === 'kitt' ? requested : fallback;
}

function otherCrew(crew: CrewId): CrewId {
  return crew === 'kitt' ? 'brine' : 'kitt';
}

export class BattleshipRoomManager {
  private rooms = new Map<string, BattleshipRoom>();
  private callbacks: BattleshipRoomCallbacks;

  constructor(callbacks: BattleshipRoomCallbacks) {
    this.callbacks = callbacks;
  }

  getRoom(roomId: string): BattleshipRoom | undefined {
    return this.rooms.get(roomId.toUpperCase());
  }

  createRoom(
    playerName: string,
    socketId: string,
    rawSettings?: Partial<BattleshipSettings>,
    crew?: CrewId
  ): { room: BattleshipRoom; playerId: string; sessionToken: string } {
    const roomId = this.generateRoomId();
    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomUUID();

    const player: BattleshipRoomPlayer = {
      id: playerId,
      name: sanitizeName(playerName),
      crew: selectCrew(crew, 'kitt'),
      isBot: false,
      isOnline: true,
      sessionToken,
    };

    const room: BattleshipRoom = {
      id: roomId,
      hostId: playerId,
      players: [player],
      settings: {
        ...DEFAULT_BATTLESHIP_SETTINGS,
        ...sanitizeSettings(rawSettings),
      },
      gameState: null,
      isGameStarted: false,
      rematchVotes: [],
      socketToPlayer: new Map([[socketId, playerId]]),
      playerToSocket: new Map([[playerId, socketId]]),
      timer: new BattleshipTurnTimer(),
      botTimer: null,
      botPlacementTimers: [],
      disconnectGraceTimers: new Map(),
      cleanupTimer: null,
      roundCounter: 0,
    };

    this.rooms.set(roomId, room);
    return { room, playerId, sessionToken };
  }

  joinRoom(
    roomIdInput: string,
    playerName: string,
    socketId: string,
    sessionToken?: string,
    crew?: CrewId
  ): {
    room: BattleshipRoom;
    playerId: string;
    sessionToken: string;
    reconnected: boolean;
    projectedState?: ProjectedBattleshipState;
  } {
    const roomId = roomIdInput.trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    if (sessionToken) {
      const existing = room.players.find((p) => !p.isBot && p.sessionToken === sessionToken);
      if (existing) {
        const oldSocketId = room.playerToSocket.get(existing.id);
        if (oldSocketId && oldSocketId !== socketId) {
          room.socketToPlayer.delete(oldSocketId);
        }
        existing.isOnline = true;
        room.socketToPlayer.set(socketId, existing.id);
        room.playerToSocket.set(existing.id, socketId);
        this.clearDisconnectGrace(room, existing.id);
        this.clearCleanupTimer(room);
        this.callbacks.onLobbyUpdate(room.id);

        return {
          room,
          playerId: existing.id,
          sessionToken: existing.sessionToken!,
          reconnected: true,
          ...(room.gameState ? { projectedState: projectStateForPlayer(room.gameState, existing.id) } : {}),
        };
      }
    }

    if (room.isGameStarted) {
      throw new Error('Match already in progress');
    }
    if (room.players.length >= 2) {
      throw new Error('Room is full');
    }

    const playerId = crypto.randomUUID();
    const newSessionToken = crypto.randomUUID();
    room.players.push({
      id: playerId,
      name: sanitizeName(playerName, 'Captain 2'),
      crew: selectCrew(crew, otherCrew(room.players[0].crew)),
      isBot: false,
      isOnline: true,
      sessionToken: newSessionToken,
    });
    room.socketToPlayer.set(socketId, playerId);
    room.playerToSocket.set(playerId, socketId);
    this.clearCleanupTimer(room);
    this.callbacks.onLobbyUpdate(room.id);

    return {
      room,
      playerId,
      sessionToken: newSessionToken,
      reconnected: false,
    };
  }

  updateSettings(roomId: string, requesterId: string, rawSettings: Partial<BattleshipSettings>): void {
    const room = this.requireRoom(roomId);
    if (room.hostId !== requesterId) throw new Error('Only host can update settings');
    if (room.isGameStarted) throw new Error('Cannot update settings after match starts');

    room.settings = {
      ...room.settings,
      ...sanitizeSettings(rawSettings),
    };
    this.callbacks.onLobbyUpdate(room.id);
  }

  addBot(roomId: string, requesterId: string, difficulty: BotDifficulty = 'captain'): void {
    const room = this.requireRoom(roomId);
    if (room.hostId !== requesterId) throw new Error('Only host can add a bot');
    if (room.isGameStarted) throw new Error('Match already started');
    if (room.players.length >= 2) throw new Error('Room already has 2 players');

    const botId = `bot-${crypto.randomUUID().slice(0, 8)}`;
    room.players.push({
      id: botId,
      crew: otherCrew(room.players[0].crew),
      name: difficulty === 'captain' ? 'Captain Bot' : 'Cadet Bot',
      isBot: true,
      botDifficulty: difficulty,
      isOnline: true,
    });
    this.callbacks.onLobbyUpdate(room.id);
  }

  removeBot(roomId: string, requesterId: string): void {
    const room = this.requireRoom(roomId);
    if (room.hostId !== requesterId) throw new Error('Only host can remove bot');
    if (room.isGameStarted) throw new Error('Cannot remove bot after match starts');

    room.players = room.players.filter((p) => !p.isBot);
    this.callbacks.onLobbyUpdate(room.id);
  }

  startGame(roomId: string, requesterId: string): void {
    const room = this.requireRoom(roomId);
    if (room.hostId !== requesterId) throw new Error('Only host can start the match');
    if (room.players.length !== 2) throw new Error('Need 2 players to start');
    if (room.isGameStarted) throw new Error('Match already started');

    this.beginMatch(room);
  }

  placeFleet(roomId: string, playerId: string, ships: ShipPlacementInput[]): void {
    const room = this.requireRoom(roomId);
    if (!room.gameState) throw new Error('Match has not started');
    this.applyAction(room, { type: 'PLACE_FLEET', playerId, ships });
  }

  fireShot(
    roomId: string, playerId: string, row: number, col: number,
    shotStyle?: ShotStyleChoice, aircraft?: AircraftChoice
  ): void {
    const room = this.requireRoom(roomId);
    if (!room.gameState) throw new Error('Match has not started');
    this.applyAction(room, { type: 'FIRE_SHOT', playerId, row, col, shotStyle, aircraft });
  }

  surrender(roomId: string, playerId: string): void {
    const room = this.requireRoom(roomId);
    if (!room.gameState || room.gameState.phase === 'GAME_OVER') {
      throw new Error('No active match to surrender');
    }
    this.applyAction(room, { type: 'SURRENDER', playerId });
  }

  requestRematch(roomId: string, playerId: string): void {
    const room = this.requireRoom(roomId);
    if (!room.gameState || room.gameState.phase !== 'GAME_OVER') {
      throw new Error('Rematch is only available after game over');
    }
    if (!room.players.some((p) => p.id === playerId)) {
      throw new Error('Player not in room');
    }

    const hasBot = room.players.some((p) => p.isBot);
    if (hasBot) {
      this.beginMatch(room);
      return;
    }

    if (!room.rematchVotes.includes(playerId)) {
      room.rematchVotes.push(playerId);
    }

    const humanPlayers = room.players.filter((p) => !p.isBot);
    if (humanPlayers.every((p) => room.rematchVotes.includes(p.id))) {
      this.beginMatch(room);
    } else {
      this.callbacks.onLobbyUpdate(room.id);
    }
  }

  leaveRoom(roomId: string, socketId: string): void {
    const room = this.getRoom(roomId);
    if (!room) return;
    const playerId = room.socketToPlayer.get(socketId);
    if (!playerId) return;

    room.socketToPlayer.delete(socketId);
    room.playerToSocket.delete(playerId);
    this.clearDisconnectGrace(room, playerId);

    if (room.gameState && room.gameState.phase !== 'GAME_OVER') {
      this.applyAction(room, { type: 'SURRENDER', playerId });
    }

    if (!room.isGameStarted) {
      room.players = room.players.filter((p) => p.id !== playerId);
      if (room.hostId === playerId) {
        const nextHost = room.players.find((p) => !p.isBot);
        if (nextHost) room.hostId = nextHost.id;
      }
      if (room.players.every((p) => p.isBot)) {
        this.deleteRoom(room.id);
        return;
      }
      this.callbacks.onLobbyUpdate(room.id);
    } else {
      const player = room.players.find((p) => p.id === playerId);
      if (player) player.isOnline = false;
      room.rematchVotes = room.rematchVotes.filter((id) => id !== playerId);
      this.callbacks.onLobbyUpdate(room.id);
      this.scheduleCleanupIfAllOffline(room);
    }
  }

  handleDisconnect(socketId: string): { roomId: string; playerId: string } | null {
    for (const room of this.rooms.values()) {
      const playerId = room.socketToPlayer.get(socketId);
      if (!playerId) continue;

      room.socketToPlayer.delete(socketId);
      room.playerToSocket.delete(playerId);

      const player = room.players.find((p) => p.id === playerId);
      if (player) {
        player.isOnline = false;
      }

      if (
        room.gameState &&
        room.gameState.phase !== 'GAME_OVER' &&
        room.settings.turnTimeSeconds === 0
      ) {
        this.startDisconnectGrace(room, playerId);
      }

      this.callbacks.onLobbyUpdate(room.id);
      this.scheduleCleanupIfAllOffline(room);
      return { roomId: room.id, playerId };
    }
    return null;
  }

  getPlayerIdBySocket(roomId: string, socketId: string): string | undefined {
    return this.getRoom(roomId)?.socketToPlayer.get(socketId);
  }

  getTimerSnapshot(
    room: BattleshipRoom
  ): { phase: 'PLACEMENT' | 'BATTLE'; remainingSeconds: number; playerId?: string } | null {
    if (!room.gameState || room.gameState.phase === 'GAME_OVER') return null;
    const remainingSeconds = room.timer.getRemainingSeconds();
    if (remainingSeconds === null) return null;
    if (room.gameState.phase === 'PLACEMENT') {
      return { phase: 'PLACEMENT', remainingSeconds };
    }
    const active = room.gameState.players[room.gameState.activePlayerIndex];
    return { phase: 'BATTLE', remainingSeconds, playerId: active.id };
  }

  listAdminRooms() {
    return Array.from(this.rooms.values()).map((room) => {
      const players = room.players.map((p) => ({
        name: p.name,
        isBot: p.isBot,
        isOnline: p.isOnline,
      }));
      const status: 'lobby' | 'playing' | 'finished' = !room.isGameStarted
        ? 'lobby'
        : room.gameState?.phase === 'GAME_OVER'
          ? 'finished'
          : 'playing';
      return {
        gameId: 'battleship' as const,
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
    if (!this.rooms.has(clean)) return false;
    this.deleteRoom(clean);
    return true;
  }

  disposeAll(): void {
    for (const roomId of Array.from(this.rooms.keys())) {
      this.deleteRoom(roomId);
    }
  }

  private beginMatch(room: BattleshipRoom): void {
    this.clearTimers(room);
    room.roundCounter += 1;
    room.isGameStarted = true;
    room.rematchVotes = [];
    const startingIndex: 0 | 1 = room.roundCounter % 2 === 1 ? 0 : 1;

    room.gameState = createInitialState(
      [
        { id: room.players[0].id, name: room.players[0].name, isBot: room.players[0].isBot },
        { id: room.players[1].id, name: room.players[1].name, isBot: room.players[1].isBot },
      ],
      room.settings,
      startingIndex,
      generateShipNames(room.gameState?.players.map(player => player.shipNames))
    );

    this.callbacks.onLobbyUpdate(room.id);
    this.callbacks.onGameInit(room.id, room.gameState);
    this.startPlacementTimer(room);
    this.scheduleBotPlacements(room);
  }

  private applyAction(room: BattleshipRoom, action: BattleshipAction): void {
    if (!room.gameState) return;
    const prevPhase = room.gameState.phase;
    const result = dispatch(room.gameState, action);
    if (!result.ok) {
      throw new Error(result.error);
    }

    room.gameState = result.state;
    this.callbacks.onGameUpdate(room.id, room.gameState, result.events);

    if (room.gameState.phase === 'GAME_OVER') {
      this.clearTimers(room);
      this.callbacks.onLobbyUpdate(room.id);
      return;
    }

    if (prevPhase === 'PLACEMENT' && room.gameState.phase === 'BATTLE') {
      room.timer.stop();
      this.startBattleTurnTimer(room);
      this.scheduleBotTurnIfNeeded(room);
      return;
    }

    if (room.gameState.phase === 'BATTLE') {
      this.startBattleTurnTimer(room);
      this.scheduleBotTurnIfNeeded(room);
    }
  }

  private startPlacementTimer(room: BattleshipRoom): void {
    if (!room.gameState || room.gameState.phase !== 'PLACEMENT') return;
    const seconds = room.settings.placementTimeSeconds;
    if (seconds <= 0) return;

    room.timer.start(
      seconds,
      (remaining) => this.callbacks.onTimerTick(room.id, 'PLACEMENT', remaining),
      () => {
        if (!room.gameState || room.gameState.phase !== 'PLACEMENT') return;
        for (const p of room.gameState.players) {
          if (!p.isPlacementReady) {
            const fleet = generateRandomFleet(room.gameState.gridSize);
            try {
              this.applyAction(room, { type: 'PLACE_FLEET', playerId: p.id, ships: fleet });
            } catch {
              // ignore if already transitioned
            }
          }
        }
      }
    );
  }

  private startBattleTurnTimer(room: BattleshipRoom): void {
    if (!room.gameState || room.gameState.phase !== 'BATTLE') return;
    const seconds = room.settings.turnTimeSeconds;
    if (seconds <= 0) return;
    const activePlayer = room.gameState.players[room.gameState.activePlayerIndex];

    room.timer.start(
      seconds,
      (remaining) => this.callbacks.onTimerTick(room.id, 'BATTLE', remaining, activePlayer.id),
      () => {
        if (!room.gameState || room.gameState.phase !== 'BATTLE') return;
        const current = room.gameState.players[room.gameState.activePlayerIndex];
        const view = projectStateForPlayer(room.gameState, current.id);
        const shot = chooseBotShot(view, current.id, 'cadet');
        try {
          this.applyAction(room, {
            type: 'FIRE_SHOT',
            shotStyle: current.isBot ? botShotStyle(current.stats.shotsFired) : 'missile',
            playerId: current.id,
            row: shot.row,
            col: shot.col,
          });
        } catch {
          // ignore race
        }
      }
    );
  }

  private scheduleBotPlacements(room: BattleshipRoom): void {
    if (!room.gameState) return;
    for (const player of room.players) {
      if (!player.isBot) continue;
      const t = setTimeout(() => {
        if (!room.gameState || room.gameState.phase !== 'PLACEMENT') return;
        const fleet = generateRandomFleet(room.gameState.gridSize);
        try {
          this.applyAction(room, { type: 'PLACE_FLEET', playerId: player.id, ships: fleet });
        } catch {
          // ignore
        }
      }, 450);
      room.botPlacementTimers.push(t);
    }
  }

  private scheduleBotTurnIfNeeded(room: BattleshipRoom): void {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (!room.gameState || room.gameState.phase !== 'BATTLE') return;
    const active = room.gameState.players[room.gameState.activePlayerIndex];
    if (!active.isBot) return;

    const roomPlayer = room.players.find((p) => p.id === active.id);
    const difficulty: BotDifficulty = roomPlayer?.botDifficulty ?? 'captain';

    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (!room.gameState || room.gameState.phase !== 'BATTLE') return;
      const current = room.gameState.players[room.gameState.activePlayerIndex];
      if (current.id !== active.id) return;
      const view = projectStateForPlayer(room.gameState, current.id);
      const shot = chooseBotShot(view, current.id, difficulty);
      try {
        this.applyAction(room, {
          type: 'FIRE_SHOT',
          shotStyle: botShotStyle(current.stats.shotsFired),
          playerId: current.id,
          row: shot.row,
          col: shot.col,
        });
      } catch {
        // ignore
      }
    }, 650);
  }

  private startDisconnectGrace(room: BattleshipRoom, playerId: string): void {
    this.clearDisconnectGrace(room, playerId);
    const t = setTimeout(() => {
      room.disconnectGraceTimers.delete(playerId);
      const p = room.players.find((pl) => pl.id === playerId);
      if (p && !p.isOnline && room.gameState && room.gameState.phase !== 'GAME_OVER') {
        try {
          this.applyAction(room, { type: 'SURRENDER', playerId });
        } catch {
          // ignore
        }
      }
    }, DISCONNECT_GRACE_MS);
    room.disconnectGraceTimers.set(playerId, t);
  }

  private clearDisconnectGrace(room: BattleshipRoom, playerId: string): void {
    const existing = room.disconnectGraceTimers.get(playerId);
    if (existing) {
      clearTimeout(existing);
      room.disconnectGraceTimers.delete(playerId);
    }
  }

  private scheduleCleanupIfAllOffline(room: BattleshipRoom): void {
    const anyHumanOnline = room.players.some((p) => !p.isBot && p.isOnline);
    if (anyHumanOnline) {
      this.clearCleanupTimer(room);
      return;
    }
    this.clearCleanupTimer(room);
    room.cleanupTimer = setTimeout(() => {
      this.deleteRoom(room.id);
    }, EMPTY_ROOM_TTL_MS);
  }

  private clearCleanupTimer(room: BattleshipRoom): void {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private clearTimers(room: BattleshipRoom): void {
    room.timer.stop();
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    for (const t of room.botPlacementTimers) clearTimeout(t);
    room.botPlacementTimers = [];
    for (const t of room.disconnectGraceTimers.values()) clearTimeout(t);
    room.disconnectGraceTimers.clear();
  }

  private deleteRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    this.clearTimers(room);
    this.clearCleanupTimer(room);
    this.rooms.delete(roomId);
  }

  private requireRoom(roomId: string): BattleshipRoom {
    const room = this.getRoom(roomId);
    if (!room) throw new Error('Room not found');
    return room;
  }

  private generateRoomId(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let id = '';
      for (let i = 0; i < 6; i++) {
        id += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(id)) return id;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }
}
