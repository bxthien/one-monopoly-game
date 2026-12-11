import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bot,
  Check,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { RankTierId } from '@one-games/poker-shared';
import { useI18n } from '../i18n/I18nContext.js';
import { useAuth } from '../auth/AuthContext.js';
import { LanguageToggle } from './LanguageToggle.js';
import { TierCrest } from './RankBadges.js';
import { GAME_REGISTRY, getGameIcon } from '../registry.js';
import './admin-console.css';

export interface GameConfigEntry {
  enabled: boolean;
  updatedAt?: string;
}

interface AdminPageProps {
  onBackToHub: () => void;
  onOpenGame: (path: string) => void;
  onConfigUpdated: (games: Record<string, GameConfigEntry>) => void;
}

interface AdminAuthState {
  authorized: boolean;
  method: 'google' | 'key' | null;
  identity: string | null;
  googleAdminConfigured: boolean;
}

interface AdminRoomSummary {
  gameId: 'monopoly' | 'battleship' | 'harbor-race' | 'poker' | 'manifest';
  roomId: string;
  status: 'lobby' | 'playing' | 'finished';
  humanCount: number;
  botCount: number;
  spectatorCount: number;
  players: Array<{ name: string; isBot: boolean; isOnline: boolean }>;
}

interface AdminOverview {
  auth: AdminAuthState;
  server: {
    uptimeSeconds: number;
    startedAt: string;
    nodeVersion: string;
    memoryRssMb: number;
    memoryHeapUsedMb: number;
    memoryHeapTotalMb: number;
    onlineSockets: number;
    totalActiveRooms: number;
    roomsByGame: Record<string, number>;
  };
  services: {
    supabaseConfigured: boolean;
    storageMode: 'supabase' | 'local';
    googleAuthEnabled: boolean;
    googleAdminConfigured: boolean;
    adminEmailsCount: number;
  };
  games: Record<string, GameConfigEntry>;
  rooms: AdminRoomSummary[];
}

interface AdminRatingRow {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gameId: string;
  metricMode: 'elo' | 'score';
  elo: number;
  peakElo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  tier: RankTierId;
}

type AdminTab = 'overview' | 'games' | 'rooms' | 'ratings';
type GameFilter = 'all' | 'elo' | 'solo' | 'hidden' | 'disabled';

const ADMIN_KEY_STORAGE = 'one_games_admin_key';
const ELO_GAME_SET = new Set(['poker', 'monopoly', 'battleship', 'harbor-race', 'manifest']);
const MULTIPLAYER_IDS = ['monopoly', 'battleship', 'harbor-race', 'poker', 'manifest'] as const;

function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

function formatUptime(totalSec: number): string {
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

const GoogleMark = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
    />
    <path
      fill="#34A853"
      d="M3.5 7.4l3.2 2.3C7.5 7.7 9.6 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
    />
    <path
      fill="#FBBC05"
      d="M12 21.6c2.5 0 4.7-.8 6.3-2.3l-3-2.4c-.8.6-1.9 1-3.3 1-2.5 0-4.6-1.7-5.4-4l-3.2 2.5c1.6 3.1 4.8 5.2 8.6 5.2z"
    />
    <path
      fill="#4285F4"
      d="M21.6 14.3c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3l3 2.4c1.8-1.6 3.3-4.1 3.3-8z"
    />
  </svg>
);

export const AdminPage: React.FC<AdminPageProps> = ({
  onBackToHub,
  onOpenGame,
  onConfigUpdated,
}) => {
  const { pick } = useI18n();
  const auth = useAuth();

  const [adminKey, setAdminKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [authState, setAuthState] = useState<AdminAuthState>({
    authorized: false,
    method: null,
    identity: null,
    googleAdminConfigured: false,
  });
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [ratings, setRatings] = useState<AdminRatingRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [busyGameId, setBusyGameId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [gameSearch, setGameSearch] = useState('');
  const [gameFilter, setGameFilter] = useState<GameFilter>('all');

  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [confirmCloseKey, setConfirmCloseKey] = useState<string | null>(null);

  const [ratingGameFilter, setRatingGameFilter] = useState<string>('all');
  const [ratingSearch, setRatingSearch] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const [confirmDeleteRating, setConfirmDeleteRating] = useState<string | null>(null);
  const [ratingBusyKey, setRatingBusyKey] = useState<string | null>(null);

  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);

  const showToast = useCallback((text: string, err = false) => {
    setToast({ text, err });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const buildHeaders = useCallback(
    (overrideKey?: string): Record<string, string> => {
      const headers: Record<string, string> = {};
      const key = overrideKey !== undefined ? overrideKey : adminKey;
      if (key) headers['x-admin-key'] = key;
      if (auth.accessToken) headers.Authorization = `Bearer ${auth.accessToken}`;
      return headers;
    },
    [adminKey, auth.accessToken],
  );

  const loadRatings = useCallback(
    async (game = ratingGameFilter, search = ratingSearch, overrideKey?: string) => {
      try {
        const params = new URLSearchParams({ game });
        if (search.trim()) params.set('search', search.trim());
        const res = await fetch(`${apiBase()}/api/admin/ratings?${params.toString()}`, {
          headers: buildHeaders(overrideKey),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { ratings: AdminRatingRow[] };
        setRatings(data.ratings ?? []);
      } catch {
        /* keep previous rows */
      }
    },
    [buildHeaders, ratingGameFilter, ratingSearch],
  );

  const loadOverview = useCallback(
    async (overrideKey?: string, silent = false): Promise<boolean> => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(`${apiBase()}/api/admin/overview`, {
          headers: buildHeaders(overrideKey),
        });
        if (!res.ok) {
          if (res.status === 401) {
            const sess = await fetch(`${apiBase()}/api/admin/session`, {
              headers: buildHeaders(overrideKey),
            })
              .then((r) => (r.ok ? (r.json() as Promise<AdminAuthState>) : null))
              .catch(() => null);
            if (sess) setAuthState(sess);
            setOverview(null);
          }
          return false;
        }
        const data = (await res.json()) as AdminOverview;
        setOverview(data);
        setAuthState(data.auth);
        onConfigUpdated(data.games);
        setAuthError(null);
        return true;
      } catch {
        setAuthError(
          pick({
            en: 'Unable to reach server.',
            vi: 'Không thể kết nối máy chủ.',
            ko: '서버에 연결할 수 없습니다.',
            zh: '无法连接服务器。',
          }),
        );
        return false;
      } finally {
        if (!silent) setRefreshing(false);
        setAuthChecking(false);
      }
    },
    [buildHeaders, onConfigUpdated, pick],
  );

  // Check session automatically on mount & whenever Google auth token / adminKey updates
  useEffect(() => {
    let active = true;
    void (async () => {
      const ok = await loadOverview(undefined, true);
      if (active && ok) {
        await loadRatings(ratingGameFilter, ratingSearch);
      }
    })();
    return () => {
      active = false;
    };
  }, [adminKey, auth.accessToken]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh telemetry & rooms every 10s when unlocked
  useEffect(() => {
    if (!overview || !autoRefresh) return;
    const id = window.setInterval(() => {
      void loadOverview(undefined, true);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [overview, autoRefresh, loadOverview]);

  // Reload ratings when filters change
  useEffect(() => {
    if (!overview) return;
    const t = window.setTimeout(() => {
      void loadRatings(ratingGameFilter, ratingSearch);
    }, 180);
    return () => window.clearTimeout(t);
  }, [overview, ratingGameFilter, ratingSearch, loadRatings]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = keyInput.trim();
    if (!clean) return;
    setAuthError(null);
    const ok = await loadOverview(clean);
    if (ok) {
      setAdminKey(clean);
      setKeyInput('');
      try {
        sessionStorage.setItem(ADMIN_KEY_STORAGE, clean);
      } catch {
        /* ignore */
      }
      await loadRatings(ratingGameFilter, ratingSearch, clean);
    } else {
      setAuthError(
        pick({
          en: 'Invalid admin key.',
          vi: 'Mã Admin không đúng.',
          ko: '관리자 키가 올바르지 않습니다.',
          zh: '管理员密钥无效。',
        }),
      );
    }
  };

  const handleLock = () => {
    setAdminKey('');
    setOverview(null);
    setRatings([]);
    setAuthState((prev) => ({ ...prev, authorized: false, method: null, identity: null }));
    try {
      sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {
      /* ignore */
    }
  };

  const handleToggleGame = async (gameId: string, nextEnabled: boolean) => {
    setBusyGameId(gameId);
    try {
      const res = await fetch(`${apiBase()}/api/admin/games/${encodeURIComponent(gameId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildHeaders(),
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { games: Record<string, GameConfigEntry> };
        setOverview((prev) => (prev ? { ...prev, games: data.games } : prev));
        onConfigUpdated(data.games);
        showToast(
          nextEnabled
            ? pick({ en: `Enabled ${gameId}`, vi: `Đã bật ${gameId}`, ko: `${gameId} 활성화`, zh: `已启用 ${gameId}` })
            : pick({ en: `Disabled ${gameId}`, vi: `Đã tắt ${gameId}`, ko: `${gameId} 비활성화`, zh: `已停用 ${gameId}` }),
        );
      } else if (res.status === 401) {
        handleLock();
      }
    } finally {
      setBusyGameId(null);
    }
  };

  const handleBulkToggle = async (enabled: boolean) => {
    setBulkBusy(true);
    try {
      const res = await fetch(`${apiBase()}/api/admin/games/bulk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildHeaders(),
        },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { games: Record<string, GameConfigEntry> };
        setOverview((prev) => (prev ? { ...prev, games: data.games } : prev));
        onConfigUpdated(data.games);
        showToast(
          enabled
            ? pick({ en: 'All games enabled', vi: 'Đã bật tất cả game', ko: '모든 게임 활성화', zh: '已启用全部游戏' })
            : pick({ en: 'All games disabled', vi: 'Đã tắt tất cả game', ko: '모든 게임 비활성화', zh: '已停用全部游戏' }),
        );
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCloseRoom = async (gameId: string, roomId: string) => {
    try {
      const res = await fetch(
        `${apiBase()}/api/admin/rooms/${encodeURIComponent(gameId)}/${encodeURIComponent(roomId)}`,
        { method: 'DELETE', headers: buildHeaders() },
      );
      setConfirmCloseKey(null);
      if (res.ok) {
        showToast(
          pick({
            en: `Closed room ${roomId}`,
            vi: `Đã đóng phòng ${roomId}`,
            ko: `${roomId} 방 종료`,
            zh: `已关闭房间 ${roomId}`,
          }),
        );
        await loadOverview(undefined, true);
      } else {
        showToast(pick({ en: 'Room already closed', vi: 'Phòng không còn tồn tại', ko: '방이 이미 종료됨', zh: '房间已不存在' }), true);
      }
    } catch {
      showToast(pick({ en: 'Failed to close room', vi: 'Không thể đóng phòng', ko: '방 종료 실패', zh: '关闭房间失败' }), true);
    }
  };

  const handleSaveRating = async (row: AdminRatingRow) => {
    const num = Number(editDraft);
    if (!Number.isFinite(num)) return;
    const key = `${row.userId}:${row.gameId}`;
    setRatingBusyKey(key);
    try {
      const payload =
        row.metricMode === 'score'
          ? { userId: row.userId, gameId: row.gameId, bestScore: Math.max(0, Math.round(num)) }
          : { userId: row.userId, gameId: row.gameId, elo: Math.max(100, Math.min(4000, Math.round(num))) };
      const res = await fetch(`${apiBase()}/api/admin/ratings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildHeaders() },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setEditingKey(null);
        showToast(
          pick({
            en: `Updated ${row.displayName}`,
            vi: `Đã cập nhật điểm cho ${row.displayName}`,
            ko: `${row.displayName} 업데이트 완료`,
            zh: `已更新 ${row.displayName}`,
          }),
        );
        await loadRatings();
      } else {
        showToast(pick({ en: 'Update failed', vi: 'Cập nhật thất bại', ko: '업데이트 실패', zh: '更新失败' }), true);
      }
    } finally {
      setRatingBusyKey(null);
    }
  };

  const handleResetRating = async (row: AdminRatingRow) => {
    const key = `${row.userId}:${row.gameId}`;
    setRatingBusyKey(key);
    try {
      const res = await fetch(`${apiBase()}/api/admin/ratings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildHeaders() },
        body: JSON.stringify({ userId: row.userId, gameId: row.gameId, reset: true }),
      });
      if (res.ok) {
        showToast(
          pick({
            en: `Reset ${row.displayName} (${row.gameId})`,
            vi: `Đã đặt lại điểm ${row.displayName}`,
            ko: `${row.displayName} 초기화 완료`,
            zh: `已重置 ${row.displayName}`,
          }),
        );
        await loadRatings();
      }
    } finally {
      setRatingBusyKey(null);
    }
  };

  const handleDeleteRating = async (row: AdminRatingRow) => {
    const key = `${row.userId}:${row.gameId}`;
    setRatingBusyKey(key);
    try {
      const res = await fetch(`${apiBase()}/api/admin/ratings`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...buildHeaders() },
        body: JSON.stringify({ userId: row.userId, gameId: row.gameId }),
      });
      setConfirmDeleteRating(null);
      if (res.ok) {
        showToast(
          pick({
            en: `Deleted record for ${row.displayName}`,
            vi: `Đã xóa bản ghi của ${row.displayName}`,
            ko: `${row.displayName} 기록 삭제됨`,
            zh: `已删除 ${row.displayName} 的记录`,
          }),
        );
        await loadRatings();
      }
    } finally {
      setRatingBusyKey(null);
    }
  };

  const gamesMap = overview?.games ?? {};
  const enabledCount = useMemo(
    () => GAME_REGISTRY.filter((g) => (gamesMap[g.id]?.enabled ?? true)).length,
    [gamesMap],
  );

  const filteredGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    return GAME_REGISTRY.filter((g) => {
      const enabled = gamesMap[g.id]?.enabled ?? true;
      if (gameFilter === 'elo' && !ELO_GAME_SET.has(g.id)) return false;
      if (gameFilter === 'solo' && ELO_GAME_SET.has(g.id)) return false;
      if (gameFilter === 'hidden' && !g.hidden) return false;
      if (gameFilter === 'disabled' && enabled) return false;
      if (!q) return true;
      return (
        g.id.toLowerCase().includes(q) ||
        pick(g.title).toLowerCase().includes(q) ||
        pick(g.subtitle).toLowerCase().includes(q)
      );
    });
  }, [gameSearch, gameFilter, gamesMap, pick]);

  const filteredRooms = useMemo(() => {
    const list = overview?.rooms ?? [];
    if (roomFilter === 'all') return list;
    return list.filter((r) => r.gameId === roomFilter);
  }, [overview?.rooms, roomFilter]);

  const gameTitleById = useCallback(
    (id: string) => {
      const reg = GAME_REGISTRY.find((g) => g.id === id);
      return reg ? pick(reg.title) : id;
    },
    [pick],
  );

  return (
    <div className="adm-shell">
      <header className="adm-header">
        <div className="adm-header-inner">
          <div className="adm-brand">
            <button type="button" className="adm-icon-btn" onClick={onBackToHub}>
              <ArrowLeft size={14} />
              {pick({ en: 'Hub', vi: 'Trang chủ', ko: '허브', zh: '大厅' })}
            </button>
            <div className="adm-crest">
              <ShieldCheck size={19} />
            </div>
            <div className="adm-title-block">
              <h1>
                {pick({
                  en: 'ONE Admin Command Center',
                  vi: 'Trung Tâm Quản Trị ONE',
                  ko: 'ONE 관리자 센터',
                  zh: 'ONE 管理控制台',
                })}
              </h1>
              <p>
                {pick({
                  en: 'Live games, server telemetry, active rooms & Hall of Fame',
                  vi: 'Điều khiển game, giám sát server, phòng đang đấu & Bảng Danh Vọng',
                  ko: '게임 제어, 서버 모니터링, 실시간 방 및 랭킹 관리',
                  zh: '实时游戏控制、服务器监控、活跃房间与荣誉榜管理',
                })}
              </p>
            </div>
          </div>

          <div className="adm-header-right">
            {overview && (
              <>
                <span className="adm-identity-pill" data-testid="admin-identity-pill">
                  {authState.method === 'google' ? <ShieldCheck size={13} /> : <KeyRound size={13} />}
                  {authState.identity}
                </span>
                <button
                  type="button"
                  className={`adm-icon-btn ${autoRefresh ? 'is-active' : ''}`}
                  onClick={() => setAutoRefresh((v) => !v)}
                  title={pick({ en: 'Auto-refresh every 10s', vi: 'Tự làm mới mỗi 10 giây', ko: '10초마다 자동 새로고침', zh: '每10秒自动刷新' })}
                >
                  <Radio size={13} />
                  {autoRefresh ? 'LIVE 10s' : 'PAUSED'}
                </button>
                <button
                  type="button"
                  className="adm-icon-btn"
                  disabled={refreshing}
                  onClick={() => {
                    void loadOverview();
                    void loadRatings();
                  }}
                >
                  <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                  {pick({ en: 'Refresh', vi: 'Làm mới', ko: '새로고침', zh: '刷新' })}
                </button>
                {authState.method === 'key' && (
                  <button
                    type="button"
                    className="adm-icon-btn is-danger"
                    onClick={handleLock}
                  >
                    <LogOut size={13} />
                    {pick({ en: 'Lock', vi: 'Khóa', ko: '잠그기', zh: '锁定' })}
                  </button>
                )}
              </>
            )}
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="adm-main">
        {!overview ? (
          <section className="adm-auth-wrap" data-testid="admin-auth-card">
            <div className="adm-auth-head">
              <div className="adm-auth-lock">
                <Lock size={22} />
              </div>
              <div>
                <h2>
                  {pick({
                    en: 'Admin Authentication',
                    vi: 'Xác Thực Quản Trị Viên',
                    ko: '관리자 인증',
                    zh: '管理员身份验证',
                  })}
                </h2>
                <p>
                  {pick({
                    en: 'Sign in with an authorized Google Admin account or enter your Admin Key.',
                    vi: 'Đăng nhập bằng tài khoản Google Admin hoặc nhập Mã Admin dự phòng.',
                    ko: '승인된 Google 관리자 계정으로 로그인하거나 관리자 키를 입력하세요.',
                    zh: '使用授权的 Google 管理员账号登录，或输入管理员密钥。',
                  })}
                </p>
              </div>
            </div>

            {auth.configured && (
              <div className="adm-google-box">
                <span className="adm-google-box-label">
                  {pick({ en: 'Google Admin (ADMIN_EMAILS)', vi: 'Google Admin (ADMIN_EMAILS)', ko: 'Google 관리자', zh: 'Google 管理员' })}
                </span>
                {auth.session ? (
                  <p className="adm-google-note">
                    {authChecking
                      ? pick({ en: 'Verifying Google session…', vi: 'Đang kiểm tra phiên Google…', ko: 'Google 세션 확인 중…', zh: '正在验证 Google 会话…' })
                      : authState.googleAdminConfigured
                        ? pick({
                            en: `Signed in as ${auth.session.user.email ?? auth.profile?.displayName} — not in ADMIN_EMAILS. Use Admin Key below or switch account.`,
                            vi: `Đang đăng nhập ${auth.session.user.email ?? auth.profile?.displayName} — email này chưa có trong ADMIN_EMAILS. Hãy dùng Mã Admin bên dưới hoặc đổi tài khoản.`,
                            ko: `${auth.session.user.email ?? auth.profile?.displayName} 계정은 ADMIN_EMAILS에 등록되어 있지 않습니다.`,
                            zh: `当前账号 ${auth.session.user.email ?? auth.profile?.displayName} 不在 ADMIN_EMAILS 中，请使用下方密钥或切换账号。`,
                          })
                        : pick({
                            en: 'Set ADMIN_EMAILS in server .env to enable instant Google Admin access.',
                            vi: 'Thêm biến ADMIN_EMAILS vào .env trên server để bật tự động mở khóa bằng Google Admin.',
                            ko: '서버 .env에 ADMIN_EMAILS를 설정하면 Google 관리자 자동 로그인이 활성화됩니다.',
                            zh: '在服务器 .env 中配置 ADMIN_EMAILS 即可启用 Google 管理员一键登录。',
                          })}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="adm-google-btn"
                    onClick={() => void auth.signInWithGoogle()}
                  >
                    <GoogleMark />
                    {pick({
                      en: 'Continue with Google Admin',
                      vi: 'Đăng nhập bằng Google Admin',
                      ko: 'Google 관리자로 계속',
                      zh: '使用 Google 管理员登录',
                    })}
                  </button>
                )}
              </div>
            )}

            <div className="adm-divider">
              {pick({ en: 'Admin Key', vi: 'Hoặc dùng Mã Admin', ko: '또는 관리자 키', zh: '或使用管理员密钥' })}
            </div>

            <form className="adm-form" onSubmit={handleUnlock}>
              <div className="adm-field">
                <label htmlFor="adm-key-field">
                  {pick({ en: 'Server Admin Key', vi: 'Mã Admin Server', ko: '서버 관리자 키', zh: '服务器管理员密钥' })}
                </label>
                <div className="adm-input-wrap">
                  <KeyRound size={15} className="adm-input-icon" />
                  <input
                    id="adm-key-field"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={pick({
                      en: 'Enter ADMIN_KEY…',
                      vi: 'Nhập mã ADMIN_KEY…',
                      ko: 'ADMIN_KEY 입력…',
                      zh: '输入 ADMIN_KEY…',
                    })}
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    data-testid="admin-key-input"
                    className="adm-input"
                  />
                  <button
                    type="button"
                    className="adm-eye-btn"
                    aria-label={showKey ? 'Hide key' : 'Show key'}
                    onClick={() => setShowKey((v) => !v)}
                  >
                    {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {authError && <p className="adm-error">{authError}</p>}

              <button
                type="submit"
                disabled={!keyInput.trim() || refreshing}
                data-testid="admin-unlock-btn"
                className="adm-primary-btn"
              >
                {pick({ en: 'Unlock Command Center', vi: 'Mở Khóa Quản Trị', ko: '콘솔 잠금 해제', zh: '解锁管理控制台' })}
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* Navigation Tabs */}
            <nav className="adm-tabs" aria-label="Admin sections">
              <button
                type="button"
                data-testid="admin-tab-overview"
                className={`adm-tab ${activeTab === 'overview' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <Activity size={15} />
                {pick({ en: 'Overview & Server', vi: 'Tổng quan & Server', ko: '개요 & 서버', zh: '概览与服务器' })}
              </button>
              <button
                type="button"
                data-testid="admin-tab-games"
                className={`adm-tab ${activeTab === 'games' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('games')}
              >
                <Gamepad2 size={15} />
                {pick({ en: 'Games', vi: 'Quản lý Game', ko: '게임 관리', zh: '游戏管理' })}
                <span className="adm-tab-badge">
                  {enabledCount}/{GAME_REGISTRY.length}
                </span>
              </button>
              <button
                type="button"
                data-testid="admin-tab-rooms"
                className={`adm-tab ${activeTab === 'rooms' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('rooms')}
              >
                <Users size={15} />
                {pick({ en: 'Live Rooms', vi: 'Phòng đang mở', ko: '실시간 방', zh: '活跃房间' })}
                <span className="adm-tab-badge">{overview.server.totalActiveRooms}</span>
              </button>
              <button
                type="button"
                data-testid="admin-tab-ratings"
                className={`adm-tab ${activeTab === 'ratings' ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveTab('ratings');
                  void loadRatings();
                }}
              >
                <Trophy size={15} />
                {pick({ en: 'Hall of Fame & ELO', vi: 'Bảng Danh Vọng & ELO', ko: '명예의 전당 & ELO', zh: '荣誉榜与 ELO' })}
                <span className="adm-tab-badge">{ratings.length}</span>
              </button>
            </nav>

            {/* TAB 1: OVERVIEW & SERVER TELEMETRY */}
            {activeTab === 'overview' && (
              <>
                <section className="adm-kpi-grid" data-testid="admin-kpi-grid">
                  <article className="adm-kpi-card">
                    <div className="adm-kpi-top">
                      <span>{pick({ en: 'Online Connections', vi: 'Kết nối đang online', ko: '접속 중 소켓', zh: '当前在线连接' })}</span>
                      <Users size={16} color="#2dd4bf" />
                    </div>
                    <div className="adm-kpi-val">{overview.server.onlineSockets}</div>
                    <span className="adm-kpi-sub">Socket.IO live clients</span>
                  </article>

                  <article className="adm-kpi-card">
                    <div className="adm-kpi-top">
                      <span>{pick({ en: 'Active Rooms', vi: 'Phòng đang hoạt động', ko: '활성 방', zh: '活跃房间数' })}</span>
                      <Radio size={16} color="#f5c542" />
                    </div>
                    <div className="adm-kpi-val">{overview.server.totalActiveRooms}</div>
                    <span className="adm-kpi-sub">
                      {pick({ en: 'Across 5 multiplayer games', vi: 'Trên 5 game nhiều người chơi', ko: '5개 멀티플레이어 게임', zh: '覆盖 5 款多人游戏' })}
                    </span>
                  </article>

                  <article className="adm-kpi-card">
                    <div className="adm-kpi-top">
                      <span>{pick({ en: 'Games Active', vi: 'Game đang mở', ko: '활성 게임', zh: '已启用游戏' })}</span>
                      <Gamepad2 size={16} color="#e1007a" />
                    </div>
                    <div className="adm-kpi-val">
                      {enabledCount} / {GAME_REGISTRY.length}
                    </div>
                    <span className="adm-kpi-sub">
                      {GAME_REGISTRY.length - enabledCount}{' '}
                      {pick({ en: 'disabled', vi: 'đang tắt', ko: '비활성', zh: '已停用' })}
                    </span>
                  </article>

                  <article className="adm-kpi-card">
                    <div className="adm-kpi-top">
                      <span>{pick({ en: 'RAM & Uptime', vi: 'RAM & Thời gian chạy', ko: '메모리 & 업타임', zh: '内存与运行时长' })}</span>
                      <Server size={16} color="#60a5fa" />
                    </div>
                    <div className="adm-kpi-val">{overview.server.memoryRssMb} MB</div>
                    <span className="adm-kpi-sub">
                      Heap {overview.server.memoryHeapUsedMb}/{overview.server.memoryHeapTotalMb} MB · Up{' '}
                      {formatUptime(overview.server.uptimeSeconds)}
                    </span>
                  </article>
                </section>

                <div className="adm-grid-2">
                  <section className="adm-panel">
                    <div className="adm-panel-head">
                      <h2>
                        <Database size={16} color="#2dd4bf" />
                        {pick({ en: 'Services & Auth Health', vi: 'Trạng thái Dịch vụ & Bảo mật', ko: '서비스 상태', zh: '服务与认证状态' })}
                      </h2>
                    </div>
                    <div className="adm-service-list">
                      <div className="adm-service-row">
                        <span>Supabase Postgres</span>
                        <span className={`adm-pill ${overview.services.supabaseConfigured ? 'ok' : 'warn'}`}>
                          {overview.services.supabaseConfigured ? 'Connected' : 'Local JSON'}
                        </span>
                      </div>
                      <div className="adm-service-row">
                        <span>Google OAuth Sign-In</span>
                        <span className={`adm-pill ${overview.services.googleAuthEnabled ? 'ok' : 'off'}`}>
                          {overview.services.googleAuthEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="adm-service-row">
                        <span>Google Admin (ADMIN_EMAILS)</span>
                        <span className={`adm-pill ${overview.services.googleAdminConfigured ? 'ok' : 'warn'}`}>
                          {overview.services.googleAdminConfigured
                            ? `${overview.services.adminEmailsCount} email(s)`
                            : 'Key-only mode'}
                        </span>
                      </div>
                      <div className="adm-service-row">
                        <span>Node.js Runtime</span>
                        <span className="adm-pill info">{overview.server.nodeVersion}</span>
                      </div>
                      <div className="adm-service-row">
                        <span>{pick({ en: 'Started At', vi: 'Khởi động lúc', ko: '시작 시각', zh: '启动时间' })}</span>
                        <span style={{ fontSize: 12, color: '#94aecb' }}>
                          {new Date(overview.server.startedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </section>

                  <section className="adm-panel">
                    <div className="adm-panel-head">
                      <h2>
                        <Users size={16} color="#f5c542" />
                        {pick({ en: 'Rooms by Multiplayer Game', vi: 'Phân bổ phòng theo game', ko: '게임별 방 현황', zh: '各游戏房间分布' })}
                      </h2>
                      <button
                        type="button"
                        className="adm-mini-btn"
                        onClick={() => setActiveTab('rooms')}
                      >
                        {pick({ en: 'Manage Rooms', vi: 'Xem tất cả', ko: '방 관리', zh: '管理房间' })}
                      </button>
                    </div>
                    <div className="adm-room-bar-list">
                      {MULTIPLAYER_IDS.map((id) => {
                        const count = overview.server.roomsByGame[id] ?? 0;
                        const max = Math.max(1, overview.server.totalActiveRooms);
                        const pct = Math.round((count / max) * 100);
                        return (
                          <div key={id} className="adm-room-bar-row">
                            <div className="adm-room-bar-meta">
                              <span>{gameTitleById(id)}</span>
                              <span>
                                {count} {pick({ en: 'room(s)', vi: 'phòng', ko: '방', zh: '间' })}
                              </span>
                            </div>
                            <div className="adm-room-bar-track">
                              <div className="adm-room-bar-fill" style={{ width: `${count ? Math.max(8, pct) : 0}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </>
            )}

            {/* TAB 2: GAMES MANAGEMENT */}
            {activeTab === 'games' && (
              <section className="adm-panel">
                <div className="adm-toolbar">
                  <div className="adm-search-box">
                    <Search size={15} />
                    <input
                      type="text"
                      value={gameSearch}
                      onChange={(e) => setGameSearch(e.target.value)}
                      placeholder={pick({
                        en: 'Search games…',
                        vi: 'Tìm theo tên game…',
                        ko: '게임 검색…',
                        zh: '搜索游戏…',
                      })}
                    />
                  </div>

                  <div className="adm-filter-row">
                    {(
                      [
                        ['all', { en: 'All', vi: 'Tất cả', ko: '전체', zh: '全部' }],
                        ['elo', { en: 'Online ELO', vi: 'Online ELO', ko: 'ELO 대전', zh: '排位 ELO' }],
                        ['solo', { en: 'Solo', vi: 'Solo', ko: '솔로', zh: '单人' }],
                        ['hidden', { en: 'Hidden', vi: 'Ẩn khỏi Hub', ko: '숨김', zh: '隐藏' }],
                        ['disabled', { en: 'Disabled', vi: 'Đang tắt', ko: '비활성', zh: '已停用' }],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={`adm-chip ${gameFilter === id ? 'is-active' : ''}`}
                        onClick={() => setGameFilter(id)}
                      >
                        {pick(label)}
                      </button>
                    ))}
                  </div>

                  <div className="adm-row-actions">
                    <button
                      type="button"
                      className="adm-mini-btn ok"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkToggle(true)}
                    >
                      {pick({ en: 'Enable All', vi: 'Bật tất cả', ko: '모두 켜기', zh: '全部启用' })}
                    </button>
                    <button
                      type="button"
                      className="adm-mini-btn danger"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkToggle(false)}
                    >
                      {pick({ en: 'Disable All', vi: 'Tắt tất cả', ko: '모두 끄기', zh: '全部停用' })}
                    </button>
                  </div>
                </div>

                <div className="adm-games-grid">
                  {filteredGames.map((game) => {
                    const Icon = getGameIcon(game.icon);
                    const entry = gamesMap[game.id] ?? { enabled: true };
                    const isBusy = busyGameId === game.id;
                    const isElo = ELO_GAME_SET.has(game.id);
                    const liveRooms = overview.server.roomsByGame[game.id] ?? 0;

                    return (
                      <article
                        key={game.id}
                        data-testid={`admin-row-${game.id}`}
                        className={`adm-game-card ${entry.enabled ? '' : 'is-disabled'}`}
                      >
                        <div className="adm-game-top">
                          <div
                            className="adm-game-ico"
                            style={{
                              background: entry.enabled ? `${game.accentColor}22` : 'rgba(100,116,139,0.16)',
                              color: entry.enabled ? game.accentColor : '#64748b',
                            }}
                          >
                            <Icon size={21} />
                          </div>
                          <div className="adm-game-info">
                            <div className="adm-game-title-row">
                              <h3>{pick(game.title)}</h3>
                              <span className={`adm-pill ${entry.enabled ? 'ok' : 'off'}`}>
                                {entry.enabled
                                  ? pick({ en: 'Active', vi: 'Đang mở', ko: '활성', zh: '启用' })
                                  : pick({ en: 'Disabled', vi: 'Đang tắt', ko: '비활성', zh: '停用' })}
                              </span>
                              <span className={`adm-pill ${isElo ? 'elo' : 'solo'}`}>
                                {isElo ? 'ELO' : 'Solo'}
                              </span>
                              {game.hidden && (
                                <span className="adm-pill warn">
                                  {pick({ en: 'Hidden', vi: 'Ẩn Hub', ko: '숨김', zh: '隐藏' })}
                                </span>
                              )}
                            </div>
                            <p className="adm-game-desc">{pick(game.subtitle)}</p>
                          </div>
                        </div>

                        <div className="adm-game-foot">
                          <span className="adm-game-meta">
                            {liveRooms > 0
                              ? `${liveRooms} ${pick({ en: 'live room(s)', vi: 'phòng đang chạy', ko: '활성 방', zh: '个活跃房间' })}`
                              : entry.updatedAt
                                ? `${pick({ en: 'Updated', vi: 'Cập nhật', ko: '변경', zh: '更新' })}: ${new Date(entry.updatedAt).toLocaleString()}`
                                : game.path}
                          </span>
                          <div className="adm-game-actions">
                            <button
                              type="button"
                              className="adm-mini-btn"
                              disabled={!entry.enabled}
                              onClick={() => onOpenGame(game.path)}
                            >
                              <ExternalLink size={12} />
                              {pick({ en: 'Open', vi: 'Mở', ko: '열기', zh: '打开' })}
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={entry.enabled}
                              disabled={isBusy}
                              data-testid={`admin-toggle-${game.id}`}
                              onClick={() => void handleToggleGame(game.id, !entry.enabled)}
                              className={`adm-switch ${entry.enabled ? 'is-on' : ''}`}
                            >
                              <span className="adm-switch-thumb" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* TAB 3: LIVE ROOMS */}
            {activeTab === 'rooms' && (
              <section className="adm-panel">
                <div className="adm-toolbar">
                  <div className="adm-filter-row">
                    {(['all', ...MULTIPLAYER_IDS] as const).map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`adm-chip ${roomFilter === id ? 'is-active' : ''}`}
                        onClick={() => setRoomFilter(id)}
                      >
                        {id === 'all'
                          ? pick({ en: 'All Games', vi: 'Tất cả', ko: '전체', zh: '全部' })
                          : gameTitleById(id)}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredRooms.length === 0 ? (
                  <div className="adm-empty">
                    {pick({
                      en: 'No active rooms right now. Rooms appear here live whenever players create a table.',
                      vi: 'Hiện không có phòng nào đang mở. Danh sách sẽ tự cập nhật ngay khi có người tạo phòng.',
                      ko: '현재 열려 있는 방이 없습니다.',
                      zh: '当前没有活跃房间。有玩家创建房间后会实时显示在这里。',
                    })}
                  </div>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>{pick({ en: 'Game', vi: 'Trò chơi', ko: '게임', zh: '游戏' })}</th>
                          <th>{pick({ en: 'Room Code', vi: 'Mã phòng', ko: '방 코드', zh: '房号' })}</th>
                          <th>{pick({ en: 'Status', vi: 'Trạng thái', ko: '상태', zh: '状态' })}</th>
                          <th>{pick({ en: 'Players', vi: 'Người chơi', ko: '플레이어', zh: '玩家' })}</th>
                          <th>{pick({ en: 'Action', vi: 'Thao tác', ko: '작업', zh: '操作' })}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRooms.map((r) => {
                          const rKey = `${r.gameId}:${r.roomId}`;
                          const confirming = confirmCloseKey === rKey;
                          return (
                            <tr key={rKey}>
                              <td>{gameTitleById(r.gameId)}</td>
                              <td>
                                <span className="adm-code">{r.roomId}</span>
                              </td>
                              <td>
                                <span
                                  className={`adm-pill ${
                                    r.status === 'playing'
                                      ? 'ok'
                                      : r.status === 'lobby'
                                        ? 'info'
                                        : 'warn'
                                  }`}
                                >
                                  {r.status}
                                </span>
                              </td>
                              <td>
                                <div className="adm-player-chips">
                                  {r.players.map((p, idx) => (
                                    <span
                                      key={idx}
                                      className={`adm-player-chip ${p.isOnline ? '' : 'is-off'}`}
                                    >
                                      {p.isBot ? <Bot size={11} /> : <span className="dot" />}
                                      {p.name}
                                    </span>
                                  ))}
                                  {r.spectatorCount > 0 && (
                                    <span className="adm-player-chip">
                                      👁 {r.spectatorCount}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                {confirming ? (
                                  <div className="adm-row-actions">
                                    <button
                                      type="button"
                                      className="adm-mini-btn danger"
                                      onClick={() => void handleCloseRoom(r.gameId, r.roomId)}
                                    >
                                      <Check size={12} />
                                      {pick({ en: 'Confirm', vi: 'Xác nhận', ko: '확인', zh: '确认' })}
                                    </button>
                                    <button
                                      type="button"
                                      className="adm-mini-btn"
                                      onClick={() => setConfirmCloseKey(null)}
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="adm-mini-btn danger"
                                    onClick={() => setConfirmCloseKey(rKey)}
                                  >
                                    <Trash2 size={12} />
                                    {pick({ en: 'Close Room', vi: 'Đóng phòng', ko: '방 종료', zh: '关闭房间' })}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: HALL OF FAME & ELO MANAGEMENT */}
            {activeTab === 'ratings' && (
              <section className="adm-panel">
                <div className="adm-toolbar">
                  <div className="adm-search-box">
                    <Search size={15} />
                    <input
                      type="text"
                      value={ratingSearch}
                      onChange={(e) => setRatingSearch(e.target.value)}
                      placeholder={pick({
                        en: 'Search player name or user ID…',
                        vi: 'Tìm tên người chơi hoặc User ID…',
                        ko: '플레이어 이름 또는 ID 검색…',
                        zh: '搜索玩家昵称或 ID…',
                      })}
                    />
                  </div>
                  <div className="adm-filter-row">
                    {(['all', ...GAME_REGISTRY.map((g) => g.id)] as const).map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`adm-chip ${ratingGameFilter === id ? 'is-active' : ''}`}
                        onClick={() => setRatingGameFilter(id)}
                      >
                        {id === 'all'
                          ? pick({ en: 'All Games', vi: 'Tất cả', ko: '전체', zh: '全部' })
                          : gameTitleById(id)}
                      </button>
                    ))}
                  </div>
                </div>

                {ratings.length === 0 ? (
                  <div className="adm-empty">
                    {pick({
                      en: 'No player ratings match this filter.',
                      vi: 'Không có bản ghi xếp hạng nào khớp với bộ lọc.',
                      ko: '조건에 맞는 랭킹 기록이 없습니다.',
                      zh: '没有符合条件的排名记录。',
                    })}
                  </div>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>{pick({ en: 'Player', vi: 'Người chơi', ko: '플레이어', zh: '玩家' })}</th>
                          <th>{pick({ en: 'Game', vi: 'Trò chơi', ko: '게임', zh: '游戏' })}</th>
                          <th>{pick({ en: 'ELO / Score', vi: 'ELO / Kỷ lục', ko: 'ELO / 점수', zh: 'ELO / 最高分' })}</th>
                          <th>{pick({ en: 'W / G', vi: 'Thắng / Trận', ko: '승 / 판', zh: '胜 / 局' })}</th>
                          <th>{pick({ en: 'Actions', vi: 'Thao tác', ko: '관리', zh: '操作' })}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ratings.map((row) => {
                          const rKey = `${row.userId}:${row.gameId}`;
                          const isEditing = editingKey === rKey;
                          const isConfirmDel = confirmDeleteRating === rKey;
                          const isBusy = ratingBusyKey === rKey;

                          return (
                            <tr key={rKey}>
                              <td>
                                <div className="adm-user-cell">
                                  {row.avatarUrl ? (
                                    <img
                                      src={row.avatarUrl}
                                      alt=""
                                      className="adm-avatar"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <span className="adm-avatar-init">
                                      {row.displayName.slice(0, 1).toUpperCase()}
                                    </span>
                                  )}
                                  <div>
                                    <strong>{row.displayName}</strong>
                                    <span className="adm-user-sub">{row.userId.slice(0, 12)}</span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span className={`adm-pill ${row.metricMode === 'elo' ? 'elo' : 'solo'}`}>
                                  {gameTitleById(row.gameId)}
                                </span>
                              </td>
                              <td>
                                {isEditing ? (
                                  <div className="adm-inline-edit">
                                    <input
                                      type="number"
                                      value={editDraft}
                                      onChange={(e) => setEditDraft(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') void handleSaveRating(row);
                                        if (e.key === 'Escape') setEditingKey(null);
                                      }}
                                      autoFocus
                                    />
                                    <button
                                      type="button"
                                      className="adm-mini-btn ok"
                                      disabled={isBusy}
                                      onClick={() => void handleSaveRating(row)}
                                    >
                                      <Check size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      className="adm-mini-btn"
                                      onClick={() => setEditingKey(null)}
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 800 }}>
                                    <TierCrest tier={row.tier} size={20} />
                                    {row.metricMode === 'score'
                                      ? `${row.bestScore.toLocaleString()} pts`
                                      : `${row.elo} ELO`}
                                  </span>
                                )}
                              </td>
                              <td style={{ fontVariantNumeric: 'tabular-nums', color: '#94aecb' }}>
                                {row.wins} / {row.gamesPlayed}
                              </td>
                              <td>
                                <div className="adm-row-actions">
                                  <button
                                    type="button"
                                    className="adm-mini-btn"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setEditingKey(rKey);
                                      setEditDraft(
                                        String(row.metricMode === 'score' ? row.bestScore : row.elo),
                                      );
                                    }}
                                  >
                                    <Pencil size={12} />
                                    {pick({ en: 'Edit', vi: 'Sửa', ko: '수정', zh: '编辑' })}
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-mini-btn"
                                    disabled={isBusy}
                                    title={pick({ en: 'Reset to default', vi: 'Đặt lại mặc định', ko: '초기화', zh: '重置默认' })}
                                    onClick={() => void handleResetRating(row)}
                                  >
                                    <RotateCcw size={12} />
                                    Reset
                                  </button>
                                  {isConfirmDel ? (
                                    <>
                                      <button
                                        type="button"
                                        className="adm-mini-btn danger"
                                        disabled={isBusy}
                                        onClick={() => void handleDeleteRating(row)}
                                      >
                                        <Check size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        className="adm-mini-btn"
                                        onClick={() => setConfirmDeleteRating(null)}
                                      >
                                        <X size={12} />
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      className="adm-mini-btn danger"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteRating(rKey)}
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {toast && (
        <div className={`adm-toast ${toast.err ? 'is-err' : ''}`} role="status">
          {toast.err ? <X size={15} /> : <Check size={15} />}
          {toast.text}
        </div>
      )}
    </div>
  );
};
