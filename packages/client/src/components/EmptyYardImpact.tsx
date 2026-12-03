import { getEmptyNeed, getPortStockAfterDischarge, type PortStock } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import './empty-yard-impact.css';

export function EmptyYardImpact({ stock, portId }: { stock: PortStock; portId: number }) {
  const { pick } = useI18n();
  const after = getPortStockAfterDischarge(stock, 'empty');
  const shortfall = getEmptyNeed(after);
  const surplus = after.empties - after.emptyTarget;
  const balance = shortfall
    ? pick({ en: `Short ${shortfall}`, vi: `Còn thiếu ${shortfall} vỏ`, ko: `${shortfall}개 부족`, zh: `仍缺 ${shortfall} 个空箱` })
    : surplus > 0
      ? pick({ en: `Surplus ${surplus}`, vi: `Dư ${surplus} vỏ`, ko: `${surplus}개 잉여`, zh: `富余 ${surplus} 个空箱` })
      : pick({ en: 'Meets reserve', vi: 'Đủ vỏ dự trữ', ko: '예비량 충족', zh: '空箱储备充足' });
  return <span className="empty-yard-impact" data-empty-impact="" data-port-id={portId}>
    <span className="empty-yard-quantity">
      <strong><span className="sr-only">{pick({ en: 'Before ', vi: 'Trước ', ko: '이전 ', zh: '原 ' })}</span>{stock.empties}<span aria-hidden="true"> → </span>
        <span className="sr-only">{pick({ en: ', after ', vi: ', sau ', ko: ', 이후 ', zh: '，后 ' })}</span>{after.empties}</strong>{pick({ en: ' empty', vi: ' vỏ', ko: ' 공컨', zh: ' 空箱' })}
    </span>
    <span>{pick({ en: `Target ${stock.emptyTarget}`, vi: `Mục tiêu ${stock.emptyTarget}`, ko: `목표 ${stock.emptyTarget}`, zh: `目标 ${stock.emptyTarget}` })}</span>
    <span className="empty-yard-balance">{balance}{after.empties === stock.empties && pick({ en: ' · yard full', vi: ' · bãi đầy', ko: ' · 야드 만석', zh: ' · 堆场已满' })}</span>
  </span>;
}
