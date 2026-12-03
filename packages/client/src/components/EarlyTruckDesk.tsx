import { ChevronDown, Truck } from 'lucide-react';
import {
  getEarlyTruckCalls, getPortTruckSchedule,
  type GameAction, type GameState, type Player, type TruckOperation,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import './early-truck-desk.css';

interface Props {
  state: GameState;
  player: Player;
  canAct: boolean;
  busy: boolean;
  submit: (action: GameAction) => void;
}

export function EarlyTruckDesk({ state, player, canAct, busy, submit }: Props) {
  const { pick } = useI18n();
  const schedule = getPortTruckSchedule(state, player.position);
  if (!schedule?.operations.length) return null;

  const names: Record<TruckOperation, string> = {
    export: pick({ en: 'Export stuffing factory', vi: 'Nhà máy đóng hàng xuất', ko: '수출 화물 적입 공장', zh: '出口装箱工厂' }),
    import: pick({ en: 'Import pickup truck', vi: 'Xe nhận hàng nhập', ko: '수입 화물 인수 트럭', zh: '进口提货卡车' }),
  };

  const available = state.logistics?.earlyTruckAvailable?.[player.id];
  const choices = canAct ? getEarlyTruckCalls(state, player.id) : [];
  const { before, operations, scheduledRound } = schedule;

  return <details className="early-truck-desk" data-port-trucks={player.position}>
    <summary data-truck-desk>
      <Truck aria-hidden="true" />
      <span className="early-truck-heading"><strong>{pick({
        en: `Round ${scheduledRound} truck schedule`,
        vi: `Lịch xe vòng ${scheduledRound}`,
        ko: `라운드 ${scheduledRound} 트럭 일정`,
        zh: `第 ${scheduledRound} 回合卡车计划`,
      })}</strong>
        <small>{operations.map(entry => names[entry.operation]).join(' · ')}</small></span>
      {choices.length > 0 && <span className="early-truck-invite">{pick({ en: 'Call early', vi: 'Gọi sớm', ko: '조기 호출', zh: '提前调车' })}</span>}
      <ChevronDown className="early-truck-chevron" aria-hidden="true" />
    </summary>
    <div className="early-truck-body">
      {choices.length > 0 && <p>{pick({
        en: 'You may call one truck early per match. Any vessel can use the cargo or receiving slot it adds.',
        vi: 'Bạn được gọi sớm một xe trong cả ván. Mọi tàu đều có thể sử dụng hàng hoặc chỗ nhận mà xe này bổ sung.',
        ko: '경기당 한 번 트럭을 조기 호출할 수 있습니다. 추가된 화물이나 수하 슬롯은 모든 선박이 이용할 수 있습니다.',
        zh: '每局可提前调车一次。该卡车补充的货物或收货位可供所有船只使用。',
      })}</p>}
      {canAct && available === false && <p>{pick({
        en: 'You have already used your early truck call for this match.',
        vi: 'Bạn đã dùng lượt gọi xe sớm của ván này.',
        ko: '이번 경기의 조기 트럭 호출을 이미 사용했습니다.',
        zh: '你已用完本局的提前调车次数。',
      })}</p>}
      {operations.map(({ operation, consumed, available: ready, after }) => {
        const choice = choices.find(item => item.operation === operation);
        return <div key={operation} className="early-truck-entry" data-truck-operation={operation}
          data-truck-status={consumed ? 'called' : ready ? 'scheduled' : 'blocked'}>
          <strong>{names[operation]}</strong>
          {consumed ? <span role="status">{pick({
            en: 'Called early · Truck arrived at berth.',
            vi: 'Đã gọi sớm · Xe đã đến bến.',
            ko: '조기 호출됨 · 트럭이 부두에 도착했습니다.',
            zh: '已提前调车 · 卡车已抵港。',
          })}</span>
            : ready ? <span>{operation === 'import'
              ? pick({
                  en: `Import slots ${before.demand} → ${after.demand}`,
                  vi: `Chỗ nhận hàng nhập ${before.demand} → ${after.demand}`,
                  ko: `수입 수하 슬롯 ${before.demand} → ${after.demand}`,
                  zh: `进口收货位 ${before.demand} → ${after.demand}`,
                })
              : pick({
                  en: `Empties ${before.empties} → ${after.empties} · Export cargo ${before.supply} → ${after.supply}`,
                  vi: `Vỏ rỗng ${before.empties} → ${after.empties} · Hàng xuất ${before.supply} → ${after.supply}`,
                  ko: `공컨테이너 ${before.empties} → ${after.empties} · 수출 화물 ${before.supply} → ${after.supply}`,
                  zh: `空箱 ${before.empties} → ${after.empties} · 出口货 ${before.supply} → ${after.supply}`,
                })}</span>
              : <span>{operation === 'import'
                ? pick({
                    en: 'Berth already has maximum import trucks.',
                    vi: 'Bến đã đủ xe nhận hàng nhập.',
                    ko: '부두에 수입 인수 트럭이 이미 가득 찼습니다.',
                    zh: '港口进口提货卡车已满。',
                  })
                : before.empties === 0
                  ? pick({
                      en: 'Berth needs an empty container to stuff export cargo.',
                      vi: 'Bến cần một vỏ rỗng để đóng hàng xuất.',
                      ko: '수출 화물을 적입할 공컨테이너가 부두에 필요합니다.',
                      zh: '港口需要一个空箱才能装箱出口。',
                    })
                  : pick({
                      en: 'Berth export cargo yard is full.',
                      vi: 'Bến đã đầy hàng xuất.',
                      ko: '부두의 수출 화물 야드가 가득 찼습니다.',
                      zh: '港口出口货堆场已满。',
                    })}</span>}
          {choice && <button type="button" data-truck-call={operation} disabled={busy} onClick={() => submit(choice.action)}>
            {operation === 'export'
              ? pick({ en: 'Call export truck early', vi: 'Gọi sớm xe chở hàng xuất', ko: '수출 트럭 조기 호출', zh: '提前调出口货车' })
              : pick({ en: 'Call import truck early', vi: 'Gọi sớm xe nhận hàng nhập', ko: '수입 트럭 조기 호출', zh: '提前调进口提货车' })}
          </button>}
        </div>;
      })}
    </div>
  </details>;
}
