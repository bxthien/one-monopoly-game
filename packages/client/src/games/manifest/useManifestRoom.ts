import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  applyMove,
  botMove,
  dealGame,
  project,
  type BotLevel,
  type ManifestRules,
  type ManifestState,
  type ProjectedManifestState,
  type Move,
} from '@one-games/manifest-shared';
import type { RankTierId } from '@one-games/poker-shared';
import {
  getCurrentAccessToken,
  onAccessTokenChange,
} from '../../auth/supabaseClient.js';
export interface ManifestEloDelta {
  seat: number;
  userId: string;
  name: string;
  placement: number;
  eloBefore: number;
  eloAfter: number;
  delta: number;
  tierBefore: RankTierId;
  tierAfter: RankTierId;
}
interface Member {
  name: string;
  bot: BotLevel | null;
  avatar: string | null;
  elo: number | null;
  tier: RankTierId;
  ranked: boolean;
  connected: boolean;
}
export interface Table {
  code: string;
  seat: number;
  host: boolean;
  match: number;
  rules: ManifestRules;
  deadline: number;
  voted: boolean;
  votes: number;
  eloResults: ManifestEloDelta[] | null;
  members: Member[];
  game: ProjectedManifestState | null;
}
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
export function useManifestRoom(onEloSettled?: () => void) {
  const onEloRef = useRef(onEloSettled);
  onEloRef.current = onEloSettled;
  const [room, setRoom] = useState<Table | null>(null),
    [solo, setSolo] = useState<ManifestState | null>(null),
    [crew, setCrew] = useState<Member[]>([]),
    [clock, setClock] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [signal, setSignal] = useState<{
    seat: number;
    index: number;
    at: number;
  } | null>(null);
  const sk = useRef<Socket | null>(null),
    cool = useRef(0);
  function request(cmd: string, data?: unknown) {
    setError('');
    sk.current
      ?.timeout(6000)
      .emit(
        'request',
        { cmd, data },
        (err: unknown, r: { ok: boolean; error?: string }) => {
          if (err || !r?.ok) setError(r?.error ?? 'offline');
        },
      );
  }
  function connect(
    cmd: 'join' | 'create',
    name: string,
    code: string,
    rules?: ManifestRules,
    token?: string,
  ) {
    sk.current?.removeAllListeners().disconnect();
    setError('');
    setBusy(true);
    const origin =
      (
        import.meta as ImportMeta & { env?: Record<string, string> }
      ).env?.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
    const socket = io(origin + '/manifest', {
      autoConnect: false,
      auth: (cb) => cb({ accessToken: getCurrentAccessToken() }),
    });
    sk.current = socket;
    socket.on('table', (v) => {
      setRoom(v);
      setBusy(false);
    });
    socket.on('elo:settled', () => {
      onEloRef.current?.();
    });
    socket.on('social', (v) => setSignal({ ...v, at: Date.now() }));
    socket.on('disconnect', () => setError('offline'));
    socket.on('connect_error', () => {
      setError('offline');
      setBusy(false);
    });
    socket.on('replaced', () => {
      leave(false);
      setError('expired');
    });
    socket.on('connect', () =>
      socket
        .timeout(6500)
        .emit(
          'request',
          { cmd: token ? 'join' : cmd, name, code, rules, token },
          (
            err: unknown,
            r: { ok: boolean; code: string; token: string; error?: string },
          ) => {
            if (sk.current !== socket) return;
            setBusy(false);
            if (err || !r?.ok) {
              socket.removeAllListeners().disconnect();
              sk.current = null;
              setRoom(null);
              sessionStorage.removeItem('one.manifest.room');
              setError(r?.error ?? 'offline');
              return;
            }
            setError('');
            code = r.code;
            token = r.token;
            sessionStorage.setItem(
              'one.manifest.room',
              JSON.stringify({ code, token, name }),
            );
          },
        ),
    );
    socket.connect();
  }
  useEffect(() => {
    try {
      const v = JSON.parse(
          sessionStorage.getItem('one.manifest.room') ?? 'null',
        ),
        invite = new URLSearchParams(location.search).get('room');
      if (v && (!invite || invite === v.code))
        connect('join', v.name, v.code, undefined, v.token);
    } catch {}
    const off = onAccessTokenChange((accessToken) =>
      sk.current?.emit('auth:identify', { accessToken }),
    );
    return () => {
      off();
      sk.current?.removeAllListeners().disconnect();
      sk.current = null;
    };
  }, []);
  function leave(send = true) {
    if (send && room) request('leave');
    sk.current?.removeAllListeners().disconnect();
    sk.current = null;
    sessionStorage.removeItem('one.manifest.room');
    setRoom(null);
    setSolo(null);
    setBusy(false);
    setError('');
    setSignal(null);
  }
  function start(
    name: string,
    rules: ManifestRules,
    n: number,
    level: BotLevel,
    avatar: string | null = null,
    playerRank?: { elo: number; tier: RankTierId } | null,
  ) {
    leave();
    setCrew(
      Array.from({ length: n }, (_, i) => ({
        name: i ? ['', 'Mika', 'An', 'Rio', 'Sora', 'Min'][i] : name,
        bot: i ? level : null,
        avatar: i ? null : avatar,
        elo: i ? null : (playerRank?.elo ?? null),
        tier: i ? 'bronze' : (playerRank?.tier ?? 'bronze'),
        ranked: !i && !!playerRank,
        connected: true,
      })),
    );
    setSolo(dealGame(n, rules, seed()));
  }
  useEffect(() => {
    if (!solo || solo.phase !== 'play') return;
    const bot = crew[solo.turn].bot;
    const delay = bot ? 1000 + Math.random() * 400 : solo.rules.timer * 1000;
    setClock(delay ? Date.now() + delay : 0);
    if (!delay) return;
    const id = setTimeout(
      () =>
        setSolo((g) => {
          if (!g || g.turnNumber !== solo.turnNumber || g.phase !== 'play')
            return g;
          return applyMove(
            g,
            g.turn,
            bot ? botMove(g, g.turn, bot) : { type: 'timeout' },
          );
        }),
      delay,
    );
    return () => clearTimeout(id);
  }, [
    solo?.turnNumber,
    solo?.round,
    solo?.phase,
    crew,
    solo && crew[solo.turn].bot ? solo.revision : 0,
  ]);
  useEffect(() => {
    if (!solo || solo.phase !== 'play' || solo.vulnerable === null) return;
    const j = crew.findIndex(
      (p, i) => p.bot === 'admiral' && i !== solo.vulnerable,
    );
    if (j < 0) return;
    const id = setTimeout(
      () =>
        setSolo((g) =>
          g?.vulnerable === solo.vulnerable && g?.phase === 'play'
            ? applyMove(g, j, { type: 'catch' })
            : g,
        ),
      740,
    );
    return () => clearTimeout(id);
  }, [solo?.vulnerable, solo?.revision, crew]);
  const table: Table | null = solo
    ? {
        code: '',
        match: 1,
        seat: 0,
        host: true,
        rules: solo.rules,
        deadline: clock,
        votes: 0,
        voted: false,
        eloResults: null,
        members: crew,
        game: project(solo, 0),
      }
    : room;
  function move(move: Move) {
    setError('');
    if (solo) {
      try {
        setSolo(applyMove(solo, 0, move));
      } catch {
        setError('invalid');
      }
    } else if (room?.game)
      request('move', {
        move,
        match: room.match,
        revision: room.game.revision,
      });
  }
  function next() {
    if (solo)
      setSolo(
        dealGame(
          crew.length,
          solo.rules,
          seed(),
          solo.phase === 'round' ? solo : undefined,
        ),
      );
    else request(room?.game?.phase === 'round' ? 'next' : 'vote');
  }
  function social(index: number) {
    if (Date.now() - cool.current < 1800) return;
    cool.current = Date.now();
    if (room) request('social', index);
    else setSignal({ seat: 0, index, at: Date.now() });
  }
  return {
    table,
    move,
    request,
    connect,
    start,
    leave,
    next,
    social,
    signal,
    error,
    busy,
  };
}
