import type { Server } from 'socket.io';
import type { SupabaseAuthService } from '../auth/supabaseAuth.js';
import type { HallOfFameService } from '../hallOfFame.js';
import { ManifestRooms } from './roomManager.js';
export function registerManifestSocket(
  io: Server,
  options: {
    isEnabled: () => boolean;
    auth?: Pick<SupabaseAuthService, 'verifyToken'>;
    hallOfFame?: Pick<
      HallOfFameService,
      'recordMultiplayerElo' | 'getHallOfFame'
    >;
    onManager?: (manager: ManifestRooms) => void;
  },
) {
  const ns = io.of('/manifest'),
    rooms = new ManifestRooms(ns, options.hallOfFame);
  options.onManager?.(rooms);
  ns.on('connection', (s) => {
    let code = '',
      identity = verify(s.handshake.auth?.accessToken);
    function verify(token: unknown) {
      return typeof token === 'string' && token
        ? (options.auth?.verifyToken(token).catch(() => null) ??
            Promise.resolve(null))
        : Promise.resolve(null);
    }
    s.on('auth:identify', async (data) => {
      const version = (identity = verify(data?.accessToken));
      const user = await version,
        r = rooms.rooms.get(code);
      if (version === identity && r) await rooms.identify(r, s.id, user);
    });
    s.on('request', async (msg, ack) => {
      if (typeof ack !== 'function') return;
      try {
        if (!options.isEnabled() && msg?.cmd !== 'leave')
          throw Error('disabled');
        if (msg.cmd === 'join' || msg.cmd === 'create') {
          if (code) throw Error('active');
          const r =
            msg.cmd === 'create'
              ? rooms.create(s.id, msg.name, msg.rules)
              : rooms.join(
                  s.id,
                  msg.name,
                  String(msg.code).trim().toUpperCase(),
                  msg.token,
                );
          code = r.code;
          const m = r.members.find((p) => p.socket === s.id)!;
          const version = identity,
            user = await version;
          if (version === identity) await rooms.identify(r, s.id, user);
          ack({ ok: true, code, token: m.token });
          rooms.publish(r);
          return;
        }
        const r = rooms.rooms.get(code);
        if (!r) throw Error('missing');
        if (msg.cmd === 'leave') {
          rooms.disconnect(r, s.id, true);
          code = '';
        } else rooms.command(r, s.id, msg.cmd, msg.data);
        ack({ ok: true });
      } catch (e) {
        ack({ ok: false, error: e instanceof Error ? e.message : 'invalid' });
      }
    });
    s.on('disconnect', () => {
      const r = rooms.rooms.get(code);
      if (r) rooms.disconnect(r, s.id);
    });
  });
  return () => {
    for (const r of rooms.rooms.values()) rooms.dispose(r);
  };
}
