import React, { lazy } from 'react';
import { Route, Tickets, Spade, Anchor, Container, Flag, Layers3, Scale, Ship } from 'lucide-react';
import { GAME_ROUTE_PATHS } from './routes.js';
import type { Language } from './i18n/locales/index.js';

export interface GameComponentProps {
  onBackToHub?: () => void;
}

export interface GameRegistryEntry {
  id: string;
  path: string;
  icon: 'monopoly' | 'battleship' | 'harbor-stack' | 'harbor-race' | 'fleet-merge' | 'cargo-balance' | 'poker' | 'manifest' | 'intermodal-dispatch';
  hidden?: boolean;
  backgroundImage: string;
  accentColor: string;
  accentGlow: string;
  badge: string | Record<Language, string>;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
  meta: Record<Language, string>;
  highlights: Record<Language, readonly string[]>;
  Component: React.LazyExoticComponent<React.ComponentType<GameComponentProps>>;
}

export const GAME_REGISTRY: readonly GameRegistryEntry[] = [
  {
    id: 'intermodal-dispatch', path: GAME_ROUTE_PATHS['intermodal-dispatch'], icon: 'intermodal-dispatch',
    backgroundImage: '/images/intermodal-dispatch-cover.svg', accentColor: '#438374', accentGlow: 'rgba(67,131,116,0.32)',
    title: { en: 'Intermodal Dispatch', vi: 'Intermodal Dispatch', ko: '인터모달 디스패치', zh: '多式联运调度台' },
    badge: { en:'Solo • Strategy', vi:'Chơi đơn • Chiến thuật', ko:'싱글 • 전략', zh:'单人 • 策略' },
    subtitle: { en:'Dispatch a container from its empty depot to its next export across four regions.', vi:'Điều độ container từ bãi vỏ đến chuyến xuất tiếp theo trên bốn khu vực.', ko:'네 개 지역에서 공컨테이너 픽업부터 다음 수출까지 운송을 지휘하세요.', zh:'在四大区域安排集装箱从提空箱到下一次出口的全程运输。' },
    meta: { en:'Real-time operations • Local save', vi:'Điều độ thời gian thực • Lưu trên máy', ko:'실시간 운영 • 로컬 저장', zh:'实时调度 • 本机存档' },
    highlights: { en:['Rail & sea','Container yards','Live cut-offs'], vi:['Đường sắt & biển','Bãi container','Giờ cut-off'], ko:['철도 및 해운','컨테이너 야드','선적 마감'], zh:['海铁联运','集装箱堆场','截载时限'] },
    Component: lazy(() => import('./games/intermodal-dispatch/DispatchApp.js')),
  },
  {
    id: 'manifest',
    path: GAME_ROUTE_PATHS.manifest,
    icon: 'manifest',
    accentColor: '#f34d9c',
    accentGlow: 'rgba(225, 0, 122, 0.34)',
    backgroundImage: '/images/manifest-cover.webp',
    badge: {
      en: '2–6 Players • UNO',
      vi: '2–6 người chơi • UNO',
      ko: '2–6인 • UNO',
      zh: '2–6 人 • UNO',
    },
    title: {
      en: 'ONE Manifest',
      vi: 'ONE Manifest',
      ko: 'ONE 매니페스트',
      zh: 'ONE 海运舱单',
    },
    subtitle: {
      en: 'Maritime UNO Card Duel — Match shipping lanes, stack +2/+4 penalties, reverse tides & call ONE!',
      vi: 'Bài UNO Hàng Hải — Đánh lá cùng hải tuyến, cộng dồn phạt +2/+4, đảo chiều hải lưu & hô ONE!',
      ko: '해양 UNO 카드 대전 — 항로를 맞추고 +2/+4 벌칙 누적, 조류 역전과 ONE 외치기!',
      zh: '海运 UNO 卡牌对决 — 匹配航线、叠加 +2/+4 罚牌、逆转洋流并喊出 ONE！',
    },
    meta: {
      en: 'Quick Round & Race to 200 • Ranked ELO & AI Crew',
      vi: 'Một ván & Đua 200 điểm • PvP Xếp hạng ELO & Đấu Bot',
      ko: '단판 & 200점 레이스 • 랭크 ELO & AI 대전',
      zh: '单局与 200 分竞赛 • 排位 ELO 与 AI 对战',
    },
    highlights: {
      en: ['108-Card Deck', 'Stack +2/+4', 'Ranked ELO'],
      vi: ['Bộ bài 108 lá', 'Cộng dồn +2/+4', 'Xếp hạng ELO'],
      ko: ['108장 커스텀 덱', '+2/+4 누적', 'ELO 랭크전'],
      zh: ['108张定制牌', '+2/+4 叠加', '排位 ELO'],
    },
    Component: lazy(() => import('./games/manifest/ManifestApp.js')),
  },
  {
    id: 'poker', path: GAME_ROUTE_PATHS.poker, hidden: true, icon: 'poker', backgroundImage: '', accentColor: '#d4af37', accentGlow: '#715e28', badge: '2–6',
    title: { en:'Grand Royale Poker', vi:'Grand Royale Poker', ko:'그랜드 로열 포커', zh:'皇家贵宾扑克' },
    subtitle:{en:'Private poker salon',vi:'Phòng poker riêng',ko:'프라이빗 포커 살롱',zh:'私人扑克厅'},
    meta:{en:'Play money',vi:'Chip ảo',ko:'가상 칩',zh:'虚拟筹码'},
    highlights:{en:["Texas Hold’em"],vi:["Texas Hold’em"],ko:['텍사스 홀덤'],zh:['德州扑克']},
    Component: lazy(() => import('./games/poker/PokerApp.js')),
  },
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
  {
    id: 'harbor-race',
    path: GAME_ROUTE_PATHS['harbor-race'],
    icon: 'harbor-race',
    backgroundImage: '/images/harbor-race-cover.webp',
    accentColor: '#90e1d0',
    accentGlow: 'rgba(79, 185, 165, 0.32)',
    badge: { en: '2–4 players', vi: '2–4 người chơi', ko: '2–4인', zh: '2–4 人' },
    title: { en: 'ONE Harbor Race', vi: 'Cờ Cá Ngựa Hải Trình', ko: 'ONE 항구 레이스', zh: 'ONE 港湾飞行棋' },
    subtitle: {
      en: 'Race your fleet to the lighthouse. Catch a current or send a rival back to port.',
      vi: 'Đưa đội tàu về hải đăng. Lướt theo dòng hải lưu hoặc đá tàu đối thủ về cảng.',
      ko: '함대를 이끌고 등대까지 경주하세요. 해류를 타거나 상대 배를 항구로 돌려보내세요.',
      zh: '带领船队驶向灯塔。借洋流加速，也能将对手的船送回港口。',
    },
    meta: { en: 'Classic & Quick Match', vi: 'Cổ điển & Đấu nhanh', ko: '클래식 · 빠른 경기', zh: '经典与快速赛' },
    highlights: {
      en: ['Maritime Ludo', 'Solo or online'],
      vi: ['Cờ cá ngựa trên biển', 'Đấu máy hoặc trực tuyến'],
      ko: ['해양 루도', '혼자 또는 온라인'], zh: ['海上飞行棋', '单人或联机'],
    },
    Component: lazy(() => import('./games/harbor-race/HarborRaceApp.js')),
  },
  {
    id: 'fleet-merge',
    path: GAME_ROUTE_PATHS['fleet-merge'],
    icon: 'fleet-merge',
    backgroundImage: '/images/fleet-merge-cover.webp',
    accentColor: '#e8be78',
    accentGlow: 'rgba(232, 190, 120, 0.32)',
    title: { en: 'ONE Fleet Merge', vi: 'ONE Fleet Merge', ko: 'ONE 함대 합치기', zh: 'ONE 舰队合成' },
    badge: { en: 'Solo • 2048', vi: '1 người • 2048', ko: '솔로 • 2048', zh: '单人 • 2048' },
    subtitle: {
      en: 'Slide matching cargo together and launch the ONE Apus flagship.',
      vi: 'Ghép hàng và tàu cùng hạng để đưa kỳ hạm ONE Apus vào cảng.',
      ko: '같은 화물을 합쳐 ONE 아푸스 기함을 진수하세요.',
      zh: '滑动合并同级船只，打造 ONE Apus 旗舰。',
    },
    meta: { en: 'Classic & Harbor Surge', vi: 'Cổ điển & Biến động cảng', ko: '클래식 · 항만 조류', zh: '经典与港湾潮汐' },
    highlights: {
      en: ['4×4 harbor', '12 fleet classes'], vi: ['Cảng 4×4', '12 hạng đội tàu'],
      ko: ['4×4 항구', '함종 12개'], zh: ['4×4 港池', '12 种船型'],
    },
    Component: lazy(() => import('./games/fleet-merge/FleetMergeApp.js')),
  },
  {
    id: 'cargo-balance',
    path: GAME_ROUTE_PATHS['cargo-balance'],
    icon: 'cargo-balance',
    backgroundImage: '/images/cargo-balance-cover.webp',
    accentColor: '#ffc45c',
    accentGlow: 'rgba(245, 174, 62, 0.32)',
    badge: { en: '1–2 players', vi: '1–2 người chơi', ko: '1–2인', zh: '1–2 人' },
    title: { en: 'ONE Cargo Balance', vi: 'ONE Cân Bằng Hàng Hóa', ko: 'ONE 화물 균형', zh: 'ONE 货载平衡' },
    subtitle: {
      en: 'Take the crane controls. Load a rolling ship and keep her cargo above the waves.',
      vi: 'Điều khiển cẩu bờ, xếp container lên tàu và giữ hàng vững trên boong giữa những con sóng.',
      ko: '크레인을 조종해 흔들리는 배에 화물을 싣고 파도 속에서 균형을 지키세요.',
      zh: '操控岸桥，将集装箱吊上摇晃的甲板，让货物稳稳留在船上。',
    },
    meta: { en: 'Solo voyage & local duels', vi: 'Hải trình đơn & đối đầu tại chỗ', ko: '솔로 항해 · 로컬 대결', zh: '单人航程与本地对决' },
    highlights: {
      en: ['3 vessel classes', 'Live cargo physics'], vi: ['3 hạng tàu', 'Vật lý xếp hàng'],
      ko: ['세 가지 선형', '실시간 화물 물리'], zh: ['三种船型', '实时货物物理'],
    },
    Component: lazy(() => import('./games/cargo-balance/CargoBalance.js')),
  },
];

export function getGameIcon(icon: GameRegistryEntry['icon']) {
  if (icon === 'intermodal-dispatch') return Route;
  if (icon === 'manifest') return Tickets;
  if (icon === 'poker') return Spade;
  if (icon === 'cargo-balance') return Scale;
  if (icon === 'fleet-merge') return Layers3;
  if (icon === 'harbor-race') return Flag;
  if (icon === 'harbor-stack') return Container;
  return icon === 'monopoly' ? Ship : Anchor;
}
