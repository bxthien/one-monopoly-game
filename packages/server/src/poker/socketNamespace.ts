import type { Server } from 'socket.io';
import { PokerRooms } from './roomManager.js';
export function registerPokerSocket(io: Server, isEnabled: () => boolean) {
  const ns = io.of('/poker'),
    manager = new PokerRooms(ns);
  ns.use((_s, next) => (isEnabled() ? next() : next(Error('disabled'))));
  ns.on('connection', (socket) => {
    let code = '';
    socket.on('request', (msg, ack) => {
      if (typeof ack !== 'function') return;
      try {
        if (!isEnabled()) throw Error('disabled');
        if (msg.cmd === 'create' || msg.cmd === 'join') {
          if (code) throw Error('seat');
          const room =
            msg.cmd === 'create'
              ? manager.create(socket.id, msg.name, msg.options)
              : manager.join(
                  String(msg.code).toUpperCase(),
                  socket.id,
                  msg.name,
                  msg.token,
                );
          code = room.code;
          const m = room.members.find((p) => p.socket === socket.id)!;
          ack({ ok: true, code, token: m.token });
          manager.publish(room);
          return;
        }
        const room = manager.rooms.get(code);
        if (!room) throw Error('room');
        if (msg.cmd === 'leave') {
          manager.disconnect(room, socket.id, true);
          code = '';
        } else manager.command(room, socket.id, msg.cmd, msg.data);
        ack({ ok: true });
      } catch (e) {
        ack({
          ok: false,
          error: e instanceof Error ? e.message : 'unavailable',
        });
      }
    });
    socket.on('disconnect', () => {
      const r = manager.rooms.get(code);
      if (r) manager.disconnect(r, socket.id);
    });
  });
  return () => {
    for (const r of manager.rooms.values()) manager.dispose(r);
  };
}
