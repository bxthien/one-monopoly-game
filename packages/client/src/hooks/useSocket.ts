import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { GameAction, GameEvent, type GameSettings, GameState, getReactionWireKey, isValidReaction, REACTION_ITEMS, VesselToken, type FreightRivalStyle } from '@one-monopoly/shared';
import { getLocale, isSupportedLanguage, locales, type Language } from '../i18n/locales/index.js';
import { getCurrentAccessToken, onAccessTokenChange } from '../auth/supabaseClient';

function getCurrentLang(): Language {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('one_monopoly_lang') : null;
    return isSupportedLanguage(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

import { DICE_ROLL_MS } from '../components/boardTravel.js';

// A null event list is an authoritative snapshot, including after a reconnect.
export type BoardUpdateListener = (state: GameState, events: GameEvent[] | null) => void;
export type SubscribeBoard = (listener: BoardUpdateListener) => () => void;

export interface RoomState {
  id: string;
  hostId: string;
  players: Array<{
    id: string;
    name: string;
    token: VesselToken;
    freightRivalStyle?: FreightRivalStyle;
    isReady: boolean;
    isOnline: boolean;
    isBot?: boolean;
  }>;
  isGameStarted: boolean;
  hasActiveGame: boolean;
  spectatorCount?: number;
}

export const cabinReactions = new Map(
  REACTION_ITEMS.map((item) => [getReactionWireKey(item), item.label.vi] as const)
);

export const QUICK_CHAT_PRESETS = (['charter', 'trade', 'storm', 'hurry', 'nice', 'gg'] as const).map((id) => ({
  id,
  en: locales.en.quickChats[id],
  vi: locales.vi.quickChats[id],
  ko: locales.ko.quickChats[id],
  zh: locales.zh.quickChats[id],
}));

export type QuickChatPhraseId = (typeof QUICK_CHAT_PRESETS)[number]['id'];
const QUICK_CHAT_IDS = new Set<string>(QUICK_CHAT_PRESETS.map((p) => p.id));

const REACTION_LIFETIME_MS = 2400;
const QUICK_CHAT_LIFETIME_MS = 3200;
export const REACTION_COOLDOWN_MS = 0;

export interface ReactionEvent {
  id: number;
  expiresAt: number;
  playerId: string;
  senderName?: string;
  isSpectator?: boolean;
  emoji: string;
}

export interface QuickChatEvent {
  id: number;
  expiresAt: number;
  playerId: string;
  senderName?: string;
  isSpectator?: boolean;
  phraseId: QuickChatPhraseId;
}

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const pendingStart = useRef<symbol | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [isSpectator, setIsSpectator] = useState(false);
  const [turnTimer, setTurnTimer] = useState<{ seconds: number; playerId: string } | null>(null);
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);
  const [quickChats, setQuickChats] = useState<QuickChatEvent[]>([]);
  const [reactionCooldownSeconds, setReactionCooldownSeconds] = useState(0);
  const reactionCooldownUntilRef = useRef(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const rollTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const boardListeners = useRef(new Set<BoardUpdateListener>());
  const subscribeBoard: SubscribeBoard = useCallback((listener: BoardUpdateListener) => {
    boardListeners.current.add(listener);
    return () => { boardListeners.current.delete(listener); };
  }, []);

  // Replacing the sender's badge never extends another captain's reaction.
  useEffect(() => {
    if (!reactions.length) return;
    const expiry = window.setTimeout(() => {
      const now = performance.now();
      setReactions(current => current.filter(reaction => reaction.expiresAt > now));
    }, Math.max(0, Math.ceil(reactions[0].expiresAt - performance.now())));
    return () => window.clearTimeout(expiry);
  }, [reactions]);

  useEffect(() => {
    if (!quickChats.length) return;
    const expiry = window.setTimeout(() => {
      const now = performance.now();
      setQuickChats(current => current.filter(chat => chat.expiresAt > now));
    }, Math.max(0, Math.ceil(quickChats[0].expiresAt - performance.now())));
    return () => window.clearTimeout(expiry);
  }, [quickChats]);

  useEffect(() => {
    if (reactionCooldownSeconds <= 0) return;
    const tick = window.setInterval(() => {
      const remainingMs = reactionCooldownUntilRef.current - performance.now();
      if (remainingMs <= 0) {
        setReactionCooldownSeconds(0);
      } else {
        setReactionCooldownSeconds(Number((remainingMs / 1000).toFixed(1)));
      }
    }, 100);
    return () => window.clearInterval(tick);
  }, [reactionCooldownSeconds > 0]);

  // Initialize socket
  useEffect(() => {
    const serverUrl = (import.meta as any).env?.VITE_SERVER_URL || undefined;
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: (cb) => cb({ accessToken: getCurrentAccessToken() ?? undefined }),
    });
    socketRef.current = socket;
    let reactionSequence = 0;
    const finishStart = () => {
      if (pendingStart.current === null) return;
      pendingStart.current = null;
      setIsStarting(false);
    };
    const clearHiddenReactions = () => {
      if (document.hidden) setReactions([]);
    };
    document.addEventListener('visibilitychange', clearHiddenReactions);

    socket.on('connect', () => {
      setIsConnected(true);
      const watchCode = new URLSearchParams(window.location.search).get('watch')?.trim().toUpperCase();
      if (watchCode) {
        const viewerName = localStorage.getItem('one_monopoly_player_name') || '';
        socket.emit('room:spectate', { roomId: watchCode, viewerName }, (res: any) => {
          if (res?.success) {
            setRoom(res.room);
            setMyPlayerId(res.spectatorId);
            setIsSpectator(true);
            setErrorMsg(null);
          } else if (res?.error) {
            setErrorMsg(res.error);
          }
        });
        return;
      }

      // Check auto-reconnect from localStorage
      const savedRoomId = localStorage.getItem('one_monopoly_room_id');
      const savedSessionToken = localStorage.getItem('one_monopoly_session_token');
      const savedPlayerName = localStorage.getItem('one_monopoly_player_name') || 'Captain ONE';
      const savedToken = (localStorage.getItem('one_monopoly_token') as VesselToken) || 'ONE_APUS';

      if (savedRoomId && savedSessionToken) {
        socket.emit(
          'room:join',
          {
            roomId: savedRoomId,
            playerName: savedPlayerName,
            token: savedToken,
            sessionToken: savedSessionToken,
          },
          (res: any) => {
            if (res?.success) {
              setRoom(res.room);
              setMyPlayerId(res.playerId);
              if (res.gameState) {
                setGameState(res.gameState);
              }
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      finishStart();
      setReactions([]);
      setIsConnected(false);
    });

    socket.on('room:state', (roomData: RoomState) => {
      setRoom(roomData);
    });

    socket.on('room:rematch', (data: { room: RoomState }) => {
      finishStart();
      setRoom(data.room);
      setGameState(null);
      setTurnTimer(null);
      setReactions([]);
      clearTimeout(rollTimerRef.current);
      rollTimerRef.current = undefined;
      setIsRolling(false);
    });

    socket.on('game:init', (data: { state: GameState }) => {
      finishStart();
      setReactions([]);
      clearTimeout(rollTimerRef.current);
      rollTimerRef.current = undefined;
      setIsRolling(false);
      setGameState(data.state);
      boardListeners.current.forEach((listener) => listener(data.state, null));
    });

    socket.on('game:update', (data: { state: GameState; events: GameEvent[] }) => {
      finishStart();
      const hasDiceRoll = data.events?.some((e) => e.type === 'DICE_ROLLED');
      if (hasDiceRoll) {
        setIsRolling(true);
        if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
        rollTimerRef.current = setTimeout(() => {
          rollTimerRef.current = undefined;
          setIsRolling(false);
        }, DICE_ROLL_MS);
      }
      setGameState(data.state);
      boardListeners.current.forEach((listener) => listener(data.state, data.events ?? []));
    });

    socket.on('game:timer', (data: { remainingSeconds: number; playerId: string }) => {
      setTurnTimer({ seconds: data.remainingSeconds, playerId: data.playerId });
    });

    socket.on('game:reaction', (data: { playerId: string; senderName?: string; isSpectator?: boolean; emoji: string }) => {
      if (document.hidden || !data?.playerId || !isValidReaction(data.emoji)) return;
      const now = performance.now();
      const reaction: ReactionEvent = {
        id: ++reactionSequence,
        playerId: data.playerId,
        senderName: data.senderName,
        isSpectator: data.isSpectator,
        emoji: data.emoji,
        expiresAt: now + REACTION_LIFETIME_MS,
      };
      setReactions(current => [
        ...current.filter(item => item.expiresAt > now).slice(-15),
        reaction,
      ]);
    });

    socket.on('game:quick-chat', (data: { playerId: string; senderName?: string; isSpectator?: boolean; phraseId: string }) => {
      if (document.hidden || !data?.playerId || !QUICK_CHAT_IDS.has(data.phraseId)) return;
      const now = performance.now();
      const chat: QuickChatEvent = {
        id: ++reactionSequence,
        playerId: data.playerId,
        senderName: data.senderName,
        isSpectator: data.isSpectator,
        phraseId: data.phraseId as QuickChatPhraseId,
        expiresAt: now + QUICK_CHAT_LIFETIME_MS,
      };
      setQuickChats(current => [
        ...current.filter(item => item.playerId !== chat.playerId && item.expiresAt > now).slice(-2),
        chat,
      ]);
    });

    socket.on('room:kicked', () => {
      localStorage.removeItem('one_monopoly_room_id');
      localStorage.removeItem('one_monopoly_session_token');
      setRoom(null);
      setGameState(null);
      setMyPlayerId(null);
      const lang = getCurrentLang();
      const kickedMessages: Record<Language, string> = {
        en: 'You were removed from the room by the host.',
        vi: 'Bạn đã bị chủ phòng mời ra khỏi phòng.',
        ko: '방장에 의해 방에서 내보내졌습니다.',
        zh: '您已被房主移出房间。',
      };
      setErrorMsg(kickedMessages[lang]);
    });

    const unsubAuth = onAccessTokenChange((token) => {
      if (token && socket.connected) {
        socket.emit('auth:identify', { accessToken: token });
      }
    });

    return () => {
      unsubAuth();
      document.removeEventListener('visibilitychange', clearHiddenReactions);
      clearTimeout(rollTimerRef.current);
      socket.disconnect();
    };
  }, []);

  const createRoom = useCallback(
    (playerName: string, token: VesselToken) => {
      if (!socketRef.current) return;
      socketRef.current.emit(
        'room:create',
        { playerName, token },
        (res: any) => {
          if (res?.success) {
            setRoom(res.room);
            setMyPlayerId(res.playerId);
            localStorage.setItem('one_monopoly_room_id', res.roomId);
            localStorage.setItem('one_monopoly_session_token', res.sessionToken);
            localStorage.setItem('one_monopoly_player_name', playerName);
            localStorage.setItem('one_monopoly_token', token);
          } else {
            setErrorMsg(res?.error || getLocale(getCurrentLang()).errors.cannotCreateRoom);
          }
        }
      );
    },
    []
  );

  const joinRoom = useCallback(
    (roomId: string, playerName: string, token: VesselToken) => {
      if (!socketRef.current) return;
      socketRef.current.emit(
        'room:join',
        { roomId, playerName, token },
        (res: any) => {
          if (res?.success) {
            setRoom(res.room);
            setMyPlayerId(res.playerId);
            localStorage.setItem('one_monopoly_room_id', res.roomId);
            localStorage.setItem('one_monopoly_session_token', res.sessionToken);
            localStorage.setItem('one_monopoly_player_name', playerName);
            localStorage.setItem('one_monopoly_token', token);
          } else {
            setErrorMsg(res?.error || getLocale(getCurrentLang()).errors.cannotJoinRoom);
          }
        }
      );
    },
    []
  );

  const toggleReady = useCallback(
    (isReady: boolean) => {
      if (!socketRef.current || !room || !myPlayerId) return;
      socketRef.current.emit('room:ready', {
        roomId: room.id,
        playerId: myPlayerId,
        isReady,
      });
    },
    [room, myPlayerId]
  );

  const startGame = useCallback((mode: 'classic' | 'logistics' = 'classic', rivalStyle?: FreightRivalStyle, settings?: GameSettings) => {
    if (!room || !myPlayerId || pendingStart.current !== null) return;
    if (!socketRef.current?.connected) {
      setErrorMsg(getLocale(getCurrentLang()).errors.notConnected);
      return;
    }
    const request = Symbol();
    pendingStart.current = request;
    setIsStarting(true);
    socketRef.current.timeout(5000).emit('room:start', {
      roomId: room.id,
      playerId: myPlayerId,
      mode,
      ...(rivalStyle !== undefined && { rivalStyle }),
      ...(settings !== undefined && { settings }),
    }, (timeout: Error | null, result?: { success: boolean; error?: string }) => {
      if (pendingStart.current !== request) return;
      pendingStart.current = null;
      setIsStarting(false);
      if (timeout || !result?.success) {
        const errs = getLocale(getCurrentLang()).errors;
        setErrorMsg(timeout ? errs.startTimeout : result?.error || errs.actionFailed);
      }
    });
  }, [room, myPlayerId]);

  const sendAction = useCallback(
    (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => {
      if (!socketRef.current?.connected || !room || !myPlayerId) {
        onFailure?.();
        setErrorMsg(getLocale(getCurrentLang()).errors.notConnected);
        return;
      }
      if (action.type === 'ROLL_DICE') setIsRolling(true);
      socketRef.current.timeout(5000).emit(
        'game:action',
        { roomId: room.id, playerId: myPlayerId, action },
        (timeout: Error | null, res?: { success: boolean; error?: string }) => {
          if (timeout || !res?.success) {
            if (action.type === 'ROLL_DICE' && !rollTimerRef.current) setIsRolling(false);
            onFailure?.();
            const errs = getLocale(getCurrentLang()).errors;
            setErrorMsg(timeout ? errs.actionTimeout : res?.error || errs.actionFailed);
          } else onSuccess?.();
        }
      );
    },
    [room, myPlayerId]
  );

  const sendReaction = useCallback(
    (emoji: string) => {
      if (!socketRef.current?.connected || !room || !myPlayerId || !isValidReaction(emoji)) return;
      socketRef.current.volatile.emit('game:reaction', {
        roomId: room.id,
        playerId: myPlayerId,
        emoji,
      });
    },
    [room, myPlayerId]
  );

  const sendQuickChat = useCallback(
    (phraseId: QuickChatPhraseId) => {
      if (!socketRef.current?.connected || !room || !myPlayerId || !QUICK_CHAT_IDS.has(phraseId)) return;
      socketRef.current.volatile.emit('game:quick-chat', {
        roomId: room.id,
        playerId: myPlayerId,
        phraseId,
      });
    },
    [room, myPlayerId]
  );

  const addBot = useCallback(() => {
    if (!socketRef.current || !room || !myPlayerId) return;
    socketRef.current.emit(
      'room:add-bot',
      { roomId: room.id, playerId: myPlayerId },
      (res: { success: boolean; error?: string }) => {
        if (!res?.success && res?.error) {
          setErrorMsg(res.error);
        }
      }
    );
  }, [room, myPlayerId]);

  const removeBot = useCallback((botId: string) => {
    if (!socketRef.current || !room || !myPlayerId) return;
    socketRef.current.emit(
      'room:remove-bot',
      { roomId: room.id, playerId: myPlayerId, botId },
      (res: { success: boolean; error?: string }) => {
        if (!res?.success && res?.error) {
          setErrorMsg(res.error);
        }
      }
    );
  }, [room, myPlayerId]);

  const kickPlayer = useCallback((targetPlayerId: string) => {
    if (!socketRef.current || !room || !myPlayerId) return;
    socketRef.current.emit(
      'room:kick-player',
      { roomId: room.id, playerId: myPlayerId, targetPlayerId },
      (res: { success: boolean; error?: string }) => {
        if (!res?.success && res?.error) {
          setErrorMsg(res.error);
        }
      }
    );
  }, [room, myPlayerId]);

  const rematchGame = useCallback(() => {
    if (!socketRef.current || !room || !myPlayerId) return;
    socketRef.current.emit(
      'room:rematch',
      { roomId: room.id, playerId: myPlayerId },
      (res: { success: boolean; error?: string }) => {
        if (!res?.success && res?.error) {
          setErrorMsg(res.error);
        }
      }
    );
  }, [room, myPlayerId]);

  const spectateRoom = useCallback((roomId: string, viewerName?: string) => {
    if (!socketRef.current) return;
    socketRef.current.emit(
      'room:spectate',
      { roomId: roomId.trim().toUpperCase(), viewerName: viewerName?.trim() || '' },
      (res: any) => {
        if (res?.success) {
          setRoom(res.room);
          setMyPlayerId(res.spectatorId);
          setIsSpectator(true);
          setErrorMsg(null);
        } else {
          setErrorMsg(
            res?.error ||
              {
                en: 'Unable to watch this room.',
                vi: 'Không thể vào xem phòng này.',
                ko: '이 방을 관전할 수 없습니다.',
                zh: '无法观战该房间。',
              }[getCurrentLang()]
          );
        }
      }
    );
  }, []);

  const leaveRoom = useCallback(() => {
    if (isSpectator) {
      socketRef.current?.emit('room:leave-spectate');
      setIsSpectator(false);
      setRoom(null);
      setGameState(null);
      setMyPlayerId(null);
      const url = new URL(window.location.href);
      if (url.searchParams.has('watch')) {
        url.searchParams.delete('watch');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
      return;
    }
    localStorage.removeItem('one_monopoly_room_id');
    localStorage.removeItem('one_monopoly_session_token');
    setRoom(null);
    setGameState(null);
    setMyPlayerId(null);
    window.location.reload();
  }, [isSpectator]);

  return {
    isConnected,
    isStarting,
    isSpectator,
    subscribeBoard,
    room,
    gameState,
    myPlayerId,
    turnTimer,
    reactions,
    quickChats,
    reactionCooldownSeconds,
    errorMsg,
    isRolling,
    clearError: () => setErrorMsg(null),
    createRoom,
    joinRoom,
    spectateRoom,
    toggleReady,
    startGame,
    addBot,
    removeBot,
    kickPlayer,
    rematchGame,
    sendAction,
    sendReaction,
    sendQuickChat,
    leaveRoom,
  };
}
