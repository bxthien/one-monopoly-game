import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Calendar,
  Crown,
  History,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { RankTierId } from '@one-games/poker-shared';
import { useI18n } from '../i18n/I18nContext.js';
import { useAuth } from '../auth/AuthContext.js';
import { AccountMenu } from '../auth/AccountMenu.js';
import { LanguageToggle } from './LanguageToggle.js';
import { GAME_REGISTRY, getGameIcon } from '../registry.js';
import {
  ACHIEVEMENT_META,
  ALL_ACHIEVEMENTS,
  AchievementMedal,
  TIER_META,
  TierCrest,
  type AchievementBadgeId,
} from './RankBadges.js';
import './hall-of-fame.css';

interface HallEntry {
  rank: number;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  gameId: string;
  metricMode: 'elo' | 'score' | 'prestige';
  scoreValue: number;
  elo: number;
  peakElo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  gamesActive: number;
  tier: RankTierId;
  badges: AchievementBadgeId[];
}

interface HallPayload {
  game: string;
  season: 'all' | string;
  currentSeason: string;
  availableSeasons: string[];
  monthlyReady: boolean;
  metricMode: 'elo' | 'score' | 'prestige';
  storage: 'supabase' | 'local';
  entries: HallEntry[];
  me: HallEntry | null;
  totalRankedPlayers: number;
}

const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatSeasonLabel(seasonKey: string, lang: 'en' | 'vi' | 'ko' | 'zh'): string {
  const [y, mStr] = seasonKey.split('-');
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return seasonKey;
  if (lang === 'vi') return `Tháng ${m}/${y}`;
  if (lang === 'ko') return `${y}년 ${m}월`;
  if (lang === 'zh') return `${y}年${m}月`;
  return `${MONTH_NAMES_EN[m - 1]} ${y}`;
}

function getClientFallbackSeason(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

const TAB_ORDER = [
  'all',
  'poker',
  'manifest',
  'monopoly',
  'battleship',
  'harbor-race',
  'harbor-stack',
  'fleet-merge',
  'cargo-balance',
] as const;

function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

export const HallOfFamePage: React.FC<{
  initialGame?: string;
  onBackToHub: () => void;
  onOpenGame: (path: string) => void;
  onOpenProfile?: (userId?: string) => void;
}> = ({ initialGame, onBackToHub, onOpenGame, onOpenProfile }) => {
  const { lang, pick } = useI18n();
  const auth = useAuth();
  const [selectedGame, setSelectedGame] = useState<string>(() =>
    initialGame && (TAB_ORDER as readonly string[]).includes(initialGame)
      ? initialGame
      : 'all',
  );
  const [selectedSeason, setSelectedSeason] = useState<string>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('season')?.trim();
      if (q && (q === 'all' || q === 'current' || /^\d{4}-(0[1-9]|1[0-2])$/.test(q))) {
        return q;
      }
    } catch {
      /* ignore */
    }
    return 'all';
  });
  const [data, setData] = useState<HallPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const headers: Record<string, string> = auth.accessToken
      ? { Authorization: `Bearer ${auth.accessToken}` }
      : {};
    void fetch(
      `${apiBase()}/api/hall-of-fame?game=${encodeURIComponent(selectedGame)}&season=${encodeURIComponent(selectedSeason)}&limit=50`,
      { headers },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((payload: HallPayload | null) => {
        if (active && payload) setData(payload);
      })
      .catch(() => {
        /* keep previous state */
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedGame, selectedSeason, auth.accessToken]);

  const currentSeason = data?.currentSeason ?? getClientFallbackSeason();
  const pastSeasons = (data?.availableSeasons ?? []).filter((s) => s !== currentSeason);
  const isAllTime = selectedSeason === 'all';
  const isCurrentMonth = selectedSeason === 'current' || selectedSeason === currentSeason;
  const isPastMonth = !isAllTime && !isCurrentMonth;

  const activeRegistry = GAME_REGISTRY.find((g) => g.id === selectedGame);
  const entries = data?.entries ?? [];
  const top3 = entries.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]]; // #2 left, #1 center, #3 right

  const metricLabel =
    data?.metricMode === 'score'
      ? pick({ en: 'Best Score', vi: 'Điểm cao nhất', ko: '최고 점수', zh: '最高分' })
      : data?.metricMode === 'prestige'
        ? pick({ en: 'Prestige', vi: 'Điểm Danh Vọng', ko: '명예 점수', zh: '声望分' })
        : 'ELO';

  const unlockedSet = new Set<AchievementBadgeId>(data?.me?.badges ?? []);

  return (
    <div className="hof-shell">
      <header className="hof-header">
        <div className="hof-header-inner">
          <div className="hof-brand">
            <button
              type="button"
              className="hof-back-btn"
              onClick={onBackToHub}
              data-testid="hof-back-btn"
              aria-label={pick({ en: 'Back to Hub', vi: 'Về cổng game', ko: '허브로', zh: '返回大厅' })}
            >
              <ArrowLeft size={16} />
            </button>
            <span className="hof-logo">ONE</span>
            <span className="hof-sep" />
            <div className="hof-title-wrap">
              <Trophy size={16} className="hof-gold-icon" />
              <h1>
                {pick({
                  en: 'Hall of Fame',
                  vi: 'Bảng Danh Vọng',
                  ko: '명예의 전당',
                  zh: '荣誉殿堂',
                })}
              </h1>
            </div>
          </div>

          <div className="hof-header-actions">
            <AccountMenu variant="hub" />
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="hof-main">
        {/* Hero Header */}
        <section className="hof-hero">
          <span className="hof-eyebrow">
            <Crown size={13} />
            {pick({
              en: 'ONE Maritime Champions • Ranks & Emblems',
              vi: 'Vinh Danh Cao Thủ ONE • Bậc Hạng & Huy Hiệu',
              ko: 'ONE 챔피언 • 랭크 & 배지',
              zh: 'ONE 冠军榜 • 段位与勋章',
            })}
          </span>
          <h2>
            {activeRegistry
              ? activeRegistry.title[lang]
              : pick({
                  en: 'All-Game Hall of Fame',
                  vi: 'Bảng Danh Vọng Toàn Hệ Thống',
                  ko: '전체 게임 명예의 전당',
                  zh: '全游戏总荣誉榜',
                })}
          </h2>
          <p>
            {pick({
              en: 'Climb per-game rankings via ELO battles or arcade high scores and collect prestigious maritime emblems.',
              vi: 'Leo bảng xếp hạng theo từng trò chơi bằng điểm ELO hoặc kỷ lục điểm số và sưu tầm bộ huy hiệu danh giá.',
              ko: '게임별 ELO와 최고 기록으로 순위를 올리고 명예 배지를 수집하세요.',
              zh: '在每款游戏中通过排位 ELO 或高分纪录冲击榜单，收集专属荣誉勋章。',
            })}
          </p>
        </section>

        {/* Season Switcher: Monthly (Independent Reset) vs All-Time */}
        <section className="hof-season-bar" aria-label="Leaderboard Season" data-testid="hof-season-bar">
          <div className="hof-season-pills">
            <button
              type="button"
              data-testid="hof-season-all"
              className={`hof-season-pill ${isAllTime ? 'is-active' : ''}`}
              onClick={() => setSelectedSeason('all')}
            >
              <Trophy size={14} />
              <span>
                {pick({
                  en: 'All-Time',
                  vi: 'Toàn thời gian',
                  ko: '전체 기간',
                  zh: '总榜（永久）',
                })}
              </span>
            </button>
            <button
              type="button"
              data-testid="hof-season-current"
              className={`hof-season-pill ${isCurrentMonth ? 'is-active' : ''}`}
              onClick={() => setSelectedSeason('current')}
            >
              <Calendar size={14} />
              <span>
                {pick({
                  en: `This Month (${formatSeasonLabel(currentSeason, 'en')})`,
                  vi: `Tháng này (${formatSeasonLabel(currentSeason, 'vi')})`,
                  ko: `이번 달 (${formatSeasonLabel(currentSeason, 'ko')})`,
                  zh: `本月 (${formatSeasonLabel(currentSeason, 'zh')})`,
                })}
              </span>
            </button>
            {pastSeasons.length > 0 && (
              <label className={`hof-season-select-wrap ${isPastMonth ? 'is-active' : ''}`}>
                <History size={14} />
                <select
                  aria-label={pick({ en: 'Past months', vi: 'Xem các tháng trước', ko: '지난 달 기록', zh: '往期月榜' })}
                  value={isPastMonth ? selectedSeason : ''}
                  onChange={(e) => {
                    if (e.target.value) setSelectedSeason(e.target.value);
                  }}
                >
                  <option value="">
                    {pick({
                      en: 'Past Months…',
                      vi: 'Các tháng trước…',
                      ko: '지난 달…',
                      zh: '往期月份…',
                    })}
                  </option>
                  {pastSeasons.map((s) => (
                    <option key={s} value={s}>
                      {formatSeasonLabel(s, lang)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {!isAllTime && (
            <p className="hof-season-note">
              {data && data.monthlyReady === false
                ? pick({
                    en: 'Monthly table not initialized yet — run migration 003_monthly_seasons.sql on Supabase.',
                    vi: 'Chưa khởi tạo bảng theo tháng — hãy chạy file 003_monthly_seasons.sql trên Supabase SQL Editor.',
                    ko: '월간 테이블이 아직 없습니다 — Supabase에서 003_monthly_seasons.sql을 실행하세요.',
                    zh: '尚未初始化月榜数据表 — 请在 Supabase 中执行 003_monthly_seasons.sql。',
                  })
                : pick({
                    en: 'Monthly seasons reset fresh to 1200 ELO / 0 Solo score on the 1st of each month · All-Time ELO is kept forever.',
                    vi: 'Mùa giải tháng tự làm mới về 1200 ELO (hoặc 0 điểm Solo) vào ngày 01 hàng tháng · ELO Toàn thời gian vẫn giữ mãi mãi.',
                    ko: '월간 시즌은 매월 1일 1200 ELO / 솔로 0점으로 새로 시작하며 전체 ELO는 영구 보존됩니다.',
                    zh: '每月 1 日月榜重置为 1200 ELO / 单人 0 分，总榜 ELO 永久累计。',
                  })}
            </p>
          )}
        </section>

        {/* Per-Game Tab Switcher */}
        <nav className="hof-tabs" aria-label="Game Leaderboards" data-testid="hof-game-tabs">
          {TAB_ORDER.map((id) => {
            const reg = GAME_REGISTRY.find((g) => g.id === id);
            const Icon = reg ? getGameIcon(reg.icon) : Sparkles;
            const label = reg
              ? reg.title[lang]
              : pick({ en: 'Overall', vi: 'Tổng hợp', ko: '종합', zh: '总榜' });
            const accent = reg?.accentColor ?? '#f5c542';
            const active = selectedGame === id;

            return (
              <button
                key={id}
                type="button"
                className={`hof-tab ${active ? 'is-active' : ''}`}
                data-testid={`hof-tab-${id}`}
                style={{ '--tab-accent': accent } as React.CSSProperties}
                onClick={() => setSelectedGame(id)}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Top 3 Podium Stage */}
        {!loading && top3.length > 0 && (
          <section className="hof-podium" aria-label="Top 3 Champions" data-testid="hof-podium">
            {podiumOrder.map((entry, slotIdx) => {
              if (!entry) return <div key={`empty-${slotIdx}`} className="hof-podium-empty" />;
              const tierInfo = TIER_META[entry.tier];
              const isFirst = entry.rank === 1;
              return (
                <article
                  key={entry.userId}
                  className={`hof-podium-card rank-${entry.rank}`}
                  style={{ '--tier-color': tierInfo.color, '--tier-glow': tierInfo.glow, cursor: onOpenProfile ? 'pointer' : undefined } as React.CSSProperties}
                  onClick={() => onOpenProfile?.(entry.userId)}
                  title={pick({ en: 'View captain profile', vi: 'Xem hồ sơ thuyền trưởng', ko: '선장 프로필 보기', zh: '查看船长档案' })}
                >
                  {isFirst && (
                    <span className="hof-podium-crown">
                      <Crown size={18} />
                    </span>
                  )}
                  <div className="hof-podium-rank">#{entry.rank}</div>
                  <div className="hof-podium-avatar-wrap">
                    {entry.avatarUrl ? (
                      <img
                        src={entry.avatarUrl}
                        alt={entry.displayName}
                        className="hof-podium-avatar"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="hof-podium-avatar hof-avatar-init">
                        {entry.displayName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <TierCrest tier={entry.tier} size={38} className="hof-podium-crest" />
                  </div>
                  <h3>{entry.displayName}</h3>
                  <div className="hof-podium-tier" style={{ color: tierInfo.color }}>
                    {tierInfo.name[lang]}
                  </div>
                  <div className="hof-podium-metric">
                    <strong>{entry.scoreValue.toLocaleString()}</strong>
                    <span>{metricLabel}</span>
                  </div>
                  <div className="hof-podium-sub">
                    {entry.gamesPlayed} {pick({ en: 'games', vi: 'trận', ko: '경기', zh: '场' })} ·{' '}
                    {entry.wins} {pick({ en: 'wins', vi: 'thắng', ko: '승', zh: '胜' })}
                  </div>
                  {entry.badges.length > 0 && (
                    <div className="hof-medal-row">
                      {entry.badges.map((b) => (
                        <AchievementMedal key={b} badge={b} lang={lang} size={24} />
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        <div className="hof-content-grid">
          {/* Main Rankings Table */}
          <section className="hof-board-card" data-testid="hof-table">
            <div className="hof-board-head">
              <div>
                <h3>
                  {activeRegistry ? activeRegistry.title[lang] : pick({ en: 'Global Standings', vi: 'Xếp hạng toàn diện', ko: '전체 순위', zh: '综合排名' })}
                </h3>
                <small>
                  {data?.totalRankedPlayers ?? 0}{' '}
                  {pick({ en: 'ranked players', vi: 'người chơi đã ghi danh', ko: '명의 랭커', zh: '位上榜玩家' })}
                </small>
              </div>
              {activeRegistry && (
                <button
                  type="button"
                  className="hof-play-btn"
                  onClick={() => onOpenGame(activeRegistry.path)}
                >
                  <span>{pick({ en: 'Play Now', vi: 'Chơi ngay', ko: '플레이', zh: '立即开玩' })}</span>
                  <ArrowUpRight size={14} />
                </button>
              )}
            </div>

            {loading ? (
              <div className="hof-empty">
                {pick({ en: 'Loading rankings...', vi: 'Đang tải bảng danh vọng...', ko: '불러오는 중...', zh: '正在加载榜单...' })}
              </div>
            ) : entries.length === 0 ? (
              <div className="hof-empty" data-testid="hof-empty">
                <Trophy size={34} className="hof-empty-icon" />
                <strong>
                  {pick({
                    en: 'Be the first champion on this board!',
                    vi: 'Hãy trở thành người đầu tiên ghi danh bảng này!',
                    ko: '이 보드의 첫 번째 챔피언이 되어보세요!',
                    zh: '成为本榜首位登顶冠军！',
                  })}
                </strong>
                <p>
                  {pick({
                    en: 'Sign in with Google and complete a Ranked match or solo run to claim the #1 Crown.',
                    vi: 'Đăng nhập Google và hoàn thành 1 trận Đấu Hạng hoặc lượt chơi đơn để nhận vương miện #1.',
                    ko: 'Google 로그인 후 랭크 경기나 솔로 기록을 완료해 1위를 차지하세요.',
                    zh: '使用 Google 登录并完成排位对局或单人挑战即可夺取 #1 皇冠。',
                  })}
                </p>
                {activeRegistry && (
                  <button
                    type="button"
                    className="hof-play-btn"
                    onClick={() => onOpenGame(activeRegistry.path)}
                  >
                    <span>{pick({ en: 'Enter Game', vi: 'Vào game ngay', ko: '게임 시작', zh: '进入游戏' })}</span>
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            ) : (
              <ol className="hof-list">
                {entries.map((e) => {
                  const tierInfo = TIER_META[e.tier];
                  const isMe = auth.profile?.userId === e.userId;
                  return (
                    <li
                      key={e.userId}
                      className={`hof-row ${isMe ? 'is-me' : ''}`}
                      style={onOpenProfile ? { cursor: 'pointer' } : undefined}
                      onClick={() => onOpenProfile?.(e.userId)}
                      title={pick({ en: 'View captain profile', vi: 'Xem hồ sơ thuyền trưởng', ko: '선장 프로필 보기', zh: '查看船长档案' })}
                    >
                      <span className={`hof-rank-num ${e.rank <= 3 ? `top-${e.rank}` : ''}`}>
                        #{e.rank}
                      </span>
                      <div className="hof-player-cell">
                        {e.avatarUrl ? (
                          <img
                            src={e.avatarUrl}
                            alt={e.displayName}
                            className="hof-row-avatar"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="hof-row-avatar hof-avatar-init">
                            {e.displayName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div className="hof-player-text">
                          <strong>{e.displayName}</strong>
                          <small>
                            {e.wins}W / {e.gamesPlayed}G
                            {e.gameId === 'all' && ` · ${e.gamesActive} ${pick({ en: 'games', vi: 'game', ko: '게임', zh: '款游戏' })}`}
                          </small>
                        </div>
                      </div>
                      <div className="hof-tier-cell">
                        <TierCrest tier={e.tier} size={28} />
                        <span style={{ color: tierInfo.color }}>{tierInfo.name[lang]}</span>
                      </div>
                      <div className="hof-badges-cell">
                        {e.badges.map((b) => (
                          <AchievementMedal key={b} badge={b} lang={lang} size={24} />
                        ))}
                      </div>
                      <div className="hof-metric-cell">
                        <strong>{e.scoreValue.toLocaleString()}</strong>
                        <small>{metricLabel}</small>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Right Column: Personal Honor Card + Badge & Tier Gallery */}
          <aside className="hof-side">
            {/* Personal Rank Card */}
            <section className="hof-side-card">
              <div className="hof-side-head">
                <Award size={16} className="hof-gold-icon" />
                <h3>
                  {pick({
                    en: 'Your Standing',
                    vi: 'Thành tích của bạn',
                    ko: '내 기록',
                    zh: '我的战绩',
                  })}
                </h3>
              </div>

              {auth.profile ? (
                data?.me ? (
                  <div className="hof-me-box">
                    <TierCrest tier={data.me.tier} size={56} />
                    <div>
                      <div className="hof-me-rank">
                        #{data.me.rank} ·{' '}
                        <span style={{ color: TIER_META[data.me.tier].color }}>
                          {TIER_META[data.me.tier].name[lang]}
                        </span>
                      </div>
                      <strong className="hof-me-score">
                        {data.me.scoreValue.toLocaleString()} {metricLabel}
                      </strong>
                      <small>
                        {data.me.wins}W / {data.me.gamesPlayed}G
                      </small>
                    </div>
                  </div>
                ) : (
                  <p className="hof-side-note">
                    {pick({
                      en: 'You are signed in! Finish 1 match in this game to appear on the Hall of Fame.',
                      vi: 'Bạn đã đăng nhập! Hoàn thành 1 trận ở game này để lên Bảng Danh Vọng.',
                      ko: '로그인 완료! 이 게임에서 1경기를 완료하면 명예의 전당에 등록됩니다.',
                      zh: '已登录！在本游戏完成 1 场对局即可登上荣誉榜。',
                    })}
                  </p>
                )
              ) : (
                <div className="hof-guest-box">
                  <p className="hof-side-note">
                    {pick({
                      en: 'Sign in with Google to save your ELO, record high scores, and collect badges.',
                      vi: 'Đăng nhập Google để lưu điểm ELO, kỷ lục điểm số và mở khóa bộ huy hiệu.',
                      ko: 'Google로 로그인하여 ELO와 배지를 저장하세요.',
                      zh: '登录 Google 即可保存排位分、高分纪录并收集勋章。',
                    })}
                  </p>
                </div>
              )}
            </section>

            {/* 6 Collectible Achievement Badges Showcase */}
            <section className="hof-side-card" data-testid="hof-badge-gallery">
              <div className="hof-side-head">
                <Sparkles size={16} className="hof-gold-icon" />
                <h3>
                  {pick({
                    en: 'Achievement Badges',
                    vi: 'Bộ Huy Hiệu Danh Dự',
                    ko: '명예 배지 도감',
                    zh: '荣誉勋章图鉴',
                  })}
                </h3>
              </div>
              <ul className="hof-badge-gallery">
                {ALL_ACHIEVEMENTS.map((id) => {
                  const meta = ACHIEVEMENT_META[id];
                  const earned = unlockedSet.has(id);
                  return (
                    <li key={id} className={earned ? 'is-earned' : ''}>
                      <AchievementMedal badge={id} lang={lang} size={32} locked={!earned} />
                      <div>
                        <strong style={{ color: earned ? meta.accent : undefined }}>
                          {meta.title[lang]}
                        </strong>
                        <small>{meta.desc[lang]}</small>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* 6 Metallic Rank Crests Reference */}
            <section className="hof-side-card">
              <div className="hof-side-head">
                <Crown size={16} className="hof-gold-icon" />
                <h3>
                  {pick({
                    en: 'Rank Crests',
                    vi: 'Hệ Thống Bậc Hạng',
                    ko: '랭크 티어',
                    zh: '段位徽章体系',
                  })}
                </h3>
              </div>
              <div className="hof-tier-grid">
                {(
                  [
                    ['bronze', '< 1150'],
                    ['silver', '1150+'],
                    ['gold', '1300+'],
                    ['platinum', '1500+'],
                    ['diamond', '1700+'],
                    ['grand_royale', '1900+'],
                  ] as const
                ).map(([tid, req]) => (
                  <div key={tid} className="hof-tier-item">
                    <TierCrest tier={tid} size={34} />
                    <strong style={{ color: TIER_META[tid].color }}>
                      {TIER_META[tid].name[lang]}
                    </strong>
                    <small>{req}</small>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default HallOfFamePage;
