import { BOARD_TILES, type GameEvent } from '@one-monopoly/shared';
import { Anchor } from 'lucide-react';
import { localizePort, portGuide } from './ports/portGuide.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName } from '../i18n/helpers.js';
import './diversion-receipt.css';

export type DiversionEvent = Extract<GameEvent, { type: 'CARGO_DESTINATION_CHANGED' }>;

export function DiversionReceipt({ change, captain }: { change: DiversionEvent; captain: string }) {
  const { lang, pick } = useI18n();
  const from = portGuide[BOARD_TILES[change.previousDestinationTileId].code];
  const to = portGuide[BOARD_TILES[change.destinationTileId].code];
  const fromName = localizePort(from, lang).name;
  const toName = localizePort(to, lang).name;
  const displayCaptain = localizeBotName(captain, lang);
  const service = change.reeferDueRound !== undefined ? 'reefer' : change.kind;
  const cargo = {
    laden: pick({ en: 'Export Cargo', vi: 'Hàng xuất', ko: '수출 화물', zh: '出口货' }),
    empty: pick({ en: 'Empty Container', vi: 'Vỏ rỗng', ko: '공컨테이너', zh: '空箱' }),
    reefer: pick({ en: 'Reefer Cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷链货' }),
  }[service];
  const description = pick({
    en: `${displayCaptain} amended waybill ${change.bookingId} for ${cargo.toLowerCase()}. Destination changed from ${fromName} (${from.code}) to ${toName} (${to.code}).`,
    vi: `${displayCaptain} đã sửa vận đơn ${change.bookingId} cho ${cargo.toLocaleLowerCase('vi')}. Cảng đích đổi từ ${fromName} (${from.code}) sang ${toName} (${to.code}).`,
    ko: `${displayCaptain}이(가) ${cargo} 운송장 ${change.bookingId}을(를) 정정했습니다. 목적지가 ${fromName}(${from.code})에서 ${toName}(${to.code})(으)로 변경되었습니다.`,
    zh: `${displayCaptain}修改了${cargo}提单 ${change.bookingId}。目的港由${fromName} (${from.code}) 改为${toName} (${to.code})。`,
  });

  return <div className="diversion-receipt" data-diversion-receipt={change.bookingId}
    data-from-port={from.code} data-to-port={to.code} data-cargo-service={service} title={description}>
    <span className="sr-only">{description}</span>
    <div className="diversion-slip" aria-hidden="true">
      <b className="diversion-stamp"><Anchor size={12} strokeWidth={2} />COD</b>
      <b className="diversion-label">{pick({
        en: <>Amended <i>B/L</i></>,
        vi: <>Đã sửa <i>vận đơn</i></>,
        ko: <>선하증권 <i>정정</i></>,
        zh: <>已改<i>提单</i></>,
      })}</b>
      <span className="diversion-captain">{displayCaptain}</span>
      <span>{cargo}</span>
      <b className="diversion-port"><code>{from.code}</code><small>{fromName}</small></b>
      <span className="diversion-arrow">→</span>
      <b className="diversion-port"><code>{to.code}</code><small>{toName}</small></b>
    </div>
  </div>;
}
