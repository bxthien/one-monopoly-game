import { type CargoBooking } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeTileName } from '../i18n/helpers.js';
import './waybill-amendment.css';

export function WaybillAmendment({ booking }: { booking: CargoBooking }) {
  const { lang, pick } = useI18n();
  const record = booking.destinationAmendment;
  if (!record) return null;

  const portName = localizeTileName(record.firstDestinationTileId, lang);
  const returned = booking.destinationTileId === record.firstDestinationTileId;
  return <p className="waybill-amendment" data-waybill-amendment={booking.bookingId}>
    <strong>{pick({
      en: `Discharge port amended ${record.count} ${record.count === 1 ? 'time' : 'times'}`,
      vi: `Đã đổi cảng dỡ ${record.count} lần`,
      ko: `하역항 ${record.count}회 변경됨`,
      zh: `已更改卸货港 ${record.count} 次`,
    })}</strong>
    <span>{returned
      ? pick({
        en: `Rebooked to original discharge port ${portName} · base freight $${record.originalQuote.reward}M.`,
        vi: `Đăng ký lại cảng dỡ ${portName} · cước cơ bản $${record.originalQuote.reward}M.`,
        ko: `원래 하역항 ${portName}(으)로 재지정 · 기본 운임 $${record.originalQuote.reward}M.`,
        zh: `已重新登记回原卸货港${portName} · 基础运费 $${record.originalQuote.reward}M。`,
      })
      : pick({
        en: `Original destination before first amendment: ${portName} · base freight $${record.originalQuote.reward}M.`,
        vi: `Đích trước lần đổi đầu tiên ${portName} · cước cơ bản $${record.originalQuote.reward}M.`,
        ko: `최초 변경 전 목적항 ${portName} · 기본 운임 $${record.originalQuote.reward}M.`,
        zh: `首次改港前目的港：${portName} · 基础运费 $${record.originalQuote.reward}M。`,
      })}</span>
  </p>;
}
