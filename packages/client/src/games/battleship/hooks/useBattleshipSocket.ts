import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  BattleshipEvent,
  CrewId,
  BattleshipSettings,
  ProjectedBattleshipState,
  ShipPlacementInput,
} from '@one-games/battleship-shared';
import { battleshipSound } from '../utils/sound.js';

const SESSION_KEY = 'one_battleship_session';

interface SavedSession {
  roomId: string;
  sessionToken: string;
  playerName: string;
}

export interface BattleshipRoomPlayerView {
  id: string;
  name: string;
  isBot: boolean;
  crew?: CrewId;
  botDifficulty?: 'cadet' | 'captain';
  isOnline: boolean;
}

export interface BattleshipRoomView {
  id: string;
  hostId: string;
  settings: BattleshipSettings;
  isGameStarted: boolean;
  rematchVotes: string[];
  players: BattleshipRoomPlayerView[];
}

export interface BattleshipTimerView {
  phase: 'PLACEMENT' | 'BATTLE';
  remainingSeconds: number;
  playerId?: string;
}

export interface BattleshipReaction {
  id: number;
  playerId: string;
  emoji: string;
}

function readSavedSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (parsed.roomId && parsed.sessionToken && parsed.playerName) {
      return {
        roomId: parsed.roomId,
        sessionToken: parsed.sessionToken,
        playerName: parsed.playerName,
      };
    }
  } catch {
    // ignore invalid storage
  }
  return null;
}

function saveSession(session: SavedSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

function clearSavedSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function useBattleshipSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [room, setRoom] = useState<BattleshipRoomView | null>(null);
  const [gameState, setGameState] = useState<ProjectedBattleshipState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [turnTimer, setTurnTimer] = useState<BattleshipTimerView | null>(null);
  const [reactions, setReactions] = useState<BattleshipReaction[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const reactionSeq = useRef(0);
  const myPlayerIdRef = useRef<string | null>(null);

  const [initialRoomCode] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    myPlayerIdRef.current = myPlayerId;
  }, [myPlayerId]);

  useEffect(() => {
    const socket = io('/battleship', {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      const saved = readSavedSession();
      if (saved) {
        socket.emit(
          'room:join',
          {
            roomId: saved.roomId,
            playerName: saved.playerName,
            sessionToken: saved.sessionToken,
          },
          (res: any) => {
            if (res?.success) {
              setErrorMsg(null);
              setRoom(res.room);
              setMyPlayerId(res.playerId);
              if (res.state) setGameState(res.state);
              if (res.timer) setTurnTimer(res.timer);
            } else {
              clearSavedSession();
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('room:state', (nextRoom: BattleshipRoomView) => {
      setRoom(nextRoom);
    });

    socket.on('game:init', ({ state }: { state: ProjectedBattleshipState }) => {
      setErrorMsg(null);
      setGameState(state);
      setTurnTimer(null);
    });

    socket.on(
      'game:update',
      ({ state, events }: { state: ProjectedBattleshipState; events: BattleshipEvent[] }) => {
        setGameState(state);
        for (const ev of events) {
          if (ev.type === 'SHOT_FIRED') {
            if (ev.outcome === 'miss') battleshipSound.playMiss();
            else if (ev.outcome === 'hit') battleshipSound.playHit();
          } else if (ev.type === 'SHIP_SUNK') {
            battleshipSound.playSunk();
          } else if (ev.type === 'GAME_OVER') {
            if (ev.winnerId === myPlayerIdRef.current) battleshipSound.playWin();
            else battleshipSound.playLose();
          }
        }
      }
    );

    socket.on('game:timer', (timer: BattleshipTimerView) => {
      setTurnTimer(timer);
    });

    socket.on('game:reaction', ({ playerId, emoji }: { playerId: string; emoji: string }) => {
      const id = ++reactionSeq.current;
      setReactions((prev) => [...prev, { id, playerId, emoji }]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2400);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const emitAck = useCallback(<T = any>(event: string, payload: unknown): Promise<T> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ success: false, error: 'Not connected' } as T);
        return;
      }
      socket.emit(event, payload, (res: T) => {
        resolve(res);
      });
    });
  }, []);

  const createRoom = useCallback(
    async (playerName: string, settings?: Partial<BattleshipSettings>, crew?: CrewId) => {
      setErrorMsg(null);
      const res = await emitAck('room:create', { playerName, settings, crew });
      if (res?.success) {
        setRoom(res.room);
        setMyPlayerId(res.playerId);
        setGameState(null);
        saveSession({ roomId: res.roomId, sessionToken: res.sessionToken, playerName });
      } else if (res?.error) {
        setErrorMsg(res.error);
      }
      return res;
    },
    [emitAck]
  );

  const playVsBot = useCallback(
    async (
      playerName: string,
      difficulty: 'cadet' | 'captain',
      settings?: Partial<BattleshipSettings>,
      crew?: CrewId
    ) => {
      setErrorMsg(null);
      const created = await createRoom(playerName, settings, crew);
      if (!created?.success) return created;
      const botRes = await emitAck('room:add_bot', { roomId: created.roomId, difficulty });
      if (!botRes?.success) {
        setErrorMsg(botRes?.error || 'Failed to add bot');
        return botRes;
      }
      return emitAck('room:start', { roomId: created.roomId });
    },
    [createRoom, emitAck]
  );

  const joinRoom = useCallback(
    async (roomId: string, playerName: string, crew?: CrewId) => {
      setErrorMsg(null);
      const res = await emitAck('room:join', { roomId, playerName, crew });
      if (res?.success) {
        setRoom(res.room);
        setMyPlayerId(res.playerId);
        if (res.state) setGameState(res.state);
        saveSession({ roomId: res.roomId, sessionToken: res.sessionToken, playerName });
      } else if (res?.error) {
        setErrorMsg(res.error);
      }
      return res;
    },
    [emitAck]
  );

  const leaveRoom = useCallback(async () => {
    if (room) {
      await emitAck('room:leave', { roomId: room.id });
    }
    clearSavedSession();
    setRoom(null);
    setGameState(null);
    setMyPlayerId(null);
    setTurnTimer(null);
  }, [room, emitAck]);

  const updateSettings = useCallback(
    async (settings: Partial<BattleshipSettings>) => {
      if (!room) return;
      const res = await emitAck('room:update_settings', { roomId: room.id, settings });
      if (!res?.success && res?.error) setErrorMsg(res.error);
    },
    [room, emitAck]
  );

  const addBot = useCallback(
    async (difficulty: 'cadet' | 'captain') => {
      if (!room) return;
      const res = await emitAck('room:add_bot', { roomId: room.id, difficulty });
      if (!res?.success && res?.error) setErrorMsg(res.error);
    },
    [room, emitAck]
  );

  const removeBot = useCallback(async () => {
    if (!room) return;
    const res = await emitAck('room:remove_bot', { roomId: room.id });
    if (!res?.success && res?.error) setErrorMsg(res.error);
  }, [room, emitAck]);

  const startGame = useCallback(async () => {
    if (!room) return;
    const res = await emitAck('room:start', { roomId: room.id });
    if (!res?.success && res?.error) setErrorMsg(res.error);
  }, [room, emitAck]);

  const placeFleet = useCallback(
    async (ships: ShipPlacementInput[]) => {
      if (!room) return { success: false };
      const res = await emitAck('game:place_fleet', { roomId: room.id, ships });
      if (!res?.success && res?.error) setErrorMsg(res.error);
      return res;
    },
    [room, emitAck]
  );

  const fireShot = useCallback(
    async (row: number, col: number) => {
      if (!room) return { success: false };
      const res = await emitAck('game:fire', { roomId: room.id, row, col });
      if (!res?.success && res?.error) setErrorMsg(res.error);
      return res;
    },
    [room, emitAck]
  );

  const surrender = useCallback(async () => {
    if (!room) return;
    const res = await emitAck('game:surrender', { roomId: room.id });
    if (!res?.success && res?.error) setErrorMsg(res.error);
  }, [room, emitAck]);

  const requestRematch = useCallback(async () => {
    if (!room) return;
    const res = await emitAck('game:rematch', { roomId: room.id });
    if (!res?.success && res?.error) setErrorMsg(res.error);
  }, [room, emitAck]);

  const sendReaction = useCallback(
    async (emoji: string) => {
      if (!room) return;
      await emitAck('game:reaction', { roomId: room.id, emoji });
    },
    [room, emitAck]
  );

  return {
    isConnected,
    initialRoomCode,
    room,
    gameState,
    myPlayerId,
    turnTimer,
    reactions,
    errorMsg,
    clearError: () => setErrorMsg(null),
    createRoom,
    playVsBot,
    joinRoom,
    leaveRoom,
    updateSettings,
    addBot,
    removeBot,
    startGame,
    placeFleet,
    fireShot,
    surrender,
    requestRematch,
    sendReaction,
  };
}
