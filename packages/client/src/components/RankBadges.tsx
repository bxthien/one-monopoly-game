import React, { useId } from 'react';
import type { RankTierId } from '@one-games/poker-shared';
import type { Language } from '../i18n/locales/index.js';

export type AchievementBadgeId =
  | 'champion'
  | 'hot_streak'
  | 'veteran'
  | 'sharpshooter'
  | 'high_roller'
  | 'grand_admiral';

type LText = Record<Language, string>;

export const TIER_META: Record<
  RankTierId,
  { name: LText; color: string; glow: string; nextMin?: number }
> = {
  bronze: {
    name: { en: 'Bronze', vi: 'Đồng', ko: '브론즈', zh: '青铜' },
    color: '#d98a4a',
    glow: 'rgba(217, 138, 74, 0.35)',
    nextMin: 1150,
  },
  silver: {
    name: { en: 'Silver', vi: 'Bạc', ko: '실버', zh: '白银' },
    color: '#cbd5e1',
    glow: 'rgba(203, 213, 225, 0.35)',
    nextMin: 1300,
  },
  gold: {
    name: { en: 'Gold', vi: 'Vàng', ko: '골드', zh: '黄金' },
    color: '#f5c542',
    glow: 'rgba(245, 197, 66, 0.4)',
    nextMin: 1500,
  },
  platinum: {
    name: { en: 'Platinum', vi: 'Bạch Kim', ko: '플래티넘', zh: '铂金' },
    color: '#5eead4',
    glow: 'rgba(94, 234, 212, 0.4)',
    nextMin: 1700,
  },
  diamond: {
    name: { en: 'Diamond', vi: 'Kim Cương', ko: '다이아몬드', zh: '钻石' },
    color: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.45)',
    nextMin: 1900,
  },
  grand_royale: {
    name: { en: 'Grand Royale', vi: 'Grand Royale', ko: '그랜드 로열', zh: '皇家大师' },
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.5)',
  },
};

export const ACHIEVEMENT_META: Record<
  AchievementBadgeId,
  { title: LText; desc: LText; accent: string; bg: string }
> = {
  champion: {
    title: { en: 'Champion #1', vi: 'Đương Kim Vô Địch', ko: '챔피언 #1', zh: '榜首冠军' },
    desc: {
      en: 'Hold the #1 spot on a game leaderboard',
      vi: 'Giữ vị trí #1 trên bảng danh vọng của một game',
      ko: '게임 리더보드 1위 달성',
      zh: '登顶任意游戏荣誉榜第 1 名',
    },
    accent: '#fbbf24',
    bg: 'rgba(251, 191, 36, 0.16)',
  },
  hot_streak: {
    title: { en: 'Hot Streak', vi: 'Chuỗi Bất Bại', ko: '연승 행진', zh: '连胜之火' },
    desc: {
      en: 'Win 3 or more ranked matches in a row',
      vi: 'Thắng liên tiếp từ 3 trận hoặc lập kỷ lục liên tiếp',
      ko: '3연승 이상 달성',
      zh: '连续赢得 3 场及以上对局',
    },
    accent: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.16)',
  },
  veteran: {
    title: { en: 'Fleet Veteran', vi: 'Kỳ Cựu Đại Dương', ko: '베테랑', zh: '资深船长' },
    desc: {
      en: 'Complete 10+ ranked matches or voyages',
      vi: 'Hoàn thành từ 10 trận đấu hạng / chuyến hàng trở lên',
      ko: '10경기 이상 완료',
      zh: '完成 10 场及以上排位对局',
    },
    accent: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
  },
  sharpshooter: {
    title: { en: 'Master Tactician', vi: 'Bách Chiến Bách Thắng', ko: '명사수', zh: '常胜将军' },
    desc: {
      en: 'Maintain ≥ 60% win rate over 5+ games',
      vi: 'Giữ tỷ lệ thắng ≥ 60% qua ít nhất 5 trận',
      ko: '5경기 이상 승률 60% 이상',
      zh: '至少 5 场且胜率 ≥ 60%',
    },
    accent: '#34d399',
    bg: 'rgba(52, 211, 153, 0.16)',
  },
  high_roller: {
    title: { en: 'High Roller', vi: 'Đỉnh Cao Vinh Quang', ko: '하이 롤러', zh: '巅峰王者' },
    desc: {
      en: 'Reach Platinum+ (1500+ ELO or top score tier)',
      vi: 'Chạm mốc Bạch Kim trở lên (≥ 1500 ELO hoặc điểm đỉnh)',
      ko: '플래티넘(1500+ ELO) 달성',
      zh: '达到铂金及以上（1500+ ELO 或顶级高分）',
    },
    accent: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.16)',
  },
  grand_admiral: {
    title: { en: 'Grand Admiral', vi: 'Đô Đốc Đa Tài', ko: '그랜드 제독', zh: '全能舰队总督' },
    desc: {
      en: 'Earn rankings across 2 or more different games',
      vi: 'Ghi danh bảng thành tích ở từ 2 trò chơi trở lên',
      ko: '2개 이상 게임에서 랭킹 기록',
      zh: '在 2 款及以上游戏中登上荣誉榜',
    },
    accent: '#f472b6',
    bg: 'rgba(244, 114, 182, 0.18)',
  },
};

export const ALL_ACHIEVEMENTS: readonly AchievementBadgeId[] = [
  'champion',
  'hot_streak',
  'veteran',
  'sharpshooter',
  'high_roller',
  'grand_admiral',
];

/** Bespoke metallic SVG Rank Tier Crest (Bronze -> Grand Royale). */
export const TierCrest: React.FC<{
  tier: RankTierId;
  size?: number;
  className?: string;
}> = ({ tier, size = 34, className }) => {
  const uid = useId().replace(/:/g, '');

  const palettes: Record<
    RankTierId,
    { c1: string; c2: string; c3: string; rim: string; gem: string }
  > = {
    bronze: { c1: '#e6a56c', c2: '#9a5624', c3: '#5a2d10', rim: '#f5c79a', gem: '#fde68a' },
    silver: { c1: '#f1f5f9', c2: '#94a3b8', c3: '#475569', rim: '#ffffff', gem: '#bae6fd' },
    gold: { c1: '#fef08a', c2: '#eab308', c3: '#854d0e', rim: '#fef9c3', gem: '#ffffff' },
    platinum: { c1: '#ccfbf1', c2: '#14b8a6', c3: '#0f4c5c', rim: '#99f6e4', gem: '#f0fdfa' },
    diamond: { c1: '#bfdbfe', c2: '#2563eb', c3: '#1e1b4b', rim: '#93c5fd', gem: '#e0f2fe' },
    grand_royale: { c1: '#fbcfe8', c2: '#e1007a', c3: '#4a044e', rim: '#fde047', gem: '#fef08a' },
  };
  const p = palettes[tier];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={p.c1} />
          <stop offset="52%" stopColor={p.c2} />
          <stop offset="100%" stopColor={p.c3} />
        </linearGradient>
        <linearGradient id={`r-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.rim} />
          <stop offset="100%" stopColor={p.c2} />
        </linearGradient>
      </defs>

      {/* Ornate wings for Platinum / Diamond / Grand Royale */}
      {(tier === 'platinum' || tier === 'diamond' || tier === 'grand_royale') && (
        <g opacity="0.92">
          <path
            d="M12 22 L3 17 L7 28 L3 34 L13 36 Z"
            fill={`url(#r-${uid})`}
          />
          <path
            d="M52 22 L61 17 L57 28 L61 34 L51 36 Z"
            fill={`url(#r-${uid})`}
          />
        </g>
      )}

      {/* Gold / Grand Royale laurel accents */}
      {(tier === 'gold' || tier === 'grand_royale') && (
        <path
          d="M14 45 C10 38 10 26 15 19 M50 45 C54 38 54 26 49 19"
          fill="none"
          stroke={p.rim}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}

      {/* Main Shield Medallion */}
      <path
        d="M32 6 L52 14 L50 35 C49 46 41 54 32 58 C23 54 15 46 14 35 L12 14 Z"
        fill={`url(#g-${uid})`}
        stroke={`url(#r-${uid})`}
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Inner beveled facet */}
      <path
        d="M32 12 L46 18 L44.5 34 C43.8 42.5 38 48.5 32 51.8 C26 48.5 20.2 42.5 19.5 34 L18 18 Z"
        fill="rgba(0,0,0,0.22)"
        stroke={p.rim}
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Tier-specific center emblem */}
      {tier === 'bronze' && (
        <polygon
          points="32,21 35,28 42,29 37,34 38,41 32,37 26,41 27,34 22,29 29,28"
          fill={p.gem}
        />
      )}
      {tier === 'silver' && (
        <g fill="none" stroke={p.gem} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23,29 32,21 41,29" />
          <polyline points="23,38 32,30 41,38" />
        </g>
      )}
      {tier === 'gold' && (
        <g>
          <path d="M22 36 L24 24 L32 29 L40 24 L42 36 Z" fill={p.gem} />
          <rect x="22" y="38" width="20" height="3.2" rx="1.5" fill={p.rim} />
        </g>
      )}
      {tier === 'platinum' && (
        <polygon
          points="32,18 37,27 46,32 37,37 32,46 27,37 18,32 27,27"
          fill={p.gem}
        />
      )}
      {tier === 'diamond' && (
        <g>
          <polygon points="32,18 44,30 32,46 20,30" fill={p.gem} />
          <polygon points="32,22 39,30 32,41 25,30" fill={p.c2} opacity="0.55" />
        </g>
      )}
      {tier === 'grand_royale' && (
        <g>
          <path
            d="M19 37 L21 22 L28 28 L32 18 L36 28 L43 22 L45 37 Z"
            fill={p.rim}
          />
          <circle cx="32" cy="31" r="3.4" fill="#e1007a" stroke="#fff" strokeWidth="1.2" />
          <rect x="20" y="39" width="24" height="3.5" rx="1.5" fill={p.gem} />
        </g>
      )}
    </svg>
  );
};

/** Collectible SVG Achievement Medal for Hall of Fame badges. */
export const AchievementMedal: React.FC<{
  badge: AchievementBadgeId;
  lang: Language;
  size?: number;
  locked?: boolean;
}> = ({ badge, lang, size = 26, locked = false }) => {
  const meta = ACHIEVEMENT_META[badge];
  const color = locked ? '#64748b' : meta.accent;

  return (
    <span
      className={`hof-medal ${locked ? 'is-locked' : ''}`}
      title={`${meta.title[lang]} — ${meta.desc[lang]}`}
      style={{
        width: size,
        height: size,
        background: locked ? 'rgba(148,163,184,0.1)' : meta.bg,
        borderColor: locked ? 'rgba(148,163,184,0.2)' : `${meta.accent}66`,
      }}
    >
      <svg width={Math.round(size * 0.64)} height={Math.round(size * 0.64)} viewBox="0 0 24 24" aria-hidden="true">
        {badge === 'champion' && (
          <path d="M3 18h18v2H3v-2zm0-2L5 7l5 4 2-6 2 6 5-4 2 9H3z" fill={color} />
        )}
        {badge === 'hot_streak' && (
          <path
            d="M12 2c2.5 3 5 5.2 5 9.2 0 3.3-2.2 6.3-5 7.8-2.8-1.5-5-4.5-5-7.8 0-1.9.7-3.6 1.8-5.1.1 1.6.9 2.6 1.8 2.9-.5-2.5.1-4.8 1.4-7z"
            fill={color}
          />
        )}
        {badge === 'veteran' && (
          <path
            d="M12 2l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 14.4 7 17.2l1.2-5.6L4 7.8l5.6-.6L12 2z"
            fill={color}
          />
        )}
        {badge === 'sharpshooter' && (
          <g fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round">
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3" fill={color} />
            <line x1="12" y1="2" x2="12" y2="6" />
            <line x1="12" y1="18" x2="12" y2="22" />
            <line x1="2" y1="12" x2="6" y2="12" />
            <line x1="18" y1="12" x2="22" y2="12" />
          </g>
        )}
        {badge === 'high_roller' && (
          <polygon points="12,2 21,9 12,22 3,9" fill={color} />
        )}
        {badge === 'grand_admiral' && (
          <g fill={color}>
            <circle cx="12" cy="9" r="5" />
            <path d="M7 14l-2 8 7-3 7 3-2-8H7z" opacity="0.88" />
          </g>
        )}
      </svg>
    </span>
  );
};
