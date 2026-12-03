import { useState } from 'react';
import { ArrowUpRight, Container, Truck } from 'lucide-react';
import { getPortTruckSchedule, type GameState, type PortTruckSchedule, type TruckOperation } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeTileName } from '../i18n/helpers.js';
import { pickText, type Language } from '../i18n/translations.js';
import { freightMarketRows } from './freightMarketRows.js';
import './truck-timetable.css';

function getOperationName(operation: TruckOperation, lang: Language) {
  return operation === 'export'
    ? pickText(lang, { en: 'Export stuffing', vi: 'Đóng hàng xuất', ko: '수출 적입', zh: '出口装箱' })
    : pickText(lang, { en: 'Import pickup truck', vi: 'Xe nhận hàng nhập', ko: '수입 인수 트럭', zh: '进口提货卡车' });
}

function formatDistance(value: number, lang: Language) {
  const locale = lang === 'vi' ? 'vi-VN' : lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'en-US';
  return new Intl.NumberFormat(locale).format(value);
}

export function ScheduledOperations({ schedule }: { schedule: PortTruckSchedule }) {
  const { lang, pick } = useI18n();
  return <ul className="scheduled-operations">
    {!!schedule.returningImportTrucks && <li data-released-appointments={schedule.returningImportTrucks}>
      <Truck size={15} aria-hidden="true" /><span>{pick({
        en: `${schedule.returningImportTrucks} expiring reservation${schedule.returningImportTrucks === 1 ? '' : 's'}`,
        vi: `${schedule.returningImportTrucks} xe hết hạn giữ chỗ`,
        ko: `예약 만료 트럭 ${schedule.returningImportTrucks}대`,
        zh: `${schedule.returningImportTrucks} 辆预约即将到期`,
      })}
        <small>{pick({
          en: 'Returns to public queue if undelivered',
          vi: 'Trở lại hàng xe công cộng nếu chưa giao hàng',
          ko: '미인도 시 공용 대기열로 복귀',
          zh: '若未交付将返回公共队列',
        })}</small></span>
    </li>}
    {schedule.operations.map(entry => {
      const exporting = entry.operation === 'export';
      const status = entry.consumed
        ? pick({ en: 'Called early', vi: 'Đã gọi sớm', ko: '조기 호출됨', zh: '已提前调派' })
        : entry.available ? undefined
          : exporting
            ? (schedule.before.empties
              ? pick({ en: 'Export yard full', vi: 'Bãi hàng xuất đầy', ko: '수출 야드 만석', zh: '出口堆场已满' })
              : pick({ en: 'Awaiting empty box', vi: 'Chờ vỏ rỗng', ko: '공컨테이너 대기', zh: '等待空箱' }))
            : pick({ en: 'Truck queue full', vi: 'Đã đủ xe chờ', ko: '대기 트럭 충분', zh: '待命卡车已满' });
      const Icon = exporting ? Container : Truck;
      return <li key={entry.operation} data-scheduled-operation={entry.operation} data-consumed={entry.consumed || undefined}>
        <Icon size={15} aria-hidden="true" />
        <span>{getOperationName(entry.operation, lang)}{status && <small>{status}</small>}</span>
      </li>;
    })}
  </ul>;
}

function StockChange({ before, after }: { before: number; after: number }) {
  const { pick } = useI18n();
  return before === after ? <span>{after}</span> : <span className="truck-stock-change">
    <span>{before}</span><span aria-label={pick({ en: 'to', vi: 'thành', ko: '변경 후', zh: '变为' })}>→</span><strong>{after}</strong>
  </span>;
}

interface TimetableProps {
  state: GameState;
  viewerId: string | null;
  inspect: (tileId: number) => void;
}

export function TruckTimetable({ state, viewerId, inspect }: TimetableProps) {
  const { lang, pick } = useI18n();
  const [filter, setFilter] = useState<TruckOperation | 'all'>('all');
  const round = state.turnCount + 1;
  const scheduled = freightMarketRows(state, viewerId, 'all', 'distance').flatMap(port => {
    const schedule = getPortTruckSchedule(state, port.tileId);
    return schedule && (schedule.operations.some(entry => filter === 'all' || entry.operation === filter) ||
      (filter !== 'export' && !!schedule.returningImportTrucks))
      ? [{ port, schedule }] : [];
  });
  return <>
    <div className="market-board-toolbar">
      <div className="market-board-filters" role="group" aria-label={pick({ en: 'Filter truck schedule', vi: 'Lọc lịch xe', ko: '트럭 일정 필터', zh: '筛选卡车排班' })}>
        {(['all', 'export', 'import'] as const).map(type => <button type="button" key={type}
          data-truck-schedule-filter={type} aria-pressed={filter === type} onClick={() => setFilter(type)}>
          {type === 'all' ? pick({ en: 'All', vi: 'Tất cả', ko: '전체', zh: '全部' }) : getOperationName(type, lang)}
        </button>)}
      </div>
      <span className="truck-schedule-count" role="status">{pick({
        en: `${scheduled.length} ${scheduled.length === 1 ? 'port' : 'ports'} · nearest first`,
        vi: `${scheduled.length} cảng · gần tàu trước`,
        ko: `${scheduled.length}개 항구 · 가까운 순`,
        zh: `${scheduled.length} 个港口 · 由近及远`,
      })}</span>
    </div>
    <p className="truck-schedule-note">{pick({
      en: `Each captain may call one scheduled truck early at their current port per game. Figures show current stock and projected stock at the start of round ${round}, assuming no further loading or unloading.`,
      vi: `Mỗi thuyền trưởng được gọi sớm một chuyến xe tại bến đang neo trong cả ván. Số liệu cho biết tồn bến hiện tại và dự kiến đầu vòng ${round}, nếu chưa ai xếp hay dỡ thêm hàng.`,
      ko: `각 선장은 게임당 한 번 현재 정박 항구에서 예정된 트럭을 조기 호출할 수 있습니다. 수치는 추가 선적·하역이 없을 때의 현재 재고와 ${round}라운드 시작 시 예상 재고입니다.`,
      zh: `每位船长每局可在当前停靠港口提前调派一次排班卡车。数据展示当前库存以及无新增装卸情况下第 ${round} 轮开始时的预计库存。`,
    })}</p>
    {scheduled.length ? <div className="truck-timetable-scroll" role="region" aria-label={pick({
      en: `Round ${round} truck schedule`,
      vi: `Lịch xe vòng ${round}`,
      ko: `${round}라운드 트럭 일정`,
      zh: `第 ${round} 轮卡车排班`,
    })} tabIndex={0}>
      <table className="truck-timetable">
        <thead><tr>
          <th scope="col">{pick({ en: 'Port', vi: 'Cảng', ko: '항구', zh: '港口' })}</th>
          <th scope="col">{pick({ en: 'Truck schedule', vi: 'Lịch xe', ko: '트럭 일정', zh: '卡车排班' })}</th>
          <th scope="col">{pick({ en: 'Export', vi: 'Hàng xuất', ko: '수출 화물', zh: '出口货' })}</th>
          <th scope="col">{pick({ en: 'Pickup', vi: 'Xe nhận', ko: '인수 트럭', zh: '提货车' })}</th>
          <th scope="col">{pick({ en: 'Yard empties', vi: 'Vỏ tại bãi', ko: '야드 공컨테이너', zh: '堆场空箱' })}</th>
        </tr></thead>
        <tbody>{scheduled.map(({ port, schedule }) => {
          const portName = localizeTileName(port.tileId, lang);
          return <tr key={port.tileId} data-truck-schedule-port={port.tileId}>
            <th scope="row"><button type="button" className="truck-timetable-port" onClick={() => inspect(port.tileId)}
              aria-label={pick({ en: `Inspect ${portName}`, vi: `Xem cảng ${portName}`, ko: `${portName} 항구 보기`, zh: `查看${portName}港口` })}>
              <strong>{portName}<ArrowUpRight size={13} aria-hidden="true" /></strong>
              <small>{port.code} · {port.current
                ? pick({ en: 'At berth', vi: 'Đang neo', ko: '정박 중', zh: '停靠中' })
                : port.distanceNm === null ? '—' : `${formatDistance(port.distanceNm, lang)} ${pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' })}`}</small>
            </button></th>
            <td><ScheduledOperations schedule={schedule} /></td>
            {(['supply', 'demand', 'empties'] as const).map(key => <td key={key} data-truck-stock={key}>
              <StockChange before={schedule.before[key]} after={schedule.projected[key]} />
            </td>)}
          </tr>;
        })}</tbody>
      </table>
    </div> : <p className="market-board-empty">{pick({
      en: `No trucks match this filter in round ${round}.`,
      vi: `Chưa có xe theo bộ lọc này ở vòng ${round}.`,
      ko: `${round}라운드에 이 필터와 일치하는 트럭이 없습니다.`,
      zh: `第 ${round} 轮暂无符合此筛选条件的卡车。`,
    })}</p>}
  </>;
}
