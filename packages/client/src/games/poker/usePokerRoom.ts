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
import {
  getCurrentAccessToken,
  onAccessTokenChange,
} from '../../auth/supabaseClient.js';
export const POKER_EMOTES = [
  '👏',
  '🕶️',
  '🔥',
  '😅',
  '🥂',
  '😂',
  '💀',
  '🤑',
  '😈',
  '🙏',
] as const;

export type PokerThrowItem =
  | 'tomato'
  | 'hammer'
  | 'bow'
  | 'bomb'
  | 'egg'
  | 'rose';

export const POKER_THROWS: ReadonlyArray<{
  id: PokerThrowItem;
  emoji: string;
  impact: string;
  sound: string;
  spin: boolean;
  labelKey:
    | 'throwTomato'
    | 'throwHammer'
    | 'throwBow'
    | 'throwBomb'
    | 'throwEgg'
    | 'throwRose';
}> = [
  { id: 'tomato', emoji: '🍅', impact: '💥', sound: 'splat', spin: true, labelKey: 'throwTomato' },
  { id: 'hammer', emoji: '🔨', impact: '💫', sound: 'whack', spin: true, labelKey: 'throwHammer' },
  { id: 'bow', emoji: '🏹', impact: '🎯', sound: 'twang', spin: false, labelKey: 'throwBow' },
  { id: 'bomb', emoji: '💣', impact: '🔥', sound: 'boom', spin: true, labelKey: 'throwBomb' },
  { id: 'egg', emoji: '🥚', impact: '🍳', sound: 'splat', spin: true, labelKey: 'throwEgg' },
  { id: 'rose', emoji: '🌹', impact: '✨', sound: 'rose', spin: false, labelKey: 'throwRose' },
];

export interface PokerThrowEvent {
  id: string;
  from: number;
  to: number;
  item: PokerThrowItem;
  at: number;
}

export interface PokerReactionBurst {
  id: string;
  seat: number;
  text: string;
  at: number;
  dx: number;
  rot: number;
}

export interface PokerChatMessage {
  id: string;
  seat: number;
  name: string;
  text: string;
  at: number;
}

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
  const [reactions, setReactions] = useState<PokerReactionBurst[]>([]);
  const [messages, setMessages] = useState<PokerChatMessage[]>([]);
  const [throws, setThrows] = useState<PokerThrowEvent[]>([]);
  const socket = useRef<Socket | null>(null),
    cool = useRef(0),
    chatCool = useRef(0),
    throwCool = useRef(0),
    localSeq = useRef(0),
    tokenRef = useRef<string | null>(accessToken ?? null),
    settledRef = useRef<string>('');
  tokenRef.current = accessToken ?? null;
  function pushThrow(ev: PokerThrowEvent) {
    const now = ev.at ?? Date.now();
    setThrows((prev) => [
      ...prev.filter((item) => now - item.at < 1800).slice(-19),
      { ...ev, at: now },
    ]);
  }
  function pushReaction(seat: number, text: string, id?: string, at?: number) {
    const now = at ?? Date.now();
    const burst: PokerReactionBurst = {
      id: id ?? `r-${now}-${++localSeq.current}`,
      seat,
      text,
      at: now,
      dx: Math.round((Math.random() - 0.5) * 56),
      rot: Math.round((Math.random() - 0.5) * 32),
    };
    setReactions((prev) => [
      ...prev.filter((item) => now - item.at < 2400).slice(-29),
      burst,
    ]);
  }
  function pushMessage(msg: PokerChatMessage) {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev.slice(-59), msg];
    });
  }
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
      auth: (cb) =>
        cb({
          accessToken: tokenRef.current ?? getCurrentAccessToken() ?? undefined,
        }),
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
    sk.on('reaction', (v: { id?: string; seat: number; text: string; at?: number }) =>
      pushReaction(v.seat, v.text, v.id, v.at),
    );
    sk.on('chat', (msg: PokerChatMessage) => pushMessage(msg));
    sk.on('chat:history', (list: PokerChatMessage[]) => {
      if (Array.isArray(list)) setMessages(list.slice(-60));
    });
    sk.on('throw', (ev: PokerThrowEvent) => pushThrow(ev));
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
          accessToken: tokenRef.current ?? getCurrentAccessToken() ?? undefined,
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
    const unsub = onAccessTokenChange((tok) => {
      tokenRef.current = tok;
      if (tok && socket.current?.connected) {
        socket.current.emit('auth:identify', { accessToken: tok });
      }
    });
    return () => {
      unsub();
      socket.current?.disconnect();
    };
  }, []);
  useEffect(() => {
    if (accessToken && socket.current?.connected) {
      socket.current.emit('auth:identify', { accessToken });
    }
  }, [accessToken]);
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
    setReactions([]);
    setMessages([]);
    setThrows([]);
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
    const now = Date.now();
    if (now - cool.current < 80) return;
    cool.current = now;
    if (room) request('reaction', text);
    else pushReaction(0, text, undefined, now);
  }
  function sendChat(raw: string) {
    const now = Date.now();
    if (now - chatCool.current < 250) return;
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!text) return;
    chatCool.current = now;
    if (room) {
      request('chat', text);
    } else if (solo) {
      pushMessage({
        id: `c-${now}-${++localSeq.current}`,
        seat: 0,
        name: solo.seats[0]?.name ?? 'Guest',
        text,
        at: now,
      });
    }
  }
  function throwItem(to: number, item: PokerThrowItem) {
    const now = Date.now();
    if (now - throwCool.current < 120) return;
    throwCool.current = now;
    if (room) {
      if (to === room.seat) return;
      request('throw', { to, item });
    } else if (solo) {
      if (to === 0 || to < 0 || to >= solo.seats.length) return;
      pushThrow({
        id: `t-${now}-${++localSeq.current}`,
        from: 0,
        to,
        item,
        at: now,
      });
    }
  }
  return {
    state: solo ? sanitizeStateForSeat(solo, 0) : room?.state,
    room,
    seat: room?.seat ?? 0,
    deadline: room?.deadline ?? deadline,
    error,
    reactions,
    messages,
    throws,
    request,
    connect,
    leave,
    startSolo,
    action,
    react,
    sendChat,
    throwItem,
    next: () => (solo ? setSolo(startHand(solo)) : request('next')),
    finish: () => request('finish'),
  };
}
