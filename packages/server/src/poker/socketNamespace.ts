import type { Server } from 'socket.io';
import type { SupabaseAuthService } from '../auth/supabaseAuth.js';
import type { PokerEloStore } from './eloStore.js';
import type { HallOfFameService } from '../hallOfFame.js';
import { PokerRooms, type MemberAuthInfo } from './roomManager.js';

export interface PokerSocketDeps {
  auth?: SupabaseAuthService;
  eloStore?: PokerEloStore;
  hallOfFame?: Pick<
    HallOfFameService,
    'recordMonthlyMultiplayerElo' | 'appendMatchHistory'
  >;
  onManager?: (manager: PokerRooms) => void;
}

export function registerPokerSocket(
  io: Server,
  isEnabled: () => boolean,
  deps?: PokerSocketDeps,
) {
  const ns = io.of('/poker'),
    manager = new PokerRooms(
      ns,
      deps?.eloStore,
      deps?.hallOfFame
        ? (participants) => deps.hallOfFame!.recordMonthlyMultiplayerElo('poker', participants)
        : undefined,
      deps?.hallOfFame
        ? (results) =>
            deps.hallOfFame!.appendMatchHistory(
              results.map((r) => ({
                userId: r.userId,
                gameId: 'poker' as const,
                metricMode: 'elo' as const,
                placement: r.placement,
                playersCount: results.length,
                eloBefore: r.eloBefore,
                eloAfter: r.eloAfter,
                delta: r.delta,
                score: null,
              })),
            )
        : undefined,
    );
  deps?.onManager?.(manager);
  ns.use((_s, next) => (isEnabled() ? next() : next(Error('disabled'))));

  const resolveMemberAuth = async (accessToken: unknown): Promise<MemberAuthInfo | null> => {
    if (!deps?.auth || !deps?.eloStore || typeof accessToken !== 'string' || !accessToken) {
      return null;
    }
    const verified = await deps.auth.verifyToken(accessToken);
    if (!verified) return null;
    const summary = await deps.eloStore.ensureProfile(verified);
    return {
      userId: summary.userId,
      displayName: summary.displayName,
      avatarUrl: summary.avatarUrl,
      elo: summary.elo,
      tier: summary.tier,
    };
  };

  ns.on('connection', (socket) => {
    let code = '';
    let latestToken: unknown = (socket.handshake.auth as Record<string, unknown> | undefined)
      ?.accessToken;

    socket.on('auth:identify', async (data?: { accessToken?: unknown }) => {
      if (!data?.accessToken) return;
      latestToken = data.accessToken;
      if (!code) return;
      const room = manager.rooms.get(code);
      if (!room) return;
      const auth = await resolveMemberAuth(data.accessToken);
      if (auth) manager.identify(room, socket.id, auth);
    });

    socket.on('request', async (msg, ack) => {
      if (typeof ack !== 'function') return;
      try {
        if (!isEnabled()) throw Error('disabled');
        if (msg.cmd === 'create' || msg.cmd === 'join') {
          if (code) throw Error('seat');
          const auth = await resolveMemberAuth(msg.accessToken ?? latestToken);
          const room =
            msg.cmd === 'create'
              ? manager.create(socket.id, msg.name, msg.options, auth)
              : manager.join(
                  String(msg.code).toUpperCase(),
                  socket.id,
                  msg.name,
                  msg.token,
                  auth,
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
