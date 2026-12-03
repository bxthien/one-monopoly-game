import type { ShipId } from '@one-games/battleship-shared';
import { useI18n } from '../../../i18n/I18nContext.js';
import type { Language } from '../../../i18n/locales/index.js';

export const BATTLESHIP_SHIP_NAMES: Record<ShipId, Record<Language, string>> = {
  ONE_INNOVATION: {
    en: 'ONE Innovation',
    vi: 'ONE Innovation (Siêu tàu)',
    ko: 'ONE 이노베이션',
    zh: 'ONE 创新号',
  },
  ONE_APUS: {
    en: 'ONE Apus',
    vi: 'ONE Apus (Tàu tuyến chính)',
    ko: 'ONE 아푸스',
    zh: 'ONE 阿普斯号',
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

export function useBattleshipText() {
  const { lang, pick } = useI18n();
  return {
    lang,
    pick,
    shipName: (id: ShipId) => BATTLESHIP_SHIP_NAMES[id][lang] ?? BATTLESHIP_SHIP_NAMES[id].en,
  };
}
