import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.js';
import { LanguageToggle } from './LanguageToggle.js';
import { AccountMenu } from '../auth/AccountMenu.js';
import { GAME_REGISTRY, getGameIcon } from '../registry.js';
import type { GameConfigEntry } from './AdminPage.js';
import './game-hub.css';

interface PublicWaitingRoom {
  gameId: string;
  roomId: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  humanCount: number;
  botCount: number;
  joinPath: string;
}

interface GameHubProps {
  gamesConfig: Record<string, GameConfigEntry>;
  onSelectGame: (path: string) => void;
  onOpenAdmin: () => void;
  onOpenHallOfFame: () => void;
  onOpenProfile: (userId?: string) => void;
}

function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

export const GameHub: React.FC<GameHubProps> = ({
  gamesConfig,
  onSelectGame,
  onOpenAdmin,
  onOpenHallOfFame,
  onOpenProfile,
}) => {
  const knocks = useRef<number[]>([]);
  const { pick } = useI18n();
  const [hoveredGlow, setHoveredGlow] = useState<string | null>(null);
  const [liveRooms, setLiveRooms] = useState<PublicWaitingRoom[]>([]);
  const [onlineSockets, setOnlineSockets] = useState<number>(0);
  const [roomsLoading, setRoomsLoading] = useState<boolean>(false);

  const loadLiveRooms = useCallback(async (silent = false) => {
    if (!silent) setRoomsLoading(true);
    try {
      const res = await fetch(`${apiBase()}/api/rooms/public`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        onlineSockets?: number;
        rooms?: PublicWaitingRoom[];
      };
      setOnlineSockets(data.onlineSockets ?? 0);
      setLiveRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch {
      /* ignore transient offline blip */
    } finally {
      if (!silent) setRoomsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveRooms(true);
    const id = window.setInterval(() => {
      if (!document.hidden) void loadLiveRooms(true);
    }, 8_000);
    return () => window.clearInterval(id);
  }, [loadLiveRooms]);

  return (
    <div
      className="hub-shell"
      style={
        hoveredGlow
          ? ({ '--hub-glow': hoveredGlow } as React.CSSProperties)
          : undefined
      }
    >
      <header className="hub-header">
        <div className="hub-header-inner">
          <div className="hub-brand">
            <button type="button" className="hub-logo" aria-label={pick({en:'ONE · private entrance',vi:'ONE · lối vào riêng',ko:'ONE · 비밀 입구',zh:'ONE · 私人入口'})} onClick={() => {
              const now = Date.now();
              knocks.current = [...knocks.current.filter(t => now-t < 1800), now];
              if (knocks.current.length >= 3 && gamesConfig.poker?.enabled !== false) {
                knocks.current = [];
                onSelectGame('/poker');
              }
            }}>ONE</button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                {pick({
                  en: 'ONE Maritime Games',
                  vi: 'Cổng Game Hàng Hải ONE',
                  ko: 'ONE 해상 게임 허브',
                  zh: 'ONE 海运游戏大厅',
                })}
              </h1>
              <p className="text-[11px] text-slate-400">
                {pick({
                  en: 'Solo & multiplayer arcade',
                  vi: 'Chơi một mình hoặc cùng bạn bè',
                  ko: '싱글 및 멀티플레이',
                  zh: '单人及多人游戏',
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenHallOfFame}
              data-testid="hub-hof-btn"
              className="hub-hof-btn"
            >
              <Trophy size={14} />
              <span className="hidden sm:inline">
                {pick({
                  en: 'Hall of Fame',
                  vi: 'Bảng Danh Vọng',
                  ko: '명예의 전당',
                  zh: '荣誉榜',
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenProfile()}
              data-testid="hub-profile-btn"
              className="hub-profile-btn"
              title={pick({ en: 'Captain Profiles', vi: 'Hồ Sơ Thuyền Trưởng', ko: '선장 프로필', zh: '船长档案' })}
            >
              <UserRound size={14} />
              <span className="hidden md:inline">
                {pick({
                  en: 'Profiles',
                  vi: 'Hồ sơ',
                  ko: '프로필',
                  zh: '档案',
                })}
              </span>
            </button>
            <AccountMenu variant="hub" />
            <button
              type="button"
              onClick={onOpenAdmin}
              data-testid="hub-admin-btn"
              aria-label="Admin"
              title="Admin"
              className="hub-admin-btn"
            >
              <ShieldCheck size={14} />
              <span className="hidden sm:inline">Admin</span>
            </button>
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="hub-main">
        <div className="hub-hero">
          <span className="hub-eyebrow">
            <Compass size={13} />
            {pick({
              en: 'ONE Fleet Arcade • Live Multiplayer',
              vi: 'Hạm đội ONE • Chơi trực tuyến & LAN',
              ko: 'ONE 플릿 아케이드 • 실시간 멀티플레이',
              zh: 'ONE 舰队大厅 • 实时多人对战',
            })}
          </span>
          <h2 className="hub-title">
            {pick({
              en: 'Choose a game to set sail',
              vi: 'Chọn trò chơi để ra khơi',
              ko: '플레이할 게임을 선택하세요',
              zh: '选择一款游戏起航',
            })}
          </h2>
          <p className="hub-subtitle">
            {pick({
              en: 'Every title runs in its own 3D harbor & lobby. Jump into a solo campaign, battle AI, or host a room for friends.',
              vi: 'Mỗi trò chơi có không gian 3D và phòng chờ độc lập. Chơi chiến dịch solo, đấu với Bot hoặc tạo phòng mời bạn bè.',
              ko: '각 게임은 독립된 3D 해역과 대기실로 운영됩니다. 솔로 캠페인, AI 대전, 친구 초대를 즐겨보세요.',
              zh: '每款游戏均拥有独立的 3D 海域与大厅，支持单人战役、AI 对战与好友开黑。',
            })}
          </p>
        </div>

        {/* Live Waiting Rooms Bar */}
        <section
          className={`hub-live-strip ${liveRooms.length === 0 ? 'is-empty' : ''}`}
          aria-label="Live Waiting Rooms"
          data-testid="hub-live-rooms"
        >
          <div className="hub-live-head">
            <div className="hub-live-title">
              <span className="hub-live-dot" aria-hidden="true" />
              <strong>
                {pick({
                  en: 'Live Waiting Rooms',
                  vi: 'Phòng Đang Chờ',
                  ko: '실시간 대기 방',
                  zh: '实时等待房间',
                })}
              </strong>
              <span className="hub-live-count">{liveRooms.length}</span>
              {onlineSockets > 0 && (
                <span className="hub-live-online">
                  <Users size={12} />
                  {onlineSockets}{' '}
                  {pick({ en: 'online', vi: 'đang online', ko: '접속 중', zh: '在线' })}
                </span>
              )}
            </div>
            <div className="hub-live-right">
              {liveRooms.length === 0 && (
                <span className="hub-live-hint">
                  {pick({
                    en: 'No open tables yet — pick any multiplayer game below to host one.',
                    vi: 'Chưa có phòng đang chờ — chọn bất kỳ game online nào bên dưới để mở bàn mời đồng nghiệp.',
                    ko: '아직 열린 방이 없습니다 — 아래 멀티플레이 게임에서 방을 만들어 보세요.',
                    zh: '暂无开放房间 — 选择下方任意多人游戏即可开桌邀请好友。',
                  })}
                </span>
              )}
              <button
                type="button"
                className="hub-live-refresh"
                disabled={roomsLoading}
                onClick={() => void loadLiveRooms(false)}
                aria-label={pick({ en: 'Refresh rooms', vi: 'Làm mới phòng', ko: '방 새로고침', zh: '刷新房间' })}
              >
                <RefreshCw size={13} className={roomsLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {liveRooms.length > 0 && (
            <div className="hub-live-grid">
              {liveRooms.map((r) => {
                const reg = GAME_REGISTRY.find((g) => g.id === r.gameId);
                const Icon = reg ? getGameIcon(reg.icon) : Radio;
                const accent = reg?.accentColor ?? '#2dd4bf';
                return (
                  <button
                    key={`${r.gameId}:${r.roomId}`}
                    type="button"
                    className="hub-live-card"
                    style={{ '--live-accent': accent } as React.CSSProperties}
                    onClick={() => onSelectGame(r.joinPath)}
                  >
                    <span className="hub-live-card-ico">
                      <Icon size={16} />
                    </span>
                    <div className="hub-live-card-info">
                      <div className="hub-live-card-top">
                        <strong>{reg ? pick(reg.title) : r.gameId}</strong>
                        <span className="hub-live-code">{r.roomId}</span>
                      </div>
                      <small>
                        {r.hostName} · {r.playerCount}/{r.maxPlayers}{' '}
                        {pick({ en: 'seats', vi: 'người', ko: '명', zh: '人' })}
                      </small>
                    </div>
                    <span className="hub-live-join">
                      {pick({ en: 'Join', vi: 'Vào ngay', ko: '입장', zh: '加入' })}
                      <ArrowRight size={13} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="hub-grid">
          {GAME_REGISTRY.filter(game => !game.hidden).map((game) => {
            const Icon = getGameIcon(game.icon);
            const isEnabled = gamesConfig[game.id]?.enabled !== false;
            const tags = pick(game.highlights);

            return (
              <button
                key={game.id}
                type="button"
                disabled={!isEnabled}
                data-game={game.id}
                data-testid={`hub-game-${game.id}`}
                onClick={() => isEnabled && onSelectGame(game.path)}
                onMouseEnter={() => isEnabled && setHoveredGlow(game.accentGlow)}
                onMouseLeave={() => setHoveredGlow(null)}
                onFocus={() => isEnabled && setHoveredGlow(game.accentGlow)}
                onBlur={() => setHoveredGlow(null)}
                className="hub-card"
                style={
                  {
                    '--card-accent': game.accentColor,
                    '--card-glow': game.accentGlow,
                  } as React.CSSProperties
                }
              >
                <img
                  src={game.backgroundImage}
                  alt=""
                  aria-hidden="true"
                  className="hub-card-bg"
                />
                <div className="hub-card-scrim" aria-hidden="true" />

                <div className="hub-card-top">
                  <span className="hub-card-icon">
                    <Icon size={22} />
                  </span>
                  <span className={`hub-card-badge ${isEnabled ? '' : 'is-disabled'}`}>
                    {isEnabled
                      ? (typeof game.badge === 'string' ? game.badge : pick(game.badge))
                      : pick({ en: 'Disabled', vi: 'Đang tạm khóa', ko: '비활성', zh: '已停用' })}
                  </span>
                </div>

                <div className="hub-card-body">
                  <h3 className="hub-card-title">{pick(game.title)}</h3>
                  <p className="hub-card-desc">{pick(game.subtitle)}</p>

                  <div className="hub-card-tags">
                    {tags.map((tag) => (
                      <span key={tag} className="hub-card-tag">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="hub-card-foot">
                    <span className="hub-card-meta">{pick(game.meta)}</span>
                    {isEnabled ? (
                      <span className="hub-card-cta">
                        {pick({ en: 'Play now', vi: 'Vào chơi', ko: '시작하기', zh: '立即开始' })}
                        <ArrowRight size={15} />
                      </span>
                    ) : (
                      <span className="hub-card-locked">
                        <Lock size={14} />
                        {pick({ en: 'Maintenance', vi: 'Bảo trì', ko: '점검 중', zh: '维护中' })}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="hub-features">
          <span>
            <Users size={14} />
            {pick({
              en: 'Real-time PvP & Smart Bots',
              vi: 'PvP thời gian thực & Bot thông minh',
              ko: '실시간 PvP & 스마트 봇',
              zh: '实时 PvP 与智能 AI',
            })}
          </span>
          <span>
            <Radio size={14} />
            {pick({
              en: 'Instant Room Code & QR Join',
              vi: 'Vào phòng nhanh qua mã & QR',
              ko: '방 코드 & QR 간편 입장',
              zh: '房间码与二维码快速加入',
            })}
          </span>
          <span>
            <Compass size={14} />
            {pick({
              en: '3D & 2D Views Included',
              vi: 'Hỗ trợ cả góc nhìn 3D & 2D',
              ko: '3D & 2D 뷰 모두 지원',
              zh: '同时支持 3D 与 2D 视图',
            })}
          </span>
        </div>
      </main>
    </div>
  );
};
