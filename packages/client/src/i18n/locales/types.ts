import type { FreightRivalStyle, LoopGroup, VesselToken } from '@one-monopoly/shared';

export type Language = 'en' | 'vi' | 'ko' | 'zh';

export const SUPPORTED_LANGUAGES: readonly {
  code: Language;
  short: string;
  nativeName: string;
  flag: string;
}[] = [
  { code: 'en', short: 'EN', nativeName: 'English', flag: '🇬🇧' },
  { code: 'vi', short: 'VI', nativeName: 'Tiếng Việt', flag: '🇻🇳' },
  { code: 'ko', short: 'KO', nativeName: '한국어', flag: '🇰🇷' },
  { code: 'zh', short: 'ZH', nativeName: '中文', flag: '🇨🇳' },
];

export function isSupportedLanguage(value: string | null | undefined): value is Language {
  return value === 'en' || value === 'vi' || value === 'ko' || value === 'zh';
}

export function pickText<T>(lang: Language, map: Record<Language, T>): T {
  return map[lang] ?? map.en;
}

export type CardId =
  | 'MKT-01' | 'MKT-02' | 'MKT-03' | 'MKT-04' | 'MKT-05'
  | 'MKT-06' | 'MKT-07' | 'MKT-08' | 'MKT-09' | 'MKT-10'
  | 'OPS-01' | 'OPS-02' | 'OPS-03' | 'OPS-04' | 'OPS-05'
  | 'OPS-06' | 'OPS-07' | 'OPS-08' | 'OPS-09' | 'OPS-10';

export type MissionId = 'MISSION-1' | 'MISSION-2' | 'MISSION-3' | 'MISSION-4' | 'MISSION-5';

export type PortCode =
  | 'SGSIN' | 'VNSGN' | 'VNCMP' | 'THLCH' | 'AEJEA' | 'KRPUS'
  | 'GRPIR' | 'ITGOA' | 'ESVLC' | 'DEHAM' | 'NLRTM' | 'CNYTN'
  | 'USOAK' | 'USLAX' | 'USSAV' | 'BRSSZ' | 'HKHKG' | 'JPTYO';

export type QuickChatId = 'charter' | 'trade' | 'storm' | 'hurry' | 'nice' | 'gg';

export type MapLabel = readonly [string, number, number];

export interface LocaleData {
  meta: {
    pageTitle: string;
    numberLocale: string;
  };
  common: Record<string, string>;
  lobby: Record<string, string>;
  actions: Record<string, string>;
  canal: Record<string, string>;
  storm: Record<string, string>;
  property: Record<string, string>;
  card: Record<string, string>;
  mission: Record<string, string>;
  gameOver: Record<string, string>;
  logs: Record<string, string>;
  tile: Record<string, string>;
  errors: {
    cannotCreateRoom: string;
    cannotJoinRoom: string;
    notConnected: string;
    startTimeout: string;
    actionTimeout: string;
    actionFailed: string;
  };
  reactions: Record<'🚢' | '📦' | '💸' | '👏' | '🔥' | '🛟', string>;
  compass: Record<'0' | '90' | '180' | '270', string>;
  quickChats: Record<QuickChatId, string>;
  tokens: Record<VesselToken, { label: string; shortName: string; desc: string }>;
  groups: Record<LoopGroup, string>;
  sides: Record<'1' | '2' | '3' | '4', string>;
  rivals: Record<FreightRivalStyle, { name: string; shortName: string; description: string }>;
  bots: {
    firstMate: string;
    navigator: string;
    commodore: string;
    emptyFleet: string;
    coastalCarrier: string;
  };
  specialTiles: Record<string, string>;
  ports: Record<PortCode, { name: string; country: string; fact: string }>;
  cards: Record<CardId, { title: string; description: string }>;
  missions: {
    items: Record<MissionId, { title: string; description: string }>;
    objectives: {
      innovation: string;
      'green-fleet': string;
    };
  };
  tradeRestrictions: Record<string, string>;
  serverReasons: Record<string, string>;
  continents: readonly MapLabel[];
  countries: readonly MapLabel[];
}
