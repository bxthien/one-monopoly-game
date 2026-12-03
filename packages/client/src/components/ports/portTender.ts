import type { CargoKind, GameState } from '@one-monopoly/shared';
import { pickText, type Language } from '../../i18n/translations.js';
import { localizeBotName } from '../../i18n/helpers.js';

export interface PortTenderNotice { phase: 'open' | 'assigned'; label: string; detail: string }
const cargoName = (kind: CargoKind, lang: Language) => kind === 'empty'
  ? pickText(lang, { en: 'an empty container', vi: 'một container rỗng', ko: '공컨테이너 1개', zh: '1 个空箱' })
  : pickText(lang, { en: 'a laden container', vi: 'một container hàng', ko: '적재 컨테이너 1개', zh: '1 个重箱' });

export function getPortTender(state: GameState, tileId: number, lang: Language = 'vi'): PortTenderNotice | null {
  const market = state.logistics?.market;
  if (!market || state.winnerId) return null;
  const { contract, tender } = market;
  if (contract?.status === 'active' && contract.destinationTileId === tileId && contract.deliveryRound === state.turnCount) {
    const captain = state.players.find(player => player.id === contract.playerId);
    const captainName = captain
      ? localizeBotName(captain.name, lang)
      : pickText(lang, { en: 'the winning carrier', vi: 'đội trúng thầu', ko: '낙찰 선사', zh: '中标船队' });
    return {
      phase: 'assigned',
      label: pickText(lang, { en: 'Contract delivery berth', vi: 'Bến giao hợp đồng', ko: '계약 배송 선석', zh: '合同交付泊位' }),
      detail: pickText(lang, {
        en: `Shipper reserved a slot for ${captainName} to deliver ${cargoName(contract.kind, lang)} in Round ${contract.deliveryRound}. Contract bonus $${contract.amount}M.`,
        vi: `Chủ hàng dành chỗ cho ${captainName} giao ${cargoName(contract.kind, lang)} trong vòng ${contract.deliveryRound}. Thưởng hợp đồng $${contract.amount}M.`,
        ko: `화주가 ${contract.deliveryRound}라운드 ${cargoName(contract.kind, lang)} 배송을 위해 ${captainName} 전용 슬롯을 배정했습니다. 계약 보너스 $${contract.amount}M.`,
        zh: `货主为 ${captainName} 预留了第 ${contract.deliveryRound} 回合交付${cargoName(contract.kind, lang)}的泊位。合同奖励 $${contract.amount}M。`,
      }),
    };
  }
  if (tender?.round === state.turnCount && tender.destinationTileId === tileId) {
    return {
      phase: 'open',
      label: pickText(lang, { en: 'Port accepting tender bids', vi: 'Cảng đang mời thầu', ko: '입찰 진행 중인 항구', zh: '港口正在招标' }),
      detail: pickText(lang, {
        en: `Shipper needs ${cargoName(tender.kind, lang)} at this berth in Round ${tender.round + 1}. Submit a sealed bid before ending your turn.`,
        vi: `Chủ hàng cần ${cargoName(tender.kind, lang)} tại bến này trong vòng ${tender.round + 1}. Gửi giá kín trước khi kết thúc lượt của bạn.`,
        ko: `화주가 ${tender.round + 1}라운드에 이 선석으로 ${cargoName(tender.kind, lang)} 배송을 요청했습니다. 턴 종료 전 비공개 입찰을 제출하세요.`,
        zh: `货主需要在第 ${tender.round + 1} 回合向此泊位交付${cargoName(tender.kind, lang)}。请在结束回合前提交密封报价。`,
      }),
    };
  }
  return null;
}
