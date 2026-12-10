import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { CaptureStyle, RaceOptions, RaceState } from '@one-games/harbor-race-shared';
import type { Key } from './words.js';
import { getCurrentAccessToken, onAccessTokenChange } from '../../auth/supabaseClient';

export type RoomMember = {
  id: string;
  name: string;
  isBot: boolean;
  isOnline: boolean;
  seat: number;
  knockoutStyle: CaptureStyle;
};
export interface RaceRoom {
  id: string;
  hostId: string;
  players: RoomMember[];
  seatCount: number;
  options: RaceOptions;
  state: RaceState | null;
  deadlineAt: number | null;
  rematchVotes: string[];
  round: number;
}
type Ack = {
  success: boolean;
  error?: string;
  code?: string;
  room?: RaceRoom;
  roomId?: string;
  playerId?: string;
  sessionToken?: string;
};
type Session = { roomId: string; playerName: string; sessionToken: string };
export type RadioLine = {
  playerId: string;
  playerName: string;
  emoji?: string;
  messageId?: string;
  at: number;
};

const sessionKey = 'one-harbor-race-room-v1';
const supersededKey = 'one-harbor-race-superseded';
function markSuperseded(roomId: string | null) {
  try {
    if (roomId) sessionStorage.setItem(supersededKey, roomId);
    else sessionStorage.removeItem(supersededKey);
  } catch {
    /* Optional tab storage. */
  }
}
function canRestore(roomId: string) {
  try {
    return sessionStorage.getItem(supersededKey) !== roomId;
  } catch {
    return true;
  }
}
function forgetCredential(previous: Session | null) {
  if (!previous) return;
  const current = readStored<Session | null>(sessionKey, null);
  if (previous.roomId === current?.roomId && previous.sessionToken === current.sessionToken)
    saveStored(sessionKey, null);
}
export function readStored<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function saveStored(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage is optional. */
  }
}
const errorKeys: Record<string, Key> = {
  GAME_DISABLED: 'gameDisabled',
  ROOM_NOT_FOUND: 'badRoom',
  INVALID_SESSION: 'badRoom',
  ALREADY_SEATED: 'otherSession',
  UNAUTHORIZED: 'badRoom',
  HOST_ONLY: 'hostOnly',
  ALREADY_STARTED: 'started',
  ROOM_FULL: 'full',
  NOT_ENOUGH_PLAYERS: 'needTwo',
  NOT_YOUR_ACTION: 'expired',
  STALE_ACTION: 'expired',
  TURN_EXPIRED: 'expired',
  INVALID_MOVE: 'pickMove',
  ROUND_IN_PROGRESS: 'started',
  SOCIAL_COOLDOWN: 'cooldown',
};
function normalizeError(reply: Ack): Key {
  if (reply.code) return errorKeys[reply.code] ?? 'rejected';
  return reply.error === 'timeout' ? 'noServer' : 'rejected';
}
function ack(socket: Socket, event: string, payload: object): Promise<Ack> {
  return new Promise((resolve) =>
    socket.timeout(7000).emit(event, payload, (err: unknown, reply: Ack) => {
      resolve(err || !reply ? { success: false, error: 'timeout' } : reply);
    }),
  );
}

export function useRaceRoom(inviteCode: string) {
  const [room, setRoom] = useState<RaceRoom | null>(null);
  const [playerId, setPlayerId] = useState('');
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [lines, setLines] = useState<RadioLine[]>([]);
  const ref = useRef<Socket | null>(null);
  const session = useRef<Session | null>(null);
  const intentional = useRef(false);
  const generation = useRef(0);
  const connect = useCallback(() => {
    if (ref.current) return ref.current;
    const origin =
      (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_SERVER_URL?.replace(
        /\/$/,
        '',
      ) || '';
    const socket = io(origin + '/harbor-race', {
      autoConnect: false,
      auth: (cb) => cb({ accessToken: getCurrentAccessToken() ?? undefined }),
    });
    ref.current = socket;
    socket.on('connect', async () => {
      setConnected(true);
      const prev = session.current;
      if (!prev || intentional.current) return;
      const current = generation.current;
      const res = await ack(socket, 'room:join', prev);
      if (ref.current !== socket || current !== generation.current || intentional.current) return;
      if (res.success && res.room && res.playerId) {
        setError(null);
        setRoom(res.room);
        setPlayerId(res.playerId);
        if (res.sessionToken) {
          session.current = { ...prev, sessionToken: res.sessionToken };
          saveStored(sessionKey, session.current);
        }
      } else if (res.error !== 'timeout') {
        setError(normalizeError(res));
        setRoom(null);
        setPlayerId('');
        session.current = null;
        forgetCredential(prev);
      }
    });
    socket.on('connect_error', () => {
      if (session.current) setError('noServer');
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('room:replaced', ({ roomId }: { roomId: string }) => {
      if (session.current?.roomId !== roomId) return;
      markSuperseded(roomId);
      generation.current++;
      intentional.current = false;
      session.current = null;
      setRoom(null);
      setPlayerId('');
      setLines([]);
      setConnected(false);
      setError('otherSession');
      socket.removeAllListeners();
      socket.disconnect();
      ref.current = null;
      // The replacement tab may still need the shared storage credential.
    });
    socket.on('room:state', (next: RaceRoom) => {
      if (session.current?.roomId === next.id) setRoom(next);
    });
    const radio = (line: RadioLine & { roomId: string }) => {
      if (session.current?.roomId === line.roomId) setLines((prev) => [...prev.slice(-6), line]);
    };
    socket.on('game:reaction', radio);
    socket.on('game:quick_chat', radio);
    socket.connect();
    return socket;
  }, []);
  useEffect(() => {
    const saved = readStored<Session | null>(sessionKey, null);
    if (
      saved?.sessionToken &&
      canRestore(saved.roomId) &&
      (!inviteCode || inviteCode === saved.roomId)
    ) {
      session.current = saved;
      connect();
    }
    const unsubAuth = onAccessTokenChange((token) => {
      if (token && ref.current?.connected) {
        ref.current.emit('auth:identify', { accessToken: token });
      }
    });
    return () => {
      unsubAuth();
      ref.current?.removeAllListeners();
      ref.current?.disconnect();
      ref.current = null;
    };
  }, [connect, inviteCode]);

  async function enter(event: 'room:join' | 'room:create', playerName: string, settings: object) {
    if (intentional.current) return;
    intentional.current = true;
    setError(null);
    const thisRequest = ++generation.current;
    const socket = connect();
    try {
      const saved = readStored<Session | null>(sessionKey, null);
      const roomId = 'roomId' in settings ? settings.roomId : undefined;
      const resume = !!roomId && roomId === saved?.roomId;
      const res = await ack(socket, event, {
        ...settings,
        playerName,
        ...(resume ? { sessionToken: saved!.sessionToken } : {}),
      });
      if (thisRequest !== generation.current || ref.current !== socket) return;
      if (!res.success || !res.room || !res.sessionToken || !res.playerId) {
        if (resume && (res.code === 'INVALID_SESSION' || res.code === 'ROOM_NOT_FOUND'))
          forgetCredential(saved);
        setError(normalizeError(res));
        return;
      }
      markSuperseded(null);
      session.current = { roomId: res.room.id, playerName, sessionToken: res.sessionToken };
      saveStored(sessionKey, session.current);
      setRoom(res.room);
      setPlayerId(res.playerId);
      setLines([]);
      const url = new URL(window.location.href);
      url.searchParams.set('room', res.room.id);
      history.replaceState(null, '', url);
    } finally {
      if (thisRequest === generation.current) intentional.current = false;
    }
  }
  async function action(event: string, payload: object = {}) {
    const socket = ref.current,
      roomId = session.current?.roomId;
    if (!socket?.connected || !roomId) {
      setError('noServer');
      return false;
    }
    const requestGeneration = generation.current;
    const res = await ack(socket, event, { roomId, ...payload });
    if (requestGeneration !== generation.current || socket !== ref.current) return false;
    if (!res.success) setError(normalizeError(res));
    else {
      setError(null);
      if (res.room) setRoom(res.room);
    }
    return res.success;
  }
  async function leave() {
    const requestGeneration = ++generation.current;
    intentional.current = true;
    const previous = session.current,
      socket = ref.current;
    session.current = null;
    if (previous && socket?.connected) await ack(socket, 'room:leave', { roomId: previous.roomId });
    if (requestGeneration !== generation.current || socket !== ref.current) return;
    socket?.removeAllListeners();
    socket?.disconnect();
    ref.current = null;
    intentional.current = false;
    forgetCredential(previous);
    setRoom(null);
    setPlayerId('');
    setError(null);
    setLines([]);
    setConnected(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    history.replaceState(null, '', url);
  }
  return {
    room,
    playerId,
    connected,
    error,
    clearError: () => setError(null),
    lines,
    enter,
    action,
    leave,
  };
}
