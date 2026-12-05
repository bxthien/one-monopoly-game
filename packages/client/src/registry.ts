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
  badge: string;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
  meta: Record<Language, string>;
  Component: React.LazyExoticComponent<React.ComponentType<GameComponentProps>>;
}

export const GAME_REGISTRY: readonly GameRegistryEntry[] = [
  {
    id: 'monopoly',
    path: GAME_ROUTE_PATHS.monopoly,
    icon: 'monopoly',
    badge: '2–4 Players • 3D/2D',
    title: {
      en: 'ONE Monopoly',
      vi: 'ONE Monopoly',
      ko: 'ONE 모노폴리',
      zh: 'ONE 大富翁',
    },
    subtitle: {
      en: 'Maritime Logistics Tycoon — Trade ports, charters & freight.',
      vi: 'Cờ Tỷ Phú Hàng Hải — Đầu tư cảng biển, tuyến tàu & vận tải.',
      ko: '해운 물류 보드게임 — 항구 투자 및 해상 운송 전략.',
      zh: '海运物流大亨 — 港口投资、租船与货运策略。',
    },
    meta: {
      en: 'Classic & Logistics Modes • PvP & AI Rivals',
      vi: 'Chế độ Cổ điển & Logistics • PvP & Đấu Bot',
      ko: '클래식 & 물류 모드 • PvP & AI 대전',
      zh: '经典与物流模式 • 在线对战与 AI',
    },
    Component: lazy(() =>
      import('./games/monopoly/MonopolyApp.js').then((m) => ({ default: m.MonopolyApp }))
    ),
  },
  {
    id: 'battleship',
    path: GAME_ROUTE_PATHS.battleship,
    icon: 'battleship',
    badge: '1v1 • 3D/2D',
    title: {
      en: 'ONE Battleship',
      vi: 'ONE Battleship',
      ko: 'ONE 배틀쉽',
      zh: 'ONE 战舰',
    },
    subtitle: {
      en: 'Tactical Fleet Duel — Deploy your ONE vessels & sink the rival fleet.',
      vi: 'Hải Chiến Đội Tàu ONE — Bố trí hạm đội & truy tìm tàu địch trên hải đồ 10×10.',
      ko: '전략 함대 대전 — ONE 선단을 배치하고 상대 함대를 격침하세요.',
      zh: '战术舰队对决 — 部署 ONE 船队并击沉对手舰队。',
    },
    meta: {
      en: '10×10 Grid • PvP & Cadet/Captain Bot',
      vi: 'Lưới 10×10 • PvP 2 người & Đấu Bot',
      ko: '10×10 격자 • 1v1 PvP & 봇 대전',
      zh: '10×10 棋盘 • 双人对战与 AI',
    },
    Component: lazy(() =>
      import('./games/battleship/BattleshipApp.js').then((m) => ({ default: m.BattleshipApp }))
    ),
  },
  {
    id: 'harbor-stack',
    path: GAME_ROUTE_PATHS['harbor-stack'],
    icon: 'harbor-stack',
    badge: '1P • Offline',
    title: { en: 'Harbor Stack', vi: 'Tháp Container', ko: '항구 쌓기', zh: '集装箱码头' },
    subtitle: { en: 'Land your cargo and build a coastal town.', vi: 'Xếp container và xây thành phố cảng của bạn.', ko: '화물을 쌓고 항구 도시를 건설하세요.', zh: '堆放货柜，建设海港城市。' },
    meta: { en: '4 berths • Port city', vi: '4 bến • Thành phố cảng', ko: '부두 4개 • 항구 도시', zh: '四座码头 • 港口城市' },
    Component: lazy(() => import('./games/harbor-stack/HarborStack.js')),
  },
];

export function getGameIcon(icon: GameRegistryEntry['icon']) {
  if (icon === 'harbor-stack') return Container;
  return icon === 'monopoly' ? Ship : Anchor;
}
