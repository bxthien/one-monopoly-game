import React, { lazy } from 'react';
import { Anchor, Container, Ship } from 'lucide-react';
import { GAME_ROUTE_PATHS } from './routes.js';
import type { Language } from './i18n/locales/index.js';

export interface GameComponentProps {
  onBackToHub?: () => void;
}

export interface GameRegistryEntry {
  id: string;
  path: string;
  icon: 'monopoly' | 'battleship' | 'harbor-stack';
  backgroundImage: string;
  accentColor: string;
  accentGlow: string;
  badge: string;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
  meta: Record<Language, string>;
  highlights: Record<Language, readonly string[]>;
  Component: React.LazyExoticComponent<React.ComponentType<GameComponentProps>>;
}

export const GAME_REGISTRY: readonly GameRegistryEntry[] = [
  {
    id: 'monopoly',
    path: GAME_ROUTE_PATHS.monopoly,
    icon: 'monopoly',
    backgroundImage: '/images/harbor-approach.webp',
    accentColor: '#E1007A',
    accentGlow: 'rgba(225, 0, 122, 0.32)',
    badge: '2–4 Players • 3D/2D',
    title: {
      en: 'ONE Monopoly',
      vi: 'ONE Monopoly',
      ko: 'ONE 모노폴리',
      zh: 'ONE 大富翁',
    },
    subtitle: {
      en: 'Maritime Logistics Tycoon — Trade ports, charters & global freight routes.',
      vi: 'Cờ Tỷ Phú Hàng Hải — Đầu tư cảng biển, tuyến tàu & vận tải container toàn cầu.',
      ko: '해운 물류 보드게임 — 항구 투자 및 글로벌 해상 운송 전략.',
      zh: '海运物流大亨 — 港口投资、租船与全球集装箱货运策略。',
    },
    meta: {
      en: 'Classic & Logistics Modes • PvP & AI Rivals',
      vi: 'Chế độ Cổ điển & Logistics • PvP & Đấu Bot',
      ko: '클래식 & 물류 모드 • PvP & AI 대전',
      zh: '经典与物流模式 • 在线对战与 AI',
    },
    highlights: {
      en: ['Pacific 3D Board', 'Classic & Freight', 'Live Spectator'],
      vi: ['Bàn cờ 3D Thái Bình Dương', 'Cổ điển & Vận tải', 'Xem trực tiếp'],
      ko: ['태평양 3D 보드', '클래식 & 물류', '실시간 관전'],
      zh: ['太平洋 3D 棋盘', '经典与货运', '实时观战'],
    },
    Component: lazy(() =>
      import('./games/monopoly/MonopolyApp.js').then((m) => ({ default: m.MonopolyApp }))
    ),
  },
  {
    id: 'battleship',
    path: GAME_ROUTE_PATHS.battleship,
    icon: 'battleship',
    backgroundImage: '/battleship/arrivals.webp',
    accentColor: '#2dd4bf',
    accentGlow: 'rgba(45, 212, 191, 0.28)',
    badge: '1v1 • 3D Harbor',
    title: {
      en: 'ONE Battleship',
      vi: 'ONE Battleship',
      ko: 'ONE 배틀쉽',
      zh: 'ONE 战舰',
    },
    subtitle: {
      en: 'Tactical Fleet Duel — Deploy your 3D ONE vessels & sink the rival armada.',
      vi: 'Hải Chiến Đội Tàu ONE — Bố trí hạm đội 3D & truy tìm đánh chìm tàu địch.',
      ko: '전략 함대 대전 — 3D ONE 선단을 배치하고 상대 함대를 격침하세요.',
      zh: '战术舰队对决 — 部署 3D ONE 船队并击沉对手舰队。',
    },
    meta: {
      en: '10×10 Ocean Table • PvP & Cadet/Captain Bot',
      vi: 'Hải đồ 3D 10×10 • PvP 2 người & Đấu Bot',
      ko: '10×10 3D 해역 • 1v1 PvP & 봇 대전',
      zh: '10×10 3D 海域 • 双人对战与 AI',
    },
    highlights: {
      en: ['3D Swell & Foam', 'Kitt & Brine Crew', 'Captain AI'],
      vi: ['Sóng biển 3D & Bọt sóng', 'Thuyền trưởng Kitt & Brine', 'Bot thông minh'],
      ko: ['3D 파도 & 포말', '키트 & 브라인 선장', '캡틴 AI'],
      zh: ['3D 海浪与浪花', 'Kitt 与 Brine 船长', '船长级 AI'],
    },
    Component: lazy(() =>
      import('./games/battleship/BattleshipApp.js').then((m) => ({ default: m.BattleshipApp }))
    ),
  },
  {
    id: 'harbor-stack',
    path: GAME_ROUTE_PATHS['harbor-stack'],
    icon: 'harbor-stack',
    backgroundImage: '/images/harbor-stack-bg.webp',
    accentColor: '#f59e0b',
    accentGlow: 'rgba(245, 158, 11, 0.30)',
    badge: '1P • Offline 3D',
    title: {
      en: 'Harbor Stack',
      vi: 'Tháp Container',
      ko: '항구 쌓기',
      zh: '集装箱码头',
    },
    subtitle: {
      en: 'Land your cargo with precision and grow a thriving coastal port city.',
      vi: 'Xếp container chuẩn xác và phát triển thành phố cảng biển của riêng bạn.',
      ko: '화물을 쌓고 번창하는 항구 도시를 건설하세요.',
      zh: '精准堆放集装箱，建设繁荣的海港城市。',
    },
    meta: {
      en: '4 Berths • Port City Campaign',
      vi: '4 bến tàu • Chiến dịch thành phố cảng',
      ko: '부두 4개 • 항구 도시 캠페인',
      zh: '四座码头 • 港口城市战役',
    },
    highlights: {
      en: ['3D Container Crane', '4 Port Berths', 'Offline Campaign'],
      vi: ['Cần trục 3D', '4 bến cảng', 'Chơi ngoại tuyến'],
      ko: ['3D 크레인', '4개 부두', '오프라인 캠페인'],
      zh: ['3D 龙门吊', '4 座泊位', '离线战役'],
    },
    Component: lazy(() => import('./games/harbor-stack/HarborStack.js')),
  },
];

export function getGameIcon(icon: GameRegistryEntry['icon']) {
  if (icon === 'harbor-stack') return Container;
  return icon === 'monopoly' ? Ship : Anchor;
}
