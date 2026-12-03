export type ReactionKind = 'emoji' | 'sticker';

export type ReactionCategoryId =
  | 'maritime'
  | 'emotion'
  | 'finance'
  | 'celebration'
  | 'stickers';

export type ReactionLang = 'en' | 'vi' | 'ko' | 'zh';

export interface ReactionCategory {
  id: ReactionCategoryId;
  icon: string;
  label: Record<ReactionLang, string>;
}

export interface ReactionItem {
  id: string;
  kind: ReactionKind;
  /** Unicode emoji for `emoji` kind, or public asset path (e.g. `/reactions/...webp`) for `sticker` kind. */
  value: string;
  category: ReactionCategoryId;
  pinned?: boolean;
  label: Record<ReactionLang, string>;
}

export const REACTION_CATEGORIES: readonly ReactionCategory[] = [
  {
    id: 'maritime',
    icon: '⚓',
    label: { en: 'Maritime', vi: 'Hàng hải', ko: '해운', zh: '航运' },
  },
  {
    id: 'emotion',
    icon: '😄',
    label: { en: 'Emotions', vi: 'Cảm xúc', ko: '감정', zh: '情绪' },
  },
  {
    id: 'finance',
    icon: '💸',
    label: { en: 'Finance', vi: 'Tài chính', ko: '재무', zh: '财富' },
  },
  {
    id: 'celebration',
    icon: '🔥',
    label: { en: 'Hype', vi: 'Cổ vũ', ko: '응원', zh: '加油' },
  },
  {
    id: 'stickers',
    icon: '✨',
    label: { en: 'Stickers', vi: 'Sticker', ko: '스티커', zh: '贴纸' },
  },
] as const;

export const REACTION_ITEMS: readonly ReactionItem[] = [
  // --- Maritime ---
  {
    id: 'ship',
    kind: 'emoji',
    value: '🚢',
    category: 'maritime',
    pinned: true,
    label: { en: 'Vessel', vi: 'Tàu biển', ko: '선박', zh: '货轮' },
  },
  {
    id: 'container',
    kind: 'emoji',
    value: '📦',
    category: 'maritime',
    pinned: true,
    label: { en: 'Container', vi: 'Kiện hàng', ko: '컨테이너', zh: '集装箱' },
  },
  {
    id: 'lifebuoy',
    kind: 'emoji',
    value: '🛟',
    category: 'maritime',
    pinned: true,
    label: { en: 'Lifebuoy', vi: 'Phao cứu sinh', ko: '구명부환', zh: '救生圈' },
  },
  {
    id: 'anchor',
    kind: 'emoji',
    value: '⚓',
    category: 'maritime',
    label: { en: 'Anchor', vi: 'Mỏ neo', ko: '닻', zh: '船锚' },
  },
  {
    id: 'wave',
    kind: 'emoji',
    value: '🌊',
    category: 'maritime',
    label: { en: 'Ocean wave', vi: 'Sóng lớn', ko: '파도', zh: '巨浪' },
  },
  {
    id: 'storm',
    kind: 'emoji',
    value: '⛈️',
    category: 'maritime',
    label: { en: 'Storm', vi: 'Bão biển', ko: '폭풍', zh: '风暴' },
  },
  {
    id: 'compass',
    kind: 'emoji',
    value: '🧭',
    category: 'maritime',
    label: { en: 'Compass', vi: 'La bàn', ko: '나침반', zh: '罗盘' },
  },
  {
    id: 'whale',
    kind: 'emoji',
    value: '🐳',
    category: 'maritime',
    label: { en: 'Whale', vi: 'Cá voi', ko: '고래', zh: '鲸鱼' },
  },

  // --- Emotions ---
  {
    id: 'joy',
    kind: 'emoji',
    value: '😂',
    category: 'emotion',
    label: { en: 'Laughing', vi: 'Cười ra nước mắt', ko: '빵터짐', zh: '笑哭' },
  },
  {
    id: 'scream',
    kind: 'emoji',
    value: '😱',
    category: 'emotion',
    label: { en: 'Shocked', vi: 'Hoảng hốt', ko: '충격', zh: '震惊' },
  },
  {
    id: 'cool',
    kind: 'emoji',
    value: '😎',
    category: 'emotion',
    label: { en: 'Cool', vi: 'Quá ngầu', ko: '멋짐', zh: '太酷了' },
  },
  {
    id: 'cry',
    kind: 'emoji',
    value: '😭',
    category: 'emotion',
    label: { en: 'Crying', vi: 'Khóc ròng', ko: '오열', zh: '大哭' },
  },
  {
    id: 'mindblown',
    kind: 'emoji',
    value: '🤯',
    category: 'emotion',
    label: { en: 'Mind blown', vi: 'Nổ não', ko: '멘붕', zh: '头大' },
  },
  {
    id: 'please',
    kind: 'emoji',
    value: '🙏',
    category: 'emotion',
    label: { en: 'Please / Thanks', vi: 'Xin / Cảm ơn', ko: '부탁 / 감사', zh: '拜托 / 感谢' },
  },
  {
    id: 'smirk',
    kind: 'emoji',
    value: '😈',
    category: 'emotion',
    label: { en: 'Mischievous', vi: 'Nhanh trí', ko: '장난기', zh: '坏笑' },
  },
  {
    id: 'eyes',
    kind: 'emoji',
    value: '👀',
    category: 'emotion',
    label: { en: 'Watching', vi: 'Đang soi', ko: '지켜보는 중', zh: '暗中观察' },
  },

  // --- Finance ---
  {
    id: 'cash',
    kind: 'emoji',
    value: '💸',
    category: 'finance',
    pinned: true,
    label: { en: 'Cash flying', vi: 'Tiền bay', ko: '현금', zh: '花钱' },
  },
  {
    id: 'moneybag',
    kind: 'emoji',
    value: '💰',
    category: 'finance',
    label: { en: 'Money bag', vi: 'Túi tiền', ko: '돈주머니', zh: '钱袋' },
  },
  {
    id: 'rich',
    kind: 'emoji',
    value: '🤑',
    category: 'finance',
    label: { en: 'Big profit', vi: 'Trúng đậm', ko: '대박', zh: '发财了' },
  },
  {
    id: 'diamond',
    kind: 'emoji',
    value: '💎',
    category: 'finance',
    label: { en: 'Diamond', vi: 'Kim cương', ko: '다이아몬드', zh: '钻石' },
  },
  {
    id: 'chart-up',
    kind: 'emoji',
    value: '📈',
    category: 'finance',
    label: { en: 'Stonks up', vi: 'Tăng vọt', ko: '상승세', zh: '暴涨' },
  },
  {
    id: 'chart-down',
    kind: 'emoji',
    value: '📉',
    category: 'finance',
    label: { en: 'Market dip', vi: 'Lao dốc', ko: '하락세', zh: '暴跌' },
  },
  {
    id: 'bank',
    kind: 'emoji',
    value: '🏦',
    category: 'finance',
    label: { en: 'Bank', vi: 'Ngân hàng', ko: '은행', zh: '银行' },
  },
  {
    id: 'deal',
    kind: 'emoji',
    value: '🤝',
    category: 'finance',
    label: { en: 'Deal', vi: 'Chốt kèo', ko: '거래 성사', zh: '成交' },
  },

  // --- Celebration / Hype ---
  {
    id: 'applause',
    kind: 'emoji',
    value: '👏',
    category: 'celebration',
    pinned: true,
    label: { en: 'Applause', vi: 'Tràng pháo tay', ko: '박수', zh: '掌声' },
  },
  {
    id: 'fire',
    kind: 'emoji',
    value: '🔥',
    category: 'celebration',
    pinned: true,
    label: { en: 'Fire', vi: 'Cháy quá', ko: '불꽃', zh: '火热' },
  },
  {
    id: 'party',
    kind: 'emoji',
    value: '🎉',
    category: 'celebration',
    label: { en: 'Party', vi: 'Ăn mừng', ko: '축하', zh: '庆祝' },
  },
  {
    id: 'trophy',
    kind: 'emoji',
    value: '🏆',
    category: 'celebration',
    label: { en: 'Trophy', vi: 'Cúp vô địch', ko: '트로피', zh: '奖杯' },
  },
  {
    id: 'muscle',
    kind: 'emoji',
    value: '💪',
    category: 'celebration',
    label: { en: 'Strong', vi: 'Cố lên', ko: '파이팅', zh: '加油' },
  },
  {
    id: 'rocket',
    kind: 'emoji',
    value: '🚀',
    category: 'celebration',
    label: { en: 'Rocket', vi: 'Tên lửa', ko: '로켓', zh: '起飞' },
  },
  {
    id: 'target',
    kind: 'emoji',
    value: '🎯',
    category: 'celebration',
    label: { en: 'Bullseye', vi: 'Chuẩn xác', ko: '명중', zh: '命中' },
  },
  {
    id: 'crown',
    kind: 'emoji',
    value: '👑',
    category: 'celebration',
    label: { en: 'Crown', vi: 'Vương miện', ko: '왕관', zh: '皇冠' },
  },
] as const;

export const PINNED_REACTION_ITEMS: readonly ReactionItem[] = REACTION_ITEMS.filter(
  (item) => item.pinned
);

const REACTION_BY_KEY = new Map<string, ReactionItem>();
for (const item of REACTION_ITEMS) {
  REACTION_BY_KEY.set(item.id, item);
  if (item.kind === 'emoji') {
    REACTION_BY_KEY.set(item.value, item);
  }
}

export function getReactionItem(key: string): ReactionItem | undefined {
  return REACTION_BY_KEY.get(key);
}

export function isValidReaction(key: string): boolean {
  return typeof key === 'string' && REACTION_BY_KEY.has(key);
}

/** Canonical wire token for socket payload: raw emoji for emoji reactions, id for stickers. */
export function getReactionWireKey(item: ReactionItem): string {
  return item.kind === 'emoji' ? item.value : item.id;
}
