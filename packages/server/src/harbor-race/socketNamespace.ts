import type { Namespace, Server, Socket } from 'socket.io';
import {
  HarborRaceError,
  HarborRaceRoomManager,
  type HarborRaceIdentity,
  type HarborRaceRoomOptions,
} from './roomManager.js';
import type { SupabaseAuthService, VerifiedUser } from '../auth/supabaseAuth.js';
import type { HallOfFameService } from '../hallOfFame.js';

interface NamespaceOptions extends HarborRaceRoomOptions {
  isEnabled?: () => boolean;
  auth?: SupabaseAuthService;
  hallOfFame?: HallOfFameService;
}

interface Payload {
  roomId?: unknown;
  playerId?: unknown;
  playerName?: unknown;
  seatCount?: unknown;
  sessionToken?: unknown;
  knockoutStyle?: unknown;
  options?: unknown;
  moveId?: unknown;
  revision?: unknown;
  round?: unknown;
  emoji?: unknown;
  messageId?: unknown;
}

export function registerHarborRaceSocket(io: Server, options: NamespaceOptions = {}): {
  namespace: Namespace;
  roomManager: HarborRaceRoomManager;
} {
  const namespace = io.of('/harbor-race');

  const socketUserPromise = new Map<string, Promise<VerifiedUser | null>>();
  const socketMembership = new Map<string, { roomId: string; playerId: string }>();
  const roomUsers = new Map<string, Map<string, VerifiedUser>>();
  const settledMatches = new Set<string>();

  const bindSocketUser = (socketId: string, roomId: string, playerId: string) => {
    socketMembership.set(socketId, { roomId, playerId });
    const pending = socketUserPromise.get(socketId);
    if (!pending) return;
    void pending.then((user) => {
      if (!user) return;
      let map = roomUsers.get(roomId);
      if (!map) {
        map = new Map();
        roomUsers.set(roomId, map);
      }
      map.set(playerId, user);
    });
  };

  const roomManager = new HarborRaceRoomManager((room) => {
    broadcast(room.id, 'room:state', room);

    const state = room.state;
    if (options.hallOfFame && state && state.phase === 'finished' && state.winnerId) {
      const matchKey = `${room.id}:${room.round}`;
      if (!settledMatches.has(matchKey)) {
        settledMatches.add(matchKey);
        const userMap = roomUsers.get(room.id);
        const rankedHumans = state.players
          .filter((p) => !p.isBot && userMap?.has(p.id))
          .sort((a, b) => {
            if (a.id === state.winnerId) return -1;
            if (b.id === state.winnerId) return 1;
            const dockedA = a.ships.filter((s) => s.progress >= 52).length;
            const dockedB = b.ships.filter((s) => s.progress >= 52).length;
            if (dockedB !== dockedA) return dockedB - dockedA;
            const progA = a.ships.reduce((sum, s) => sum + Math.max(0, s.progress), 0);
            const progB = b.ships.reduce((sum, s) => sum + Math.max(0, s.progress), 0);
            if (progB !== progA) return progB - progA;
            return (b.stats?.knockouts ?? 0) - (a.stats?.knockouts ?? 0);
          });

        const participants = rankedHumans.map((p, idx) => {
          const user = userMap!.get(p.id)!;
          return {
            userId: user.id,
            name: user.displayName,
            avatarUrl: user.avatarUrl,
            placement: idx + 1,
          };
        });

        if (participants.length >= 2) {
          void options.hallOfFame
            .recordMultiplayerElo('harbor-race', participants)
            .then((results) => {
              if (results.length > 0) {
                broadcast(room.id, 'elo:settled', { gameId: 'harbor-race', results });
              }
            })
            .catch((err) => console.error('[harbor-race] ELO settlement error:', err));
        }
      }
    }
  }, options);

  function broadcast(roomId: string, event: string, payload: unknown): void {
    const sockets = roomManager.connectedSockets(roomId);
    if (sockets.length) namespace.to(sockets).emit(event, payload);
  }

  namespace.on('connection', (socket: Socket) => {
    const verifySocketToken = (token: unknown) => {
      const clean = typeof token === 'string' ? token.trim() : '';
      if (!options.auth || !clean) return;
      const promise = options.auth.verifyToken(clean).catch(() => null);
      socketUserPromise.set(socket.id, promise);
      const member = socketMembership.get(socket.id);
      if (member) {
        bindSocketUser(socket.id, member.roomId, member.playerId);
      }
    };
    verifySocketToken(socket.handshake.auth?.accessToken);

    socket.on('auth:identify', (data?: { accessToken?: unknown }) => {
      verifySocketToken(data?.accessToken);
    });

    const listen = (name: string, action: (payload: Payload) => unknown) => {
      socket.on(name, (payload: unknown, ack?: (result: unknown) => void) => {
        const respond = typeof ack === 'function' ? ack : undefined;
        try {
          const data = payload && typeof payload === 'object' ? payload as Payload : {};
          const result = action(data);
          respond?.({ success: true, ...(result && typeof result === 'object' ? result : {}) });
        } catch (error) {
          const failure = error instanceof HarborRaceError ? error
            : new HarborRaceError('SERVER_ERROR', 'The room could not complete this action.');
          respond?.({ success: false, code: failure.code, error: failure.message });
        }
      });
    };

    const attach = (identity: HarborRaceIdentity) => {
      const { replacedSocketId, ...credentials } = identity;
      bindSocketUser(socket.id, identity.roomId, identity.playerId);
      if (replacedSocketId) {
        namespace.to(replacedSocketId).emit('room:replaced', { roomId: identity.roomId });
      }
      roomManager.publishRoom(identity.roomId);
      return { ...credentials, room: roomManager.snapshot(identity.roomId) };
    };

    listen('room:create', (data) => {
      if (options.isEnabled?.() === false) {
        throw new HarborRaceError('GAME_DISABLED', 'Harbor Race is currently disabled.');
      }
      return attach(roomManager.create(socket.id, data));
    });
    listen('room:join', (data) => attach(roomManager.join(socket.id, data, options.isEnabled?.() !== false)));
    listen('room:leave', ({ roomId }) => roomManager.leave(socket.id, roomId));
    listen('room:options', ({ roomId, options: rules }) => roomManager.configure(socket.id, roomId, rules));
    listen('room:add_bot', ({ roomId }) => roomManager.addBot(socket.id, roomId));
    listen('room:remove_bot', ({ roomId, playerId }) => roomManager.removeBot(socket.id, roomId, playerId));
    listen('room:set_style', ({ roomId, knockoutStyle }) => roomManager.setStyle(socket.id, roomId, knockoutStyle));
    listen('room:start', ({ roomId }) => roomManager.start(socket.id, roomId));
    listen('game:roll', ({ roomId, revision, round }) => roomManager.roll(socket.id, roomId, revision, round));
    listen('game:move', ({ roomId, moveId, revision, round }) => roomManager.move(socket.id, roomId, moveId, revision, round));
    listen('game:rematch', ({ roomId }) => roomManager.rematch(socket.id, roomId));
    listen('game:reaction', ({ roomId, emoji }) => {
      const sender = roomManager.social(socket.id, roomId, 'reaction', emoji);
      broadcast(sender.roomId, 'game:reaction', { ...sender, emoji });
    });
    listen('game:quick_chat', ({ roomId, messageId }) => {
      const sender = roomManager.social(socket.id, roomId, 'quick_chat', messageId);
      broadcast(sender.roomId, 'game:quick_chat', { ...sender, messageId });
    });
    socket.on('disconnect', () => {
      socketUserPromise.delete(socket.id);
      socketMembership.delete(socket.id);
      roomManager.disconnect(socket.id);
    });
  });

  return { namespace, roomManager };
}
