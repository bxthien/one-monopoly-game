import { FREIGHT_TENDER_MAX_BID, FREIGHT_TENDER_MIN_BID, isReeferPort, type FreightTender, type GameState } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeTileName } from '../i18n/helpers.js';
import { pickText, type Language } from '../i18n/translations.js';
import { tenderQuoteTerms } from './tenderQuoteTerms.js';
import './tender-quote-preview.css';

interface Props { state: GameState; playerId: string; tender: FreightTender; amount: number | null }

function formatDistance(value: number, lang: Language) {
  const locale = lang === 'vi' ? 'vi-VN' : lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'en-US';
  return new Intl.NumberFormat(locale).format(value);
}

function localizeUnavailableReason(state: GameState, tender: FreightTender, lang: Language, fallback: string): string {
  const player = state.players[state.activePlayerIndex];
  const logistics = state.logistics;
  if (!player || !logistics) return fallback;
  const cargo = player.cargo;
  const originId = cargo?.originTileId ?? player.position;
  const origin = localizeTileName(originId, lang);
  const destination = localizeTileName(tender.destinationTileId, lang);
  const empty = tender.kind === 'empty';
  const targetKind = empty
    ? pickText(lang, { en: 'an empty container', vi: 'vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
    : pickText(lang, { en: 'export cargo', vi: 'hàng xuất', ko: '수출 화물', zh: '出口货' });

  if (cargo && cargo.kind !== tender.kind) {
    const carried = cargo.kind === 'empty'
      ? pickText(lang, { en: 'an empty container', vi: 'vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
      : cargo.reeferDueRound !== undefined
        ? pickText(lang, { en: 'reefer cargo', vi: 'hàng lạnh', ko: '냉동 화물', zh: '冷藏货' })
        : pickText(lang, { en: 'dry cargo', vi: 'hàng khô', ko: '일반 화물', zh: '干货' });
    return pickText(lang, {
      en: `Vessel is carrying ${carried}. Unload it first, then load ${targetKind} for this tender.`,
      vi: `Tàu đang chở ${carried}. Cần dỡ lô này rồi xếp ${targetKind} cho gói thầu.`,
      ko: `선박에 ${carried}이(가) 실려 있습니다. 먼저 하역한 뒤 입찰용 ${targetKind}을(를) 선적하세요.`,
      zh: `船上正载着${carried}。请先卸货，再为本标书装载${targetKind}。`,
    });
  }
  if (originId === tender.destinationTileId) {
    return pickText(lang, {
      en: `${destination} is this tender's discharge port. Load ${targetKind} at another port to deliver here.`,
      vi: `${destination} là cảng dỡ của gói thầu. Cần xếp ${targetKind} ở một cảng khác để giao về đây.`,
      ko: `${destination}은(는) 이 입찰의 하역항입니다. 다른 항구에서 ${targetKind}을(를) 선적해 이곳으로 인도하세요.`,
      zh: `${destination}是本标书的卸货港。请在其他港口装载${targetKind}以运至此地。`,
    });
  }
  if (cargo?.reeferDueRound !== undefined && !isReeferPort(tender.destinationTileId)) {
    return pickText(lang, {
      en: `${destination} does not accept reefer cargo. A dry shipment is required for this tender.`,
      vi: `${destination} không tiếp nhận hàng lạnh. Cần một lô hàng khô cho gói thầu này.`,
      ko: `${destination}은(는) 냉동 화물을 받지 않습니다. 이 입찰에는 일반 화물이 필요합니다.`,
      zh: `${destination}不接收冷藏货。本标书需要干货批次。`,
    });
  }
  if (!cargo) {
    const stock = logistics.ports[originId];
    if (stock) {
      if (empty && stock.empties <= stock.emptyTarget) {
        return pickText(lang, {
          en: `${origin} yard has ${stock.empties} empties (target ${stock.emptyTarget}). Choose a port with surplus empties.`,
          vi: `Bãi ${origin} còn ${stock.empties} vỏ, mục tiêu ${stock.emptyTarget}. Chọn bến có vỏ dư để xếp.`,
          ko: `${origin} 야드에 공컨테이너 ${stock.empties}개(목표 ${stock.emptyTarget}개)가 있습니다. 여유 공컨테이너가 있는 항구를 선택하세요.`,
          zh: `${origin}堆场现有 ${stock.empties} 个空箱（目标 ${stock.emptyTarget}）。请选择有富余空箱的港口装载。`,
        });
      }
      if (!empty && stock.supply <= 0) {
        return pickText(lang, {
          en: `${origin} has no export cargo to load. Choose another port with cargo.`,
          vi: `${origin} chưa có hàng xuất để xếp. Chọn bến khác có hàng.`,
          ko: `${origin}에 선적할 수출 화물이 없습니다. 화물이 있는 다른 항구를 선택하세요.`,
          zh: `${origin}暂无出口货可装。请选择其他有货的港口。`,
        });
      }
    }
  }
  return fallback;
}

export function TenderQuotePreview({ state, playerId, tender, amount }: Props) {
  const { lang, pick } = useI18n();
  const terms = tenderQuoteTerms(state, playerId, tender, amount);
  if (!terms) return null;
  if (terms.reason !== undefined) {
    return <p className="tender-quote-unavailable" data-tender-quote-preview>
      {localizeUnavailableReason(state, tender, lang, terms.reason)}
    </p>;
  }

  const player = state.players[state.activePlayerIndex];
  const cargo = player?.cargo;
  const originId = cargo?.originTileId ?? player?.position;
  const origin = originId !== undefined ? localizeTileName(originId, lang) : terms.origin;
  const destination = localizeTileName(tender.destinationTileId, lang);
  const bookedElsewhere = cargo && cargo.destinationTileId !== tender.destinationTileId
    ? localizeTileName(cargo.destinationTileId, lang)
    : undefined;
  const service = tender.kind === 'empty'
    ? pick({ en: 'Empty container', vi: 'Vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
    : cargo?.reeferDueRound !== undefined
      ? pick({ en: 'Reefer cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷藏货' })
      : pick({ en: 'Dry cargo', vi: 'Hàng khô', ko: '일반 화물', zh: '干货' });

  return <section className="tender-quote-preview" data-tender-quote-preview aria-label={pick({
    en: 'Estimate for draft bid',
    vi: 'Ước tính cho báo giá đang soạn',
    ko: '작성 중인 입찰가 예상치',
    zh: '当前报价预估',
  })}>
    <div className="tender-quote-route">
      <strong>{origin} → {destination}</strong>
      <span>{service} {terms.aboard
        ? pick({ en: 'aboard', vi: 'trên tàu', ko: '선적 중', zh: '在船' })
        : pick({ en: 'at berth', vi: 'tại bến', ko: '부두 대기', zh: '在港' })} · <span data-tender-distance={terms.distanceNm}>{formatDistance(terms.distanceNm, lang)} {pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' })}</span></span>
    </div>
    {bookedElsewhere && <p>{pick({
      en: `Waybill currently set to ${bookedElsewhere}. To deliver under this tender, change discharge port to ${destination}.`,
      vi: `Vận đơn đang ghi ${bookedElsewhere}. Để giao theo thầu, cần đổi cảng dỡ sang ${destination}.`,
      ko: `선하증권 목적지가 ${bookedElsewhere}(으)로 되어 있습니다. 입찰 이행을 위해 하역항을 ${destination}(으)로 변경하세요.`,
      zh: `运单当前目的港为${bookedElsewhere}。如需按标书交付，请将卸货港更改为${destination}。`,
    })}</p>}
    <dl className="tender-quote-math">
      <div><dt>{pick({ en: 'Base freight', vi: 'Cước cơ bản', ko: '기본 운임', zh: '基础运费' })}</dt><dd data-tender-base={terms.base}>${terms.base}M</dd></div>
      <div><dt>{pick({ en: 'Draft surcharge', vi: 'Phụ phí đang soạn', ko: '작성 중인 할증료', zh: '拟报附加费' })}</dt><dd data-tender-proposed={terms.proposed ?? undefined}>
        {terms.proposed === null ? '—' : `+$${terms.proposed}M`}</dd></div>
      {terms.subtotal != null && <div className="tender-quote-total"><dt>{pick({ en: 'Subtotal', vi: 'Tạm tính', ko: '예상 합계', zh: '暂计' })}</dt>
        <dd data-tender-subtotal={terms.subtotal}>${terms.subtotal}M</dd></div>}
    </dl>
    {terms.proposed === null
      ? <p>{pick({
        en: `Enter a whole-number surcharge from $${FREIGHT_TENDER_MIN_BID}M to $${FREIGHT_TENDER_MAX_BID}M to calculate total.`,
        vi: `Nhập phụ phí nguyên từ $${FREIGHT_TENDER_MIN_BID}M đến $${FREIGHT_TENDER_MAX_BID}M để tính tổng.`,
        ko: `합계를 계산하려면 $${FREIGHT_TENDER_MIN_BID}M에서 $${FREIGHT_TENDER_MAX_BID}M 사이의 정수 할증료를 입력하세요.`,
        zh: `请输入 $${FREIGHT_TENDER_MIN_BID}M 至 $${FREIGHT_TENDER_MAX_BID}M 之间的整数附加费以计算总计。`,
      })}</p>
      : <p>{pick({
        en: `If awarded and delivered in round ${tender.round + 1}. Excludes other bonuses.`,
        vi: `Nếu trúng thầu và giao trong vòng ${tender.round + 1}. Chưa tính các khoản thưởng khác.`,
        ko: `낙찰 후 ${tender.round + 1}라운드 내 인도 시 기준. 기타 보너스는 미포함.`,
        zh: `若中标并在第 ${tender.round + 1} 轮内交付。不含其他奖金。`,
      })}</p>}
  </section>;
}
