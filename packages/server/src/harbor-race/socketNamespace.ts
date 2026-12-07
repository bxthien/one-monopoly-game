import type { Namespace, Server, Socket } from 'socket.io';
import {
  HarborRaceError,
  HarborRaceRoomManager,
  type HarborRaceIdentity,
  type HarborRaceRoomOptions,
} from './roomManager.js';

interface NamespaceOptions extends HarborRaceRoomOptions {
  isEnabled?: () => boolean;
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
  const roomManager = new HarborRaceRoomManager((room) => {
    broadcast(room.id, 'room:state', room);
  }, options);

  function broadcast(roomId: string, event: string, payload: unknown): void {
    const sockets = roomManager.connectedSockets(roomId);
    if (sockets.length) namespace.to(sockets).emit(event, payload);
  }

  namespace.on('connection', (socket: Socket) => {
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
    socket.on('disconnect', () => roomManager.disconnect(socket.id));
  });

  return { namespace, roomManager };
}
