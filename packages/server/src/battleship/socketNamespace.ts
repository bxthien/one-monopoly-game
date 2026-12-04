import type { CrewId } from '@one-games/battleship-shared';
import type { Namespace, Server, Socket } from 'socket.io';
import {
  normalizeAircraftChoice,
  normalizeShotStyleChoice,
  projectStateForPlayer,
  type BattleshipSettings,
  type ShipPlacementInput,
} from '@one-games/battleship-shared';
import type { BotDifficulty } from './bot.js';
import { BattleshipRoom, BattleshipRoomManager } from './roomManager.js';

const ALLOWED_REACTIONS = new Set(['⚓', '🚢', '💥', '👏', '😂', '🔥']);

function serializeRoom(room: BattleshipRoom) {
  return {
    id: room.id,
    hostId: room.hostId,
    settings: room.settings,
    isGameStarted: room.isGameStarted,
    rematchVotes: room.rematchVotes,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      crew: p.crew,
      isBot: p.isBot,
      ...(p.botDifficulty ? { botDifficulty: p.botDifficulty } : {}),
      isOnline: p.isOnline,
    })),
  };
}

export function registerBattleshipSocket(
  io: Server,
  options?: { isEnabled?: () => boolean }
): {
  namespace: Namespace;
  roomManager: BattleshipRoomManager;
} {
  const nsp = io.of('/battleship');

  const roomManager = new BattleshipRoomManager({
    onLobbyUpdate: (roomId) => {
      const room = roomManager.getRoom(roomId);
      if (room) {
        nsp.to(roomId).emit('room:state', serializeRoom(room));
      }
    },
    onGameInit: (roomId, state) => {
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      for (const [socketId, playerId] of room.socketToPlayer) {
        nsp.to(socketId).emit('game:init', { state: projectStateForPlayer(state, playerId) });
      }
    },
    onGameUpdate: (roomId, state, events) => {
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      for (const [socketId, playerId] of room.socketToPlayer) {
        nsp.to(socketId).emit('game:update', {
          state: projectStateForPlayer(state, playerId),
          events,
        });
      }
    },
    onTimerTick: (roomId, phase, remainingSeconds, playerId) => {
      nsp.to(roomId).emit('game:timer', {
        phase,
        remainingSeconds,
        ...(playerId ? { playerId } : {}),
      });
    },
  });

  nsp.on('connection', (socket: Socket) => {
    socket.on(
      'room:create',
      (
        data: { playerName: string; crew?: CrewId; settings?: Partial<BattleshipSettings> },
        callback?: (res: any) => void
      ) => {
        if (options?.isEnabled && !options.isEnabled()) {
          callback?.({ success: false, error: 'Game is currently disabled by admin.' });
          return;
        }
        try {
          const { room, playerId, sessionToken } = roomManager.createRoom(
            data?.playerName ?? 'Captain ONE',
            socket.id,
            data?.settings,
            data?.crew
          );
          socket.join(room.id);
          const serialized = serializeRoom(room);
          nsp.to(room.id).emit('room:state', serialized);
          callback?.({
            success: true,
            roomId: room.id,
            playerId,
            sessionToken,
            room: serialized,
          });
        } catch (err) {
          callback?.({
            success: false,
            error: err instanceof Error ? err.message : 'Failed to create room',
          });
        }
      }
    );

    socket.on(
      'room:join',
      (
        data: { roomId: string; playerName: string; crew?: CrewId; sessionToken?: string },
        callback?: (res: any) => void
      ) => {
        try {
          const { room, playerId, sessionToken, reconnected, projectedState } =
            roomManager.joinRoom(
              data?.roomId ?? '',
              data?.playerName ?? 'Captain 2',
              socket.id,
              data?.sessionToken,
              data?.crew
            );
          socket.join(room.id);
          const serialized = serializeRoom(room);
          const timerSnapshot = reconnected ? roomManager.getTimerSnapshot(room) : null;
          nsp.to(room.id).emit('room:state', serialized);
          if (reconnected && projectedState) {
            socket.emit('game:init', { state: projectedState });
            if (timerSnapshot) {
              socket.emit('game:timer', timerSnapshot);
            }
          }
          callback?.({
            success: true,
            roomId: room.id,
            playerId,
            sessionToken,
            reconnected,
            room: serialized,
            ...(projectedState ? { state: projectedState } : {}),
            ...(timerSnapshot ? { timer: timerSnapshot } : {}),
          });
        } catch (err) {
          callback?.({
            success: false,
            error: err instanceof Error ? err.message : 'Failed to join room',
          });
        }
      }
    );

    socket.on('room:leave', (data: { roomId: string }, callback?: (res: any) => void) => {
      try {
        const roomId = String(data?.roomId ?? '').toUpperCase();
        roomManager.leaveRoom(roomId, socket.id);
        socket.leave(roomId);
        callback?.({ success: true });
      } catch (err) {
        callback?.({
          success: false,
          error: err instanceof Error ? err.message : 'Failed to leave room',
        });
      }
    });

    socket.on(
      'room:update_settings',
      (data: { roomId: string; settings: Partial<BattleshipSettings> }, callback?: (res: any) => void) => {
        try {
          const roomId = String(data?.roomId ?? '').toUpperCase();
          const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
          if (!playerId) throw new Error('Unauthorized');
          roomManager.updateSettings(roomId, playerId, data?.settings ?? {});
          callback?.({ success: true });
        } catch (err) {
          callback?.({
            success: false,
            error: err instanceof Error ? err.message : 'Failed to update settings',
          });
        }
      }
    );

    socket.on(
      'room:add_bot',
      (data: { roomId: string; difficulty?: BotDifficulty }, callback?: (res: any) => void) => {
        try {
          const roomId = String(data?.roomId ?? '').toUpperCase();
          const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
          if (!playerId) throw new Error('Unauthorized');
          roomManager.addBot(roomId, playerId, data?.difficulty ?? 'captain');
          callback?.({ success: true });
        } catch (err) {
          callback?.({
            success: false,
            error: err instanceof Error ? err.message : 'Failed to add bot',
          });
        }
      }
    );

    socket.on('room:remove_bot', (data: { roomId: string }, callback?: (res: any) => void) => {
      try {
        const roomId = String(data?.roomId ?? '').toUpperCase();
        const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
        if (!playerId) throw new Error('Unauthorized');
        roomManager.removeBot(roomId, playerId);
        callback?.({ success: true });
      } catch (err) {
        callback?.({
          success: false,
          error: err instanceof Error ? err.message : 'Failed to remove bot',
        });
      }
    });

    socket.on('room:start', (data: { roomId: string }, callback?: (res: any) => void) => {
      try {
        const roomId = String(data?.roomId ?? '').toUpperCase();
        const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
        if (!playerId) throw new Error('Unauthorized');
        roomManager.startGame(roomId, playerId);
        callback?.({ success: true });
      } catch (err) {
        callback?.({
          success: false,
          error: err instanceof Error ? err.message : 'Failed to start game',
        });
      }
    });

    socket.on(
      'game:place_fleet',
      (data: { roomId: string; ships: ShipPlacementInput[] }, callback?: (res: any) => void) => {
        try {
          const roomId = String(data?.roomId ?? '').toUpperCase();
          const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
          if (!playerId) throw new Error('Unauthorized');
          roomManager.placeFleet(roomId, playerId, data?.ships ?? []);
          callback?.({ success: true });
        } catch (err) {
          callback?.({
            success: false,
            error: err instanceof Error ? err.message : 'Invalid fleet placement',
          });
        }
      }
    );

    socket.on(
      'game:fire',
      (data: { roomId: string; row: number; col: number; shotStyle?: unknown; aircraft?: unknown }, callback?: (res: any) => void) => {
        try {
          const roomId = String(data?.roomId ?? '').toUpperCase();
          const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
          if (!playerId) throw new Error('Unauthorized');
          roomManager.fireShot(
            roomId, playerId, data?.row, data?.col,
            normalizeShotStyleChoice(data?.shotStyle), normalizeAircraftChoice(data?.aircraft)
          );
          callback?.({ success: true });
        } catch (err) {
          callback?.({
            success: false,
            error: err instanceof Error ? err.message : 'Invalid shot',
          });
        }
      }
    );

    socket.on('game:surrender', (data: { roomId: string }, callback?: (res: any) => void) => {
      try {
        const roomId = String(data?.roomId ?? '').toUpperCase();
        const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
        if (!playerId) throw new Error('Unauthorized');
        roomManager.surrender(roomId, playerId);
        callback?.({ success: true });
      } catch (err) {
        callback?.({
          success: false,
          error: err instanceof Error ? err.message : 'Cannot surrender',
        });
      }
    });

    socket.on('game:rematch', (data: { roomId: string }, callback?: (res: any) => void) => {
      try {
        const roomId = String(data?.roomId ?? '').toUpperCase();
        const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
        if (!playerId) throw new Error('Unauthorized');
        roomManager.requestRematch(roomId, playerId);
        callback?.({ success: true });
      } catch (err) {
        callback?.({
          success: false,
          error: err instanceof Error ? err.message : 'Cannot rematch',
        });
      }
    });

    socket.on(
      'game:reaction',
      (data: { roomId: string; emoji: string }, callback?: (res: any) => void) => {
        const roomId = String(data?.roomId ?? '').toUpperCase();
        const playerId = roomManager.getPlayerIdBySocket(roomId, socket.id);
        if (!playerId || !ALLOWED_REACTIONS.has(data?.emoji)) {
          callback?.({ success: false });
          return;
        }
        nsp.to(roomId).emit('game:reaction', { playerId, emoji: data.emoji });
        callback?.({ success: true });
      }
    );

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });

  return { namespace: nsp, roomManager };
}
