import {
  BOARD_TILES, FREIGHT_TENDER_MAX_BID, FREIGHT_TENDER_MIN_BID, getFreightQuote, isFinalLogisticsRound, isReeferPort,
  type FreightTender, type GameState,
} from '@one-monopoly/shared';
import { localizePort, portGuide } from './ports/portGuide.js';
import { pickText, type Language } from '../i18n/locales/index.js';

const portName = (id: number, lang: Language) => {
  const guide = portGuide[BOARD_TILES[id]?.code];
  return guide ? localizePort(guide, lang).name : undefined;
};

export function tenderQuoteTerms(state: GameState, playerId: string, tender: FreightTender, amount: number | null, lang: Language = 'vi') {
  const player = state.players[state.activePlayerIndex];
  const logistics = state.logistics;
  if (state.mode !== 'logistics' || !logistics || !player || player.id !== playerId || !state.gameStarted ||
      state.winnerId !== null || logistics.market?.tender?.id !== tender.id || tender.round !== state.turnCount ||
      isFinalLogisticsRound(state)) return null;

  const cargo = player.cargo;
  const originId = cargo?.originTileId ?? player.position;
  const origin = portName(originId, lang), destination = portName(tender.destinationTileId, lang);
  if (!origin || !destination) return null;

  const empty = tender.kind === 'empty';
  const needText = empty
    ? pickText(lang, { en: 'an empty container', vi: 'vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
    : pickText(lang, { en: 'export cargo', vi: 'hàng xuất', ko: '수출 화물', zh: '出口货' });

  if (cargo && cargo.kind !== tender.kind) {
    const carried = cargo.kind === 'empty'
      ? pickText(lang, { en: 'an empty container', vi: 'vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
      : cargo.reeferDueRound !== undefined
        ? pickText(lang, { en: 'reefer cargo', vi: 'hàng lạnh', ko: '냉동 화물', zh: '冷箱货物' })
        : pickText(lang, { en: 'dry cargo', vi: 'hàng khô', ko: '일반 화물', zh: '干货' });
    return {
      reason: pickText(lang, {
        en: `Vessel is carrying ${carried}. Discharge this load first, then load ${needText} for this tender.`,
        vi: `Tàu đang chở ${carried}. Cần dỡ lô này rồi xếp ${needText} cho gói thầu.`,
        ko: `현재 ${carried}을(를) 적재 중입니다. 먼저 하역한 뒤 입찰용 ${needText}을(를) 선적하세요.`,
        zh: `船上正载有${carried}，需先卸货再为该招标装载${needText}。`,
      }),
    };
  }
  if (originId === tender.destinationTileId) {
    return {
      reason: pickText(lang, {
        en: `${destination} is the tender discharge port. Load ${needText} at another port to deliver here.`,
        vi: `${destination} là cảng dỡ của gói thầu. Cần xếp ${needText} ở một cảng khác để giao về đây.`,
        ko: `${destination}은(는) 입찰 하역항입니다. 다른 항구에서 ${needText}을(를) 선적해 배송하세요.`,
        zh: `${destination} 是该招标的卸货港，需在其他港口装载${needText}后运至此港。`,
      }),
    };
  }
  if (cargo?.reeferDueRound !== undefined && !isReeferPort(tender.destinationTileId)) {
    return {
      reason: pickText(lang, {
        en: `${destination} does not accept reefer cargo. Dry cargo is required for this tender.`,
        vi: `${destination} không tiếp nhận hàng lạnh. Cần một lô hàng khô cho gói thầu này.`,
        ko: `${destination}은(는) 냉동 화물을 받지 않습니다. 이 입찰에는 일반 화물이 필요합니다.`,
        zh: `${destination} 不接收冷箱货物，该招标需要干货。`,
      }),
    };
  }
  if (!cargo) {
    const stock = logistics.ports[originId];
    if (!stock) return null;
    if (empty && stock.empties <= stock.emptyTarget) {
      return {
        reason: pickText(lang, {
          en: `${origin} yard has ${stock.empties} empties (target ${stock.emptyTarget}). Choose a port with surplus empties.`,
          vi: `Bãi ${origin} còn ${stock.empties} vỏ, mục tiêu ${stock.emptyTarget}. Chọn bến có vỏ dư để xếp.`,
          ko: `${origin} 야드에 공컨 ${stock.empties}개(목표 ${stock.emptyTarget})가 있습니다. 여유 공컨이 있는 항구를 선택하세요.`,
          zh: `${origin} 堆场仅余 ${stock.empties} 个空箱（目标 ${stock.emptyTarget}），请选择空箱盈余的港口。`,
        }),
      };
    }
    if (!empty && stock.supply <= 0) {
      return {
        reason: pickText(lang, {
          en: `${origin} has no export cargo to load. Choose another port with supply.`,
          vi: `${origin} chưa có hàng xuất để xếp. Chọn bến khác có hàng.`,
          ko: `${origin}에 선적할 수출 화물이 없습니다. 화물이 있는 다른 항구를 선택하세요.`,
          zh: `${origin} 暂无可装出口货，请选择其他有货港口。`,
        }),
      };
    }
  }

  // A winning contract provides its own receiver next round. Today's public
  // capacity cannot establish or rule out this conditional freight.
  const quote = getFreightQuote(originId, tender.destinationTileId, tender.kind);
  if (!quote) return null;
  const proposed = amount !== null && Number.isInteger(amount) &&
    amount >= FREIGHT_TENDER_MIN_BID && amount <= FREIGHT_TENDER_MAX_BID ? amount : null;
  return {
    origin, destination, aboard: !!cargo,
    service: empty
      ? pickText(lang, { en: 'Empty Container', vi: 'Vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
      : cargo?.reeferDueRound !== undefined
        ? pickText(lang, { en: 'Reefer Cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷箱' })
        : pickText(lang, { en: 'Dry Cargo', vi: 'Hàng khô', ko: '일반 화물', zh: '干货' }),
    bookedElsewhere: cargo && cargo.destinationTileId !== tender.destinationTileId ? portName(cargo.destinationTileId, lang) : undefined,
    distanceNm: quote.distanceNm, base: quote.reward, proposed, subtotal: proposed === null ? null : quote.reward + proposed,
  };
}
