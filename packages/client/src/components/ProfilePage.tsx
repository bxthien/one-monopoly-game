import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Copy,
  Gamepad2,
  Pencil,
  Search,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import type { RankTierId } from '@one-games/poker-shared';
import { useI18n } from '../i18n/I18nContext.js';
import { useAuth } from '../auth/AuthContext.js';
import { AccountMenu } from '../auth/AccountMenu.js';
import { LanguageToggle } from './LanguageToggle.js';
import { GAME_REGISTRY, getGameIcon } from '../registry.js';
import {
  ACHIEVEMENT_META,
  AchievementMedal,
  TIER_META,
  TierCrest,
  type AchievementBadgeId,
} from './RankBadges.js';
import './profile-page.css';

interface MatchHistoryEntry {
  id: string;
  gameId: string;
  metricMode: 'elo' | 'score';
  placement: number | null;
  playersCount: number;
  eloBefore: number | null;
  eloAfter: number | null;
  delta: number | null;
  score: number | null;
  createdAt: string;
}

interface PlayerBadgeProgress {
  id: AchievementBadgeId;
  earned: boolean;
  current: number;
  target: number;
  unit: 'rank' | 'streak' | 'games' | 'winrate' | 'elo' | 'games_active';
}

interface PlayerGameStat {
  gameId: string;
  metricMode: 'elo' | 'score';
  rank: number | null;
  elo: number;
  peakElo: number;
  bestScore: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  tier: RankTierId;
  monthlyRank: number | null;
  monthlyElo: number | null;
  monthlyBestScore: number | null;
  monthlyGames: number;
  monthlyWins: number;
}

interface PlayerProfilePayload {
  profile: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    joinedAt: string | null;
  };
  isSelf: boolean;
  currentSeason: string;
  historyReady: boolean;
  overall: {
    rank: number | null;
    prestige: number;
    tier: RankTierId;
    totalGames: number;
    totalWins: number;
    winRate: number;
    bestStreak: number;
    gamesActive: number;
    badges: AchievementBadgeId[];
  };
  badgeProgress: PlayerBadgeProgress[];
  games: PlayerGameStat[];
  recentMatches: MatchHistoryEntry[];
}

interface PlayerSearchSummary {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  rank: number | null;
  prestige: number;
  tier: RankTierId;
  gamesPlayed: number;
  wins: number;
  gamesActive: number;
}

function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

export const ProfilePage: React.FC<{
  targetUserId?: string;
  onBackToHub: () => void;
  onOpenHallOfFame: () => void;
  onOpenGame: (path: string) => void;
  onSelectUser: (userId?: string) => void;
}> = ({ targetUserId, onBackToHub, onOpenHallOfFame, onOpenGame, onSelectUser }) => {
  const { lang, pick } = useI18n();
  const auth = useAuth();

  const [data, setData] = useState<PlayerProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [search, setSearch] = useState('');
  const [roster, setRoster] = useState<PlayerSearchSummary[]>([]);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Load player directory / search results (to inspect OTHER people's profiles!)
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const qs = new URLSearchParams({ limit: '16' });
      if (search.trim()) qs.set('q', search.trim());
      void fetch(`${apiBase()}/api/players/search?${qs.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((res: { players?: PlayerSearchSummary[] } | null) => {
          if (active && res?.players) setRoster(res.players);
        })
        .catch(() => {
          /* ignore */
        });
    }, 160);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    const headers: Record<string, string> = auth.accessToken
      ? { Authorization: `Bearer ${auth.accessToken}` }
      : {};

    const endpoint = targetUserId
      ? `${apiBase()}/api/profile/${encodeURIComponent(targetUserId)}`
      : auth.accessToken
        ? `${apiBase()}/api/profile/me`
        : null;

    if (!endpoint) {
      setData(null);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(endpoint, { headers });
      if (!res.ok) {
        setData(null);
        setNotFound(res.status === 404);
        return;
      }
      const payload = (await res.json()) as PlayerProfilePayload;
      setData(payload);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [targetUserId, auth.accessToken]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveName = async () => {
    const clean = nameDraft.trim();
    if (!clean) return;
    setSavingName(true);
    try {
      const ok = await auth.updateDisplayName(clean);
      if (ok) {
        setEditingName(false);
        await loadProfile();
      }
    } finally {
      setSavingName(false);
    }
  };

  const handleCopyProfileLink = async () => {
    if (!data) return;
    const url = `${window.location.origin}/profile/${encodeURIComponent(data.profile.userId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt(pick({ en: 'Profile link', vi: 'Link hồ sơ', ko: '프로필 링크', zh: '档案链接' }), url);
    }
  };

  const gameMeta = (gameId: string) => GAME_REGISTRY.find((g) => g.id === gameId);

  const visibleGames = (data?.games ?? []).filter((g) => {
    const reg = gameMeta(g.gameId);
    // Keep hidden Poker visible only if the player has actually played Poker
    if (reg?.hidden && g.gamesPlayed === 0) return false;
    return true;
  });

  return (
    <div className="prof-shell">
      <header className="prof-header">
        <div className="prof-header-inner">
          <div className="prof-brand">
            <button type="button" className="prof-back-btn" onClick={onBackToHub}>
              <ArrowLeft size={14} />
              {pick({ en: 'Hub', vi: 'Trang chủ', ko: '허브', zh: '大厅' })}
            </button>
            <h1>
              <UserRound size={17} color="#2dd4bf" />
              {pick({
                en: 'Captain Profile',
                vi: 'Hồ Sơ Thuyền Trưởng',
                ko: '선장 프로필',
                zh: '船长档案',
              })}
            </h1>
          </div>
          <div className="prof-header-actions">
            <button type="button" className="prof-back-btn" onClick={onOpenHallOfFame}>
              <Trophy size={14} color="#f5c542" />
              {pick({ en: 'Hall of Fame', vi: 'Bảng Danh Vọng', ko: '명예의 전당', zh: '荣誉榜' })}
            </button>
            <AccountMenu variant="hub" />
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="prof-main">
        {/* Player Search & Directory — View ANY Other Captain's Profile */}
        <section className="prof-finder" aria-label="Search captains" data-testid="profile-search-bar">
          <div className="prof-finder-top">
            <div className="prof-search-wrap">
              <Search size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="profile-search-input"
                placeholder={pick({
                  en: 'Search any captain to view their ELO & badges…',
                  vi: 'Tìm thuyền trưởng khác để xem ELO, kỷ lục & huy hiệu…',
                  ko: '다른 선장 이름을 검색해 프로필 보기…',
                  zh: '搜索其他船长查看 ELO 与勋章…',
                })}
              />
            </div>
            {auth.profile && targetUserId && targetUserId !== auth.profile.userId && (
              <button
                type="button"
                className="prof-self-btn"
                onClick={() => onSelectUser(undefined)}
              >
                <UserRound size={14} />
                {pick({ en: 'My Profile', vi: 'Hồ sơ của tôi', ko: '내 프로필', zh: '我的档案' })}
              </button>
            )}
          </div>

          {roster.length > 0 && (
            <div className="prof-roster" data-testid="profile-roster">
              {roster.map((p) => {
                const isSelected = data?.profile.userId === p.userId;
                return (
                  <button
                    key={p.userId}
                    type="button"
                    className={`prof-roster-chip ${isSelected ? 'is-active' : ''}`}
                    onClick={() => onSelectUser(p.userId)}
                  >
                    {p.avatarUrl ? (
                      <img src={p.avatarUrl} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="prof-roster-init">
                        {p.displayName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span>{p.displayName}</span>
                    {p.rank && <small>#{p.rank}</small>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Main Profile Body */}
        {loading ? (
          <section className="prof-section">
            <div className="prof-empty-box">
              {pick({ en: 'Loading captain dossier…', vi: 'Đang tải hồ sơ thuyền trưởng…', ko: '프로필 불러오는 중…', zh: '正在加载船长档案…' })}
            </div>
          </section>
        ) : !data ? (
          <section className="prof-section">
            <div className="prof-empty-box">
              <UserRound size={36} color="#475569" />
              <p style={{ margin: 0 }}>
                {notFound
                  ? pick({
                      en: 'Captain profile not found. Try picking a player from the roster above.',
                      vi: 'Không tìm thấy hồ sơ thuyền trưởng này. Hãy chọn một người chơi ở danh sách phía trên.',
                      ko: '해당 선장을 찾을 수 없습니다.',
                      zh: '未找到该船长档案，请从上方列表中选择。',
                    })
                  : pick({
                      en: 'Sign in with Google to view your own profile, or pick any captain above to inspect their stats!',
                      vi: 'Đăng nhập Google để xem hồ sơ của bạn, hoặc bấm chọn bất kỳ thuyền trưởng nào ở trên để xem thành tích của họ!',
                      ko: 'Google로 로그인해 내 프로필을 보거나 위 목록에서 다른 선장을 선택하세요!',
                      zh: '登录 Google 查看个人档案，或直接点击上方任意船长查看其战绩！',
                    })}
              </p>
              {!targetUserId && auth.configured && !auth.session && (
                <button
                  type="button"
                  className="prof-self-btn"
                  onClick={() => void auth.signInWithGoogle()}
                >
                  {pick({ en: 'Sign in with Google', vi: 'Đăng nhập Google', ko: 'Google 로그인', zh: 'Google 登录' })}
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* Hero Profile Card */}
            <section className="prof-hero" data-testid="profile-hero">
              <div className="prof-identity">
                <div className="prof-avatar-box">
                  {data.profile.avatarUrl ? (
                    <img
                      src={data.profile.avatarUrl}
                      alt={data.profile.displayName}
                      className="prof-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="prof-avatar-init">
                      {data.profile.displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="prof-avatar-crest">
                    <TierCrest tier={data.overall.tier} size={24} />
                  </span>
                </div>

                <div>
                  <div className="prof-name-row">
                    {editingName ? (
                      <div className="prof-edit-form">
                        <input
                          value={nameDraft}
                          maxLength={20}
                          onChange={(e) => setNameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveName();
                            if (e.key === 'Escape') setEditingName(false);
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="prof-self-btn"
                          disabled={savingName}
                          onClick={() => void handleSaveName()}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="prof-back-btn"
                          onClick={() => setEditingName(false)}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <h2>{data.profile.displayName}</h2>
                        {data.isSelf && (
                          <span className="prof-you-tag">
                            {pick({ en: 'You', vi: 'Bạn', ko: '나', zh: '本人' })}
                          </span>
                        )}
                        {data.isSelf && (
                          <button
                            type="button"
                            className="prof-back-btn"
                            style={{ padding: '4px 8px' }}
                            onClick={() => {
                              setNameDraft(data.profile.displayName);
                              setEditingName(true);
                            }}
                            title={pick({ en: 'Edit display name', vi: 'Đổi tên hiển thị', ko: '닉네임 변경', zh: '修改昵称' })}
                          >
                            <Pencil size={12} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  <div className="prof-meta-line">
                    <span style={{ color: TIER_META[data.overall.tier].color, fontWeight: 800 }}>
                      {TIER_META[data.overall.tier].name[lang]}
                    </span>
                    <span>
                      {data.overall.rank ? `#${data.overall.rank} Overall` : pick({ en: 'Unranked Overall', vi: 'Chưa lên tổng bảng', ko: '종합 미등록', zh: '暂无总榜名次' })}
                    </span>
                    <span>
                      {data.overall.gamesActive}{' '}
                      {pick({ en: 'active games', vi: 'game đã chơi', ko: '플레이 게임', zh: '款活跃游戏' })}
                    </span>
                    <button type="button" className="prof-share-btn" onClick={() => void handleCopyProfileLink()}>
                      <Copy size={12} />
                      {copiedLink
                        ? pick({ en: 'Copied!', vi: 'Đã chép link!', ko: '복사됨!', zh: '已复制！' })
                        : pick({ en: 'Share Profile', vi: 'Chia sẻ hồ sơ', ko: '프로필 공유', zh: '分享档案' })}
                    </button>
                  </div>
                </div>
              </div>

              <div className="prof-hero-stats">
                <div className="prof-stat-pill">
                  <small>{pick({ en: 'Prestige', vi: 'Danh Vọng', ko: '명예', zh: '声望' })}</small>
                  <strong style={{ color: '#fde68a' }}>
                    {data.overall.prestige.toLocaleString()}
                  </strong>
                </div>
                <div className="prof-stat-pill">
                  <small>{pick({ en: 'Matches', vi: 'Tổng trận', ko: '총 경기', zh: '总场次' })}</small>
                  <strong>{data.overall.totalGames}</strong>
                </div>
                <div className="prof-stat-pill">
                  <small>{pick({ en: 'Win Rate', vi: 'Tỷ lệ thắng', ko: '승률', zh: '胜率' })}</small>
                  <strong style={{ color: '#6ee7b7' }}>{data.overall.winRate}%</strong>
                </div>
                <div className="prof-stat-pill">
                  <small>{pick({ en: 'Best Streak', vi: 'Chuỗi cao nhất', ko: '최고 연승', zh: '最高连胜' })}</small>
                  <strong>{data.overall.bestStreak}</strong>
                </div>
              </div>
            </section>

            {/* All Games ELO & High Scores Breakdown */}
            <section className="prof-section" data-testid="profile-games-grid">
              <div className="prof-section-head">
                <h3>
                  <Gamepad2 size={16} color="#e1007a" />
                  {pick({
                    en: 'Ratings & Records Across Games',
                    vi: 'Hạng ELO & Kỷ Lục Theo Từng Game',
                    ko: '게임별 ELO & 최고 기록',
                    zh: '各游戏 ELO 与最高纪录',
                  })}
                </h3>
              </div>
              <div className="prof-games-grid">
                {visibleGames.map((g) => {
                  const reg = gameMeta(g.gameId);
                  const Icon = reg ? getGameIcon(reg.icon) : Gamepad2;
                  const played = g.gamesPlayed > 0 || g.bestScore > 0;
                  return (
                    <article
                      key={g.gameId}
                      className={`prof-game-card ${played ? '' : 'is-unplayed'}`}
                    >
                      <div className="prof-game-top">
                        <span className="prof-game-name">
                          <Icon size={15} color={reg?.accentColor ?? '#2dd4bf'} />
                          {reg ? reg.title[lang] : g.gameId}
                        </span>
                        {g.rank && (
                          <span className="prof-month-tag">#{g.rank}</span>
                        )}
                      </div>
                      <div className="prof-game-main">
                        <div className="prof-game-score">
                          <strong>
                            {g.metricMode === 'score'
                              ? played
                                ? g.bestScore.toLocaleString()
                                : '—'
                              : `${g.elo} ELO`}
                          </strong>
                          <small>
                            {g.metricMode === 'score'
                              ? pick({ en: 'Best Score', vi: 'Kỷ lục điểm', ko: '최고 점수', zh: '最高分' })
                              : `${TIER_META[g.tier].name[lang]} · Peak ${g.peakElo}`}
                          </small>
                        </div>
                        <TierCrest tier={g.tier} size={30} />
                      </div>
                      <div className="prof-game-foot">
                        <span>
                          {g.wins}W / {g.gamesPlayed}G
                        </span>
                        {g.monthlyGames > 0 ? (
                          <span className="prof-month-tag">
                            {data.currentSeason}:{' '}
                            {g.metricMode === 'score'
                              ? (g.monthlyBestScore ?? 0).toLocaleString()
                              : `${g.monthlyElo ?? 1200} ELO`}
                          </span>
                        ) : reg && !reg.hidden ? (
                          <button
                            type="button"
                            className="prof-back-btn"
                            style={{ padding: '3px 8px', fontSize: 11 }}
                            onClick={() => onOpenGame(reg.path)}
                          >
                            {pick({ en: 'Play', vi: 'Chơi', ko: '플레이', zh: '开玩' })}
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Bottom 2-Column: 6 Badge Progress Bars + Recent 20 Matches */}
            <div className="prof-bottom-grid">
              <section className="prof-section" data-testid="profile-badge-progress">
                <div className="prof-section-head">
                  <h3>
                    <Award size={16} color="#f5c542" />
                    {pick({
                      en: 'Achievement Progress',
                      vi: 'Tiến Độ Mở Khóa Huy Hiệu',
                      ko: '업적 배지 진행도',
                      zh: '荣誉勋章进度',
                    })}
                  </h3>
                </div>
                <div className="prof-badge-list">
                  {data.badgeProgress.map((bp) => {
                    const meta = ACHIEVEMENT_META[bp.id];
                    const pct = bp.earned
                      ? 100
                      : Math.max(0, Math.min(100, Math.round((bp.current / Math.max(1, bp.target)) * 100)));
                    return (
                      <div
                        key={bp.id}
                        className={`prof-badge-row ${bp.earned ? 'is-earned' : ''}`}
                      >
                        <AchievementMedal badge={bp.id} lang={lang} size={30} locked={!bp.earned} />
                        <div className="prof-badge-body">
                          <div className="prof-badge-head">
                            <strong>{meta.title[lang]}</strong>
                            <span>
                              {bp.earned
                                ? pick({ en: 'Unlocked', vi: 'Đã mở khóa', ko: '획득 완료', zh: '已解锁' })
                                : `${bp.current} / ${bp.target}`}
                            </span>
                          </div>
                          <p className="prof-badge-desc">{meta.desc[lang]}</p>
                          <div className="prof-progress-track">
                            <div className="prof-progress-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="prof-section" data-testid="profile-recent-matches">
                <div className="prof-section-head">
                  <h3>
                    <Clock size={16} color="#2dd4bf" />
                    {pick({
                      en: 'Recent Matches (Last 20)',
                      vi: 'Lịch Sử Trận Đấu (20 trận gần nhất)',
                      ko: '최근 경기 기록 (20경기)',
                      zh: '近期对局记录（最近 20 场）',
                    })}
                  </h3>
                </div>
                {data.recentMatches.length === 0 ? (
                  <div className="prof-empty-box" style={{ padding: '24px 12px' }}>
                    {data.historyReady
                      ? pick({
                          en: 'No matches logged yet. Finish any ranked match or solo arcade run to see your timeline!',
                          vi: 'Chưa có lịch sử trận đấu nào. Hoàn thành 1 ván xếp hạng hoặc 1 lượt chơi Solo để bắt đầu ghi nhật ký!',
                          ko: '아직 기록된 경기가 없습니다.',
                          zh: '暂无对局记录，完成任意排位赛或单人模式即可生成战绩时间线！',
                        })
                      : pick({
                          en: 'Run migration 004_match_history.sql on Supabase SQL Editor to enable full match history.',
                          vi: 'Chạy file 004_match_history.sql trên Supabase SQL Editor để lưu lịch sử 20 trận gần nhất.',
                          ko: 'Supabase에서 004_match_history.sql을 실행하세요.',
                          zh: '请在 Supabase SQL Editor 执行 004_match_history.sql 启用历史记录。',
                        })}
                  </div>
                ) : (
                  <div className="prof-history-list">
                    {data.recentMatches.map((m) => {
                      const reg = gameMeta(m.gameId);
                      const Icon = reg ? getGameIcon(reg.icon) : Gamepad2;
                      return (
                        <div key={m.id} className="prof-hist-row">
                          <div className="prof-hist-left">
                            <Icon size={17} color={reg?.accentColor ?? '#2dd4bf'} />
                            <div>
                              <strong>{reg ? reg.title[lang] : m.gameId}</strong>
                              <small>
                                {m.metricMode === 'elo' && m.placement
                                  ? `#${m.placement}/${m.playersCount} · `
                                  : ''}
                                {new Date(m.createdAt).toLocaleString()}
                              </small>
                            </div>
                          </div>
                          <div className="prof-hist-right">
                            {m.metricMode === 'score' ? (
                              <span className="prof-delta solo">
                                {(m.score ?? 0).toLocaleString()} pts
                              </span>
                            ) : (
                              <>
                                {m.eloAfter !== null && (
                                  <span style={{ fontSize: 12.5, color: '#cbd5e1', fontWeight: 700 }}>
                                    {m.eloAfter} ELO
                                  </span>
                                )}
                                {m.delta !== null && (
                                  <span className={`prof-delta ${m.delta >= 0 ? 'up' : 'down'}`}>
                                    {m.delta >= 0 ? `+${m.delta}` : m.delta}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
