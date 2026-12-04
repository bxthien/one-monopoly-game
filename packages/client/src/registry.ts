import React, { lazy } from 'react';
import { Anchor, Ship } from 'lucide-react';
import { GAME_ROUTE_PATHS } from './routes.js';
import type { Language } from './i18n/locales/index.js';

export interface GameComponentProps {
  onBackToHub?: () => void;
}

export interface GameRegistryEntry {
  id: string;
  path: string;
  icon: 'monopoly' | 'battleship';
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
    badge: '1v1 • 10×10 • 3D/2D',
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
];

export function getGameIcon(icon: GameRegistryEntry['icon']) {
  return icon === 'monopoly' ? Ship : Anchor;
}
