import { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { type FreightRivalStyle, GameAction, type GameSettings, isValidReaction, VesselToken } from '@one-monopoly/shared';
import { gameStateForPlayer, getTimerPlayerId, publicGameEvents, Room, RoomManager } from './roomManager.js';

// Kept public here for callers consuming the socket projection directly.
export { gameStateForPlayer } from './roomManager.js';

export function setupSocketServer(
  httpServer: HttpServer,
  options?: { isEnabled?: () => boolean }
): { io: Server; roomManager: RoomManager } {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  const ALLOWED_QUICK_CHAT_IDS = new Set(['charter', 'trade', 'storm', 'hurry', 'nice', 'gg']);

  const serializeRoom = (room: Room) => ({
    id: room.id,
    hostId: room.hostId,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      token: p.token,
      ...(p.freightRivalStyle && { freightRivalStyle: p.freightRivalStyle }),
      isReady: p.isReady,
      isOnline: p.isOnline,
      isBot: roomManager.isBot(room, p.id),
    })),
    isGameStarted: room.isGameStarted,
    hasActiveGame: !!room.gameState,
    spectatorCount: room.spectators.size,
  });

  const roomManager = new RoomManager({
    onBroadcastUpdate: (roomId, state, events) => {
      const room = roomManager.getRoom(roomId);
      if (!room) return;
      const publicEvents = publicGameEvents(events);
      for (const [socketId, playerId] of room.socketToPlayer) {
        io.to(socketId).emit('game:update', { state: gameStateForPlayer(state, playerId), events: publicEvents });
      }
      if (room.spectators.size > 0) {
        const spectatorState = gameStateForPlayer(state, undefined);
        for (const socketId of room.spectators.keys()) {
          io.to(socketId).emit('game:update', { state: spectatorState, events: publicEvents });
        }
      }
    },
    onTimerTick: (roomId, remainingSeconds, playerId) => {
      io.to(roomId).emit('game:timer', { remainingSeconds, playerId });
    },
    onLobbyUpdate: (roomId) => {
      const room = roomManager.getRoom(roomId);
      if (room) {
        io.to(roomId).emit('room:state', serializeRoom(room));
      }
    },
  });

  io.on('connection', (socket: Socket) => {
    const CREATE_COOLDOWN_MS = 2000;
    const JOIN_COOLDOWN_MS = 1000;
    let lastCreateAt = 0;
    let lastJoinAt = 0;

    // 1. Create Room
    socket.on(
      'room:create',
      (
        data: { playerName: string; token: VesselToken },
        callback?: (res: any) => void
      ) => {
        if (options?.isEnabled && !options.isEnabled()) {
          callback?.({ success: false, error: 'Game is currently disabled by admin.' });
          return;
        }
        const now = Date.now();
        if (now - lastCreateAt < CREATE_COOLDOWN_MS) {
          callback?.({ success: false, error: 'Thao tác quá nhanh. Vui lòng thử lại sau giây lát!' });
          return;
        }
        lastCreateAt = now;
        try {
          const { room, sessionToken, playerId } = roomManager.createRoom(
            data.playerName,
            data.token,
            socket.id
          );
          socket.join(room.id);
          const serialized = serializeRoom(room);
          io.to(room.id).emit('room:state', serialized);
          if (callback) {
            callback({
              success: true,
              roomId: room.id,
              playerId,
              sessionToken,
              room: serialized,
            });
          }
        } catch (err) {
          callback?.({ success: false, error: err instanceof Error ? err.message : 'Không thể tạo phòng!' });
        }
      }
    );

    // 2. Join Room (or Reconnect)
    socket.on(
      'room:join',
      (
        data: {
          roomId: string;
          playerName: string;
          token: VesselToken;
          sessionToken?: string;
        },
        callback?: (res: any) => void
      ) => {
        const now = Date.now();
        if (!data?.sessionToken && now - lastJoinAt < JOIN_COOLDOWN_MS) {
          callback?.({ success: false, error: 'Thao tác quá nhanh. Vui lòng chờ 1 giây!' });
          return;
        }
        lastJoinAt = now;
        const result = roomManager.joinRoom(
          data.roomId,
          data.playerName,
          data.token,
          socket.id,
          data.sessionToken
        );

        if (!result.success || !result.room) {
          if (callback) callback({ success: false, error: result.error });
          return;
        }

        socket.join(result.room.id);
        const serialized = serializeRoom(result.room);
        io.to(result.room.id).emit('room:state', serialized);

        // If reconnecting to an ongoing game, send latest GameState
        const state = result.room.gameState && gameStateForPlayer(result.room.gameState, result.playerId);
        if (result.isReconnect && state) {
          socket.emit('game:init', {
            state,
          });
          if (result.room.timer && !state.winnerId) {
            socket.emit('game:timer', {
              remainingSeconds: result.room.timer.getRemainingSeconds(),
              playerId: getTimerPlayerId(state),
            });
          }
        }

        if (callback) {
          callback({
            success: true,
            roomId: result.room.id,
            playerId: result.playerId,
            sessionToken: result.sessionToken,
            room: serialized,
            isReconnect: result.isReconnect,
            gameState: state,
          });
        }
      }
    );

    // 3. Ready Toggle
    socket.on(
      'room:ready',
      (data: { roomId: string; playerId: string; isReady: boolean }) => {
        roomManager.setReady(data.roomId, data.playerId, data.isReady);
      }
    );

    // 4. Start Game
    socket.on(
      'room:start',
      (data: { roomId: string; playerId: string; mode?: 'classic' | 'logistics'; rivalStyle?: FreightRivalStyle; settings?: GameSettings }, callback?: (res: any) => void) => {
        const seat = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId)?.socketToPlayer.get(socket.id) : undefined;
        const result = seat && seat === data.playerId
          ? roomManager.startGame(data.roomId, seat, data.mode === 'classic' ? 'classic' : 'logistics', data.rivalStyle, data.settings)
          : { success: false, error: 'Kết nối này không đại diện cho phòng trưởng.' };
        if (callback) callback(result);
      }
    );

    // 4b. Rematch (return everyone to the same room lobby after game over)
    socket.on(
      'room:rematch',
      (data: { roomId: string; playerId: string }, callback?: (res: any) => void) => {
        const room = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId) : undefined;
        const callerId = room?.socketToPlayer.get(socket.id);
        if (!room || !callerId || callerId !== data.playerId) {
          callback?.({ success: false, error: 'Kết nối này không đại diện cho chủ phòng.' });
          return;
        }
        const res = roomManager.rematchRoom(room.id, callerId);
        if (res.success && res.room) {
          const serialized = serializeRoom(res.room);
          io.to(room.id).emit('room:rematch', { room: serialized });
          io.to(room.id).emit('room:state', serialized);
        }
        callback?.({ success: res.success, error: res.error });
      }
    );

    // 4c. Add / Remove Bot in Lobby (Host only)
    socket.on(
      'room:add-bot',
      (data: { roomId: string; playerId: string }, callback?: (res: any) => void) => {
        const room = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId) : undefined;
        const callerId = room?.socketToPlayer.get(socket.id);
        if (!room || !callerId || callerId !== data.playerId) {
          callback?.({ success: false, error: 'Kết nối này không đại diện cho chủ phòng.' });
          return;
        }
        callback?.(roomManager.addBot(room.id, callerId));
      }
    );

    socket.on(
      'room:remove-bot',
      (data: { roomId: string; playerId: string; botId: string }, callback?: (res: any) => void) => {
        const room = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId) : undefined;
        const callerId = room?.socketToPlayer.get(socket.id);
        if (!room || !callerId || callerId !== data.playerId || typeof data.botId !== 'string') {
          callback?.({ success: false, error: 'Kết nối này không đại diện cho chủ phòng.' });
          return;
        }
        callback?.(roomManager.removeBot(room.id, callerId, data.botId));
      }
    );

    socket.on(
      'room:kick-player',
      (
        data: { roomId: string; playerId: string; targetPlayerId: string },
        callback?: (res: any) => void
      ) => {
        const room = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId) : undefined;
        const callerId = room?.socketToPlayer.get(socket.id);
        if (
          !room ||
          !callerId ||
          callerId !== data.playerId ||
          typeof data.targetPlayerId !== 'string'
        ) {
          callback?.({ success: false, error: 'Kết nối này không đại diện cho chủ phòng.' });
          return;
        }
        const res = roomManager.kickPlayer(room.id, callerId, data.targetPlayerId);
        if (res.success && res.kickedSocketId) {
          const kickedSocket = io.sockets.sockets.get(res.kickedSocketId);
          if (kickedSocket) {
            kickedSocket.leave(room.id);
            kickedSocket.emit('room:kicked', { roomId: room.id });
          }
        }
        callback?.({ success: res.success, error: res.error });
      }
    );

    // 5. Game Action
    socket.on(
      'game:action',
      (
        data: { roomId: string; playerId: string; action: GameAction },
        callback?: (res: any) => void
      ) => {
        const result = roomManager.dispatchSocketAction(socket.id, data);
        if (callback) callback(result);
      }
    );

    // 6. Quick Reaction / Emote & Quick Chat (Players + Spectators)
    socket.on(
      'game:reaction',
      (data: { roomId: string; playerId: string; emoji: string }) => {
        const room = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId) : undefined;
        if (!room || typeof data.emoji !== 'string' || !isValidReaction(data.emoji)) return;
        const sender = room.socketToPlayer.get(socket.id);
        if (sender) {
          io.to(room.id).emit('game:reaction', { playerId: sender, emoji: data.emoji });
          return;
        }
        const spectator = room.spectators.get(socket.id);
        if (spectator) {
          io.to(room.id).emit('game:reaction', {
            playerId: spectator.id,
            senderName: spectator.name,
            isSpectator: true,
            emoji: data.emoji,
          });
        }
      }
    );

    socket.on(
      'game:quick-chat',
      (data: { roomId: string; playerId: string; phraseId: string }) => {
        const room = typeof data?.roomId === 'string' ? roomManager.getRoom(data.roomId) : undefined;
        if (!room || typeof data.phraseId !== 'string' || !ALLOWED_QUICK_CHAT_IDS.has(data.phraseId)) return;
        const sender = room.socketToPlayer.get(socket.id);
        if (sender) {
          io.to(room.id).emit('game:quick-chat', { playerId: sender, phraseId: data.phraseId });
          return;
        }
        const spectator = room.spectators.get(socket.id);
        if (spectator) {
          io.to(room.id).emit('game:quick-chat', {
            playerId: spectator.id,
            senderName: spectator.name,
            isSpectator: true,
            phraseId: data.phraseId,
          });
        }
      }
    );

    // 6b. Live Spectator Mode (Join / Leave)
    socket.on(
      'room:spectate',
      (data: { roomId: string; viewerName?: string }, callback?: (res: any) => void) => {
        const now = Date.now();
        if (now - lastJoinAt < JOIN_COOLDOWN_MS) {
          callback?.({ success: false, error: 'Thao tác quá nhanh. Vui lòng chờ 1 giây!' });
          return;
        }
        lastJoinAt = now;
        if (typeof data?.roomId !== 'string' || !data.roomId.trim()) {
          callback?.({ success: false, error: 'Vui lòng nhập mã phòng hợp lệ!' });
          return;
        }
        const result = roomManager.joinAsSpectator(data.roomId, data.viewerName ?? '', socket.id);
        if (!result.success || !result.room) {
          callback?.({ success: false, error: result.error });
          return;
        }

        socket.join(result.room.id);
        const serialized = serializeRoom(result.room);
        io.to(result.room.id).emit('room:state', serialized);

        if (result.room.isGameStarted && result.room.gameState) {
          const spectatorState = gameStateForPlayer(result.room.gameState, undefined);
          socket.emit('game:init', { state: spectatorState });
          if (result.room.timer && !spectatorState.winnerId) {
            socket.emit('game:timer', {
              remainingSeconds: result.room.timer.getRemainingSeconds(),
              playerId: getTimerPlayerId(spectatorState),
            });
          }
        }

        callback?.({
          success: true,
          roomId: result.room.id,
          spectatorId: result.spectatorId,
          viewerName: result.viewerName,
          room: serialized,
        });
      }
    );

    socket.on('room:leave-spectate', () => {
      const leftRoomId = roomManager.leaveSpectator(socket.id);
      if (leftRoomId) {
        socket.leave(leftRoomId);
      }
    });

    // 7. Disconnect
    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });

  return { io, roomManager };
}
