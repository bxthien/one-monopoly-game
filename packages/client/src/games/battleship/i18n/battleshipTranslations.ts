import type { ShipId, ShipNames } from '@one-games/battleship-shared';
import { useI18n } from '../../../i18n/I18nContext.js';
import type { Language } from '../../../i18n/locales/index.js';

export const BATTLESHIP_SHIP_NAMES: Record<ShipId, Record<Language, string>> = {
  ONE_INNOVATION: {
    en: 'Large Container Ship',
    vi: 'Tàu container lớn',
    ko: '대형 컨테이너선',
    zh: '大型集装箱船',
  },
  ONE_APUS: {
    en: 'Container Ship',
    vi: 'Tàu container',
    ko: '컨테이너선',
    zh: '集装箱船',
  },
  FEEDER_VESSEL: {
    en: 'Feeder Vessel',
    vi: 'Tàu trung chuyển Feeder',
    ko: '피더선',
    zh: '支线集装箱船',
  },
  BUNKER_BARGE: {
    en: 'Bunker Barge',
    vi: 'Sà lan tiếp nhiên liệu',
    ko: '벙커링 바지선',
    zh: '燃料补给驳船',
  },
  PILOT_BOAT: {
    en: 'Pilot Boat',
    vi: 'Tàu hoa tiêu',
    ko: '도선선',
    zh: '引航艇',
  },
};

export function useBattleshipText(shipNames?: ShipNames) {
  const { lang, pick } = useI18n();
  return {
    lang,
    pick,
    shipName: (id: ShipId, names = shipNames) => names?.[id] || BATTLESHIP_SHIP_NAMES[id][lang],
  };
}
