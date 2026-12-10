import { useState, useRef, useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  advanceStreet,
  applyAction,
  botAction,
  createTable,
  startHand,
  sanitizeStateForSeat,
  getLegalActions,
  personalities,
  type BotPersonality,
  type PokerState,
  type PokerAction,
  type PublicPokerState,
  type TableOptions,
  type EloResultEntry,
  type RankTierId,
} from '@one-games/poker-shared';
export interface RoomMemberView {
  name: string;
  ready: boolean;
  bot: BotPersonality | null;
  connected: boolean;
  userId?: string | null;
  avatarUrl?: string | null;
  elo?: number | null;
  tier?: RankTierId | null;
}
export interface RoomView {
  code: string;
  seat: number;
  host: boolean;
  deadline: number;
  ranked?: boolean;
  rankedReason?: 'ok' | 'rebuy_enabled' | 'need_two_signed_in';
  eloSummary?: EloResultEntry[] | null;
  members: RoomMemberView[];
  options: TableOptions;
  state: PublicPokerState | null;
}
export function usePokerRoom(
  accessToken?: string | null,
  onEloSettled?: () => void,
) {
  const [solo, setSolo] = useState<PokerState | null>(null),
    [room, setRoom] = useState<RoomView | null>(null),
    [error, setError] = useState(''),
    [deadline, setDeadline] = useState(0);
  const [reaction, setReaction] = useState<{
    seat: number;
    text: string;
    at: number;
  } | null>(null);
  const socket = useRef<Socket | null>(null),
    cool = useRef(0),
    tokenRef = useRef<string | null>(accessToken ?? null),
    settledRef = useRef<string>('');
  tokenRef.current = accessToken ?? null;
  function request(cmd: string, data?: unknown) {
    socket.current?.emit(
      'request',
      { cmd, data },
      (res: { ok: boolean; error: string }) => {
        if (!res.ok) setError(res.error);
      },
    );
  }
  function connect(
    cmd: string,
    name: string,
    code: string,
    options?: TableOptions,
    token?: string,
  ) {
    socket.current?.disconnect();
    setError('');
    const origin =
      (
        import.meta as ImportMeta & { env?: Record<string, string> }
      ).env?.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
    const sk = io(origin + '/poker', {
      autoConnect: false,
      auth: tokenRef.current ? { accessToken: tokenRef.current } : undefined,
    });
    socket.current = sk;
    sk.on('table', (next: RoomView) => {
      setRoom(next);
      if (next.eloSummary?.length) {
        const sig = next.code + ':' + next.eloSummary.map((r) => r.eloAfter).join(',');
        if (settledRef.current !== sig) {
          settledRef.current = sig;
          onEloSettled?.();
        }
      }
    });
    sk.on('reaction', (v) => setReaction({ ...v, at: Date.now() }));
    sk.on('connect_error', () => setError('connection'));
    sk.on('disconnect', () => setError('connection'));
    sk.on('connect', () =>
      sk.emit(
        'request',
        {
          cmd: token ? 'join' : cmd,
          name,
          code,
          options,
          token,
          accessToken: tokenRef.current ?? undefined,
        },
        (res: { ok: boolean; token: string; code: string; error: string }) => {
          if (!res.ok) {
            sk.disconnect();
            sessionStorage.removeItem('royale.session');
            setRoom(null);
            setError(res.error);
            return;
          }
          setError('');
          token = res.token;
          code = res.code;
          sessionStorage.setItem(
            'royale.session',
            JSON.stringify({ token, code, name }),
          );
        },
      ),
    );
    sk.connect();
  }
  useEffect(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem('royale.session') ?? 'null');
      const invite = new URLSearchParams(location.search).get('room');
      if (v && (!invite || invite === v.code))
        connect('join', v.name, v.code, undefined, v.token);
    } catch {}
    return () => {
      socket.current?.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!solo || solo.phase === 'showdown') return;
    const p = solo.seats[solo.actor],
      ms = solo.allInRunout
        ? 1250
        : p.bot
          ? 750 + Math.random() * 850
          : solo.options.timer * 1000;
    setDeadline(ms ? Date.now() + ms : 0);
    if (!ms) return;
    const id = setTimeout(
      () =>
        setSolo((s) =>
          s !== solo
            ? s
            : s.allInRunout
              ? advanceStreet(s)
              : applyAction(
                  s,
                  s.actor,
                  p.bot
                    ? botAction(s)
                    : {
                        type: getLegalActions(s, s.actor).owed
                          ? 'fold'
                          : 'check',
                      },
                ),
        ),
      ms,
    );
    return () => clearTimeout(id);
  }, [solo]);
  function leave() {
    request('leave');
    socket.current?.disconnect();
    socket.current = null;
    sessionStorage.removeItem('royale.session');
    setRoom(null);
    setSolo(null);
    setError('');
  }
  function startSolo(options: TableOptions, name: string) {
    leave();
    setSolo(
      startHand(
        createTable(
          [
            { name },
            ...personalities
              .slice(0, options.seats - 1)
              .map((bot) => ({ name: bot, bot })),
          ],
          options,
        ),
      ),
    );
  }
  function action(a: PokerAction) {
    if (solo) {
      if (solo.actor === 0) setSolo(applyAction(solo, 0, a));
    } else request('action', a);
  }
  function react(text: string) {
    if (Date.now() - cool.current < 3000) return;
    cool.current = Date.now();
    if (room) request('reaction', text);
    else setReaction({ seat: 0, text, at: Date.now() });
  }
  return {
    state: solo ? sanitizeStateForSeat(solo, 0) : room?.state,
    room,
    seat: room?.seat ?? 0,
    deadline: room?.deadline ?? deadline,
    error,
    reaction,
    request,
    connect,
    leave,
    startSolo,
    action,
    react,
    next: () => (solo ? setSolo(startHand(solo)) : request('next')),
  };
}
