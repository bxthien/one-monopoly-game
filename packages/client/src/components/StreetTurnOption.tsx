import { Repeat2 } from 'lucide-react';
import {
  getCargoDestinationEstimate, getImportTruckReservation, getPortStockAfterDischarge, getStreetTurnAction,
  type GameState,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeTileName } from '../i18n/helpers.js';
import './street-turn-option.css';

interface Props {
  state: GameState;
  playerId: string;
  busy: boolean;
  onChoose: (action: NonNullable<ReturnType<typeof getStreetTurnAction>>) => void;
  placement: 'desk' | 'quay';
}

export function StreetTurnOption({ state, playerId, busy, onChoose, placement }: Props) {
  const { lang, pick } = useI18n();
  const action = getStreetTurnAction(state, playerId);
  if (!action) return null;
  const total = getCargoDestinationEstimate(state, playerId, action.tileId)?.total;
  const stock = state.logistics?.ports[action.tileId];
  if (total == null || !stock) return null;

  const heldTruck = !!getImportTruckReservation(state, playerId);
  const direct = getPortStockAfterDischarge(stock, 'laden', heldTruck, true);
  const ordinary = getPortStockAfterDischarge(stock, 'laden', heldTruck);
  const port = localizeTileName(action.tileId, lang);

  return <section className="street-turn-option" data-street-turn-option={placement} aria-label={pick({
    en: `Street turn at ${port}`,
    vi: `Chuyển thẳng vỏ tại ${port}`,
    ko: `${port} 스트리트 턴`,
    zh: `${port} 空箱直转`,
  })}>
    <header><h4><Repeat2 aria-hidden="true" /><span>{lang === 'vi'
      ? <><span lang="en">Street turn</span> tại {port}</>
      : pick({
        en: `Street turn at ${port}`,
        vi: `Street turn tại ${port}`,
        ko: `${port} 스트리트 턴`,
        zh: `${port} 空箱直转`,
      })}</span></h4>
      <small>{pick({ en: 'Once per game', vi: 'Một lần mỗi ván', ko: '게임당 1회', zh: '每局仅限一次' })}</small></header>
    <p>{pick({
      en: 'The importer sends the freshly emptied dry container straight to a nearby exporter. Any vessel can book the new shipment.',
      vi: 'Nhà nhập khẩu chuyển thẳng vỏ container khô vừa rút hàng đến nhà xuất khẩu gần cảng. Mọi tàu đều có thể đặt lô hàng mới.',
      ko: '수입업체가 막 하역한 드라이 공컨테이너를 항구 인근 수출업체로 바로 보냅니다. 모든 선박이 새 화물을 예약할 수 있습니다.',
      zh: '进口商将刚掏空的干货集装箱直接转运给港口附近的出口商。任何船只都可以预订这批新货。',
    })}</p>
    <dl className="street-turn-figures">
      <div><dt>{pick({ en: 'Export cargo at port', vi: 'Hàng xuất tại bến', ko: '항구 수출 화물', zh: '码头出口货' })}</dt><dd data-street-turn-supply>{stock.supply} → {direct.supply}</dd></div>
      {direct.empties !== ordinary.empties && <div><dt>{pick({ en: 'Empty containers in yard', vi: 'Vỏ rỗng tại bãi', ko: '야드 공컨테이너', zh: '堆场空箱' })}</dt><dd data-street-turn-empties>{direct.empties}
        <small>{pick({
          en: ` · standard discharge ${ordinary.empties}`,
          vi: ` · dỡ thường ${ordinary.empties}`,
          ko: ` · 일반 하역 ${ordinary.empties}`,
          zh: ` · 常规卸货 ${ordinary.empties}`,
        })}</small></dd></div>}
      <div><dt>{pick({ en: 'Trip payout', vi: 'Tổng thu chuyến này', ko: '이번 항차 수익', zh: '本航次总收益' })}</dt><dd data-street-turn-total={total}>${total}M</dd></div>
    </dl>
    <button type="button" data-street-turn-unload={placement} disabled={busy} onClick={() => onChoose(action)}>
      {pick({ en: 'Unload & street turn', vi: 'Dỡ hàng và chuyển thẳng vỏ', ko: '하역 및 스트리트 턴', zh: '卸货并空箱直转' })}
    </button>
  </section>;
}
