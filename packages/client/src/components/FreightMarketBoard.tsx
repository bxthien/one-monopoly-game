import { Component, createRef, useId, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight, Award, Container, CalendarDays, MapPin, Ship, Truck, X } from 'lucide-react';
import { BOARD_TILES, isFinalLogisticsRound, type CargoKind, type GameState } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { freightMarketRows, type MarketFilter, type MarketSort } from './freightMarketRows.js';
import { marketPlanRates, marketRowsByRate, type MarketPlanService } from './marketPlanRates.js';
import { getWatchRates, getWatchTurn, type WatchPlan, type WatchService } from './watchPlan.js';
import { localizePort, portGuide } from './ports/portGuide.js';
import { TruckTimetable } from './TruckTimetable.js';
import { useI18n } from '../i18n/I18nContext.js';
import { type Language } from '../i18n/translations.js';
import { localizeBotName } from '../i18n/helpers.js';
import './freight-market-board.css';

type Service = CargoKind | 'reefer';
type PlanSort = MarketSort | 'baseRate';
const serviceLabelsByLang: Record<Language, Record<Service, string>> = {
  vi: { laden: 'Hàng xuất', empty: 'Vỏ rỗng', reefer: 'Hàng lạnh' },
  en: { laden: 'Export Cargo', empty: 'Empty Container', reefer: 'Reefer' },
  ko: { laden: '수출 화물', empty: '공컨테이너', reefer: '냉동 화물' },
  zh: { laden: '出口货', empty: '空箱', reefer: '冷箱' },
};

interface Props {
  gameState: GameState;
  myPlayerId: string | null;
  onClose: () => void;
  onSelectPort: (tileId: number) => void;
  service?: Service;
  onPlanPort?: (tileId: number, service: MarketPlanService) => void;
  onSaveWatchPlan?: (service: WatchService, tileId: number) => void;
  savedWatchPlan?: WatchPlan | null;
}

const filtersByLang: Record<Language, { key: MarketFilter; label: string }[]> = {
  vi: [
    { key: 'all', label: 'Tất cả' }, { key: 'export', label: 'Có hàng xuất' },
    { key: 'surplus', label: 'Dư vỏ rỗng' }, { key: 'shortage', label: 'Thiếu vỏ rỗng' },
    { key: 'import', label: 'Có xe nhận' },
  ],
  en: [
    { key: 'all', label: 'All' }, { key: 'export', label: 'Has Export' },
    { key: 'surplus', label: 'Empty Surplus' }, { key: 'shortage', label: 'Needs Empties' },
    { key: 'import', label: 'Import Trucks' },
  ],
  ko: [
    { key: 'all', label: '전체' }, { key: 'export', label: '수출 화물 있음' },
    { key: 'surplus', label: '공컨 여유' }, { key: 'shortage', label: '공컨 부족' },
    { key: 'import', label: '수입 트럭 있음' },
  ],
  zh: [
    { key: 'all', label: '全部' }, { key: 'export', label: '有出口货' },
    { key: 'surplus', label: '空箱盈余' }, { key: 'shortage', label: '缺空箱' },
    { key: 'import', label: '有提货车' },
  ],
};
const number = new Intl.NumberFormat('vi-VN');
const columnsByLang: Record<Language, readonly { key: 'supply' | 'surplus' | 'shortage' | 'demand'; label: string }[]> = {
  vi: [
    { key: 'supply', label: 'Xe hàng xuất' }, { key: 'surplus', label: 'Vỏ dư' },
    { key: 'shortage', label: 'Thiếu vỏ' }, { key: 'demand', label: 'Xe nhận trống' },
  ],
  en: [
    { key: 'supply', label: 'Export' }, { key: 'surplus', label: 'Surplus' },
    { key: 'shortage', label: 'Needed' }, { key: 'demand', label: 'Import' },
  ],
  ko: [
    { key: 'supply', label: '수출' }, { key: 'surplus', label: '여유 공컨' },
    { key: 'shortage', label: '부족 공컨' }, { key: 'demand', label: '수입 트럭' },
  ],
  zh: [
    { key: 'supply', label: '出口' }, { key: 'surplus', label: '盈余空箱' },
    { key: 'shortage', label: '缺少空箱' }, { key: 'demand', label: '提货车' },
  ],
};

interface MarketContentProps { focusScope: string; children: ReactNode }

class MarketContent extends Component<MarketContentProps> {
  private readonly section = createRef<HTMLElement>();

  // Capture the real focus before React removes or reorders rows during a turn handoff.
  getSnapshotBeforeUpdate(previous: MarketContentProps) {
    const focused = document.activeElement;
    return previous.focusScope !== this.props.focusScope && focused instanceof HTMLElement && this.section.current?.contains(focused)
      ? focused : null;
  }

  componentDidUpdate(_props: MarketContentProps, _state: unknown, previousFocus: HTMLElement | null) {
    const market = this.section.current;
    const dialog = market?.closest('dialog');
    if (!previousFocus || !market || !dialog?.open) return;
    const focused = document.activeElement;
    if (focused !== document.body && focused !== dialog) return;
    const target = market.contains(previousFocus) ? previousFocus
      : market.querySelector<HTMLElement>('[data-watch-handoff]') ?? market.querySelector('h2');
    if (target?.tagName === 'H2') target.tabIndex = -1;
    target?.focus({ preventScroll: true });
  }

  render() {
    return <section ref={this.section} className="freight-market-board">{this.props.children}</section>;
  }
}

export function FreightMarketBoard({ gameState, myPlayerId, onClose, onSelectPort, service = 'laden', onPlanPort, onSaveWatchPlan, savedWatchPlan }: Props) {
  const { lang, pick } = useI18n();
  const serviceLabels = serviceLabelsByLang[lang];
  const filters = filtersByLang[lang];
  const columns = columnsByLang[lang];
  const heading = useId(), sortId = useId(), watchGroup = useId();
  const [showSchedule, setShowSchedule] = useState(false);
  const hasSchedule = !!gameState.logistics?.earlyTruckAvailable && !gameState.winnerId && !isFinalLogisticsRound(gameState);
  const timetableOpen = hasSchedule && showSchedule;
  const [filter, setFilter] = useState<MarketFilter>('all');
  const captain = gameState.players.find(p => p.id === myPlayerId) ?? gameState.players[gameState.activePlayerIndex];
  const berth = captain && portGuide[BOARD_TILES[captain.position]?.code];
  const berthName = berth ? localizePort(berth, lang).name : '';
  const active = !!onPlanPort && !!myPlayerId && !gameState.winnerId && gameState.players[gameState.activePlayerIndex]?.id === myPlayerId;
  const watchRound = onSaveWatchPlan && myPlayerId ? getWatchTurn(gameState, myPlayerId) : null;
  const mode = active ? 'active' : watchRound !== null ? 'watch' : 'inspect';
  const sessionKey = [gameState.roomId, myPlayerId, mode, active ? gameState.turnCount : watchRound].join('/');
  const [session, setSession] = useState({ key: sessionKey, mode });
  const [sort, setSort] = useState<PlanSort>(mode === 'watch' ? 'baseRate' : 'opportunity');
  const saved = savedWatchPlan?.roomId === gameState.roomId && savedWatchPlan.playerId === myPlayerId &&
    savedWatchPlan.turnRound === watchRound ? savedWatchPlan : null;
  const initialService = saved && saved.service !== 'redirect' ? saved.service : 'laden';
  const [watchService, setWatchService] = useState<Service>(initialService);
  // A live handoff must never change a private save button into a captain's booking control.
  const sameSession = session.key === sessionKey;
  const watching = sameSession && mode === 'watch';
  const canPlan = sameSession && active;
  const planType = captain?.cargo ? 'redirect' : service;
  const cargoService = captain?.cargo
    ? captain.cargo.reeferDueRound !== undefined ? 'reefer' : captain.cargo.kind
    : service;
  const watchType: WatchService = captain?.cargo ? 'redirect' : watchService === 'reefer' && !gameState.logistics?.reeferSlots ? 'laden' : watchService;
  const priceOrigin = captain && BOARD_TILES[captain.cargo?.originTileId ?? captain.position];
  const priceOriginName = priceOrigin ? (portGuide[priceOrigin.code] ? localizePort(portGuide[priceOrigin.code], lang).name : priceOrigin.name) : '';
  const baseRates = useMemo(() => {
    if (myPlayerId && watching) return getWatchRates(gameState, myPlayerId, watchType);
    if (myPlayerId && canPlan) return marketPlanRates(gameState, myPlayerId, planType);
    return new Map<number, number>();
  }, [myPlayerId, watching, gameState, watchType, canPlan, planType]);
  const hasRateSort = watching || baseRates.size > 0;
  const effectiveSort = sort === 'baseRate' && !hasRateSort ? 'opportunity' : sort;
  const rows = useMemo(() => effectiveSort === 'baseRate'
    ? marketRowsByRate(gameState, myPlayerId, filter, baseRates)
    : freightMarketRows(gameState, myPlayerId, filter, effectiveSort),
  [effectiveSort, gameState, myPlayerId, filter, baseRates]);
  const hasPlans = rows.some(row => baseRates.has(row.tileId));
  const hasActivity = rows.some(row => row.incoming.length || row.award || row.ownTruckThrough !== undefined);
  function inspect(tileId: number) {
    onClose();
    onSelectPort(tileId);
  }
  function enterCurrentMarket() {
    setSession({ key: sessionKey, mode });
    setSort(mode === 'watch' ? 'baseRate' : 'opportunity');
    setWatchService(initialService);
    setShowSchedule(false);
  }
  const captainName = captain ? localizeBotName(captain.name, lang) : '';

  return <BoardDialog onClose={onClose} labelledBy={heading}>
    <MarketContent focusScope={`${sessionKey}:${sameSession}`}>
      <header className="market-board-heading">
        <div><h2 id={heading}>{pick({ en: 'Port Market', vi: 'Thị trường cảng', ko: '항만 시장', zh: '港口市场' })}</h2>
          {berth && <p><MapPin aria-hidden="true" />
            {captain.id === myPlayerId
              ? pick({
                  en: <>Distances from your vessel at <strong>{berthName}</strong></>,
                  vi: <>Khoảng cách từ tàu của bạn tại <strong>{berthName}</strong></>,
                  ko: <><strong>{berthName}</strong> 정박 중인 내 선박 기준 거리</>,
                  zh: <>距你停泊在 <strong>{berthName}</strong> 的船只距离</>,
                })
              : pick({
                  en: <>Distances from {captainName}'s vessel at <strong>{berthName}</strong></>,
                  vi: <>Khoảng cách từ tàu của {captainName} tại <strong>{berthName}</strong></>,
                  ko: <><strong>{berthName}</strong> 정박 중인 {captainName} 선박 기준 거리</>,
                  zh: <>距 {captainName} 停泊在 <strong>{berthName}</strong> 的船只距离</>,
                })}
          </p>}</div>
        <button type="button" className="chart-dialog-close" aria-label={pick({ en: 'Close Port Market', vi: 'Đóng thị trường cảng', ko: '항만 시장 닫기', zh: '关闭港口市场' })} onClick={onClose}><X aria-hidden="true" /></button>
      </header>
      {hasSchedule && <div className="market-view-picker" role="group" aria-label={pick({ en: 'Port market view', vi: 'Chế độ thị trường cảng', ko: '항만 시장 보기', zh: '港口市场视图' })}>
        <button type="button" aria-pressed={!timetableOpen} onClick={() => setShowSchedule(false)}>{pick({ en: 'Current Berth Stock', vi: 'Tồn bến hiện tại', ko: '현재 선석 현황', zh: '当前泊位库存' })}</button>
        <button type="button" data-market-truck-schedule aria-pressed={timetableOpen} onClick={() => setShowSchedule(true)}>
          <CalendarDays size={15} aria-hidden="true" />
          {pick({
            en: `Round ${gameState.turnCount + 1} Trucks`,
            vi: `Lịch xe vòng ${gameState.turnCount + 1}`,
            ko: `${gameState.turnCount + 1}라운드 트럭 일정`,
            zh: `第 ${gameState.turnCount + 1} 回合卡车`,
          })}
        </button>
      </div>}
      {!sameSession && (session.mode !== 'inspect' || mode !== 'inspect') && <div className="market-watch-handoff" data-watch-notice>
        <span role="status">{active
          ? (session.mode === 'watch'
            ? pick({ en: 'It is now your turn. Watch-plan window closed.', vi: 'Đã đến lượt bạn. Đã hết thời gian lưu kế hoạch cho lượt này.', ko: '내 턴이 시작되어 사전 계획 저장이 마감되었습니다.', zh: '现在轮到你的回合，预排计划窗口已关闭。' })
            : pick({ en: 'It is now your turn to dispatch.', vi: 'Đã đến lượt bạn điều độ tàu.', ko: '이제 선박을 배선할 차례입니다.', zh: '现在轮到你调度船只。' }))
          : mode === 'watch'
            ? pick({ en: 'Turn changed. You can plan for your next turn.', vi: 'Lượt điều độ đã đổi. Bạn có thể lập kế hoạch cho lượt tới.', ko: '턴이 변경되었습니다. 다음 턴 계획을 세울 수 있습니다.', zh: '回合已切换，你可以规划下一回合。' })
            : pick({ en: 'No upcoming turn to plan for.', vi: 'Không còn lượt tới để lưu kế hoạch.', ko: '계획할 다음 턴이 없습니다.', zh: '已无后续回合可规划。' })}</span>
        {mode !== 'inspect' && <button type="button" data-watch-handoff onClick={enterCurrentMarket}>
          {active
            ? pick({ en: 'View Turn Options', vi: 'Xem lựa chọn trong lượt', ko: '턴 옵션 보기', zh: '查看本回合选项' })
            : pick({ en: 'Plan Next Turn', vi: 'Lập kế hoạch lượt tới', ko: '다음 턴 계획', zh: '规划下一回合' })}
        </button>}
      </div>}
      {timetableOpen ? <TruckTimetable state={gameState} viewerId={myPlayerId} inspect={inspect} /> : <>
      {watching && <section className="market-watch" data-market-watch={watchRound} aria-label={pick({ en: 'Next-turn plan', vi: 'Kế hoạch lượt tới', ko: '다음 턴 계획', zh: '下回合计划' })}>
        <div className="market-watch-head"><h3>{pick({ en: 'Next-Turn Plan', vi: 'Kế hoạch lượt tới', ko: '다음 턴 계획', zh: '下回合计划' })}</h3><span>{pick({ en: `Round ${watchRound}`, vi: `Vòng ${watchRound}`, ko: `${watchRound}라운드`, zh: `第 ${watchRound} 回合` })}</span></div>
        <p>
          {pick({
            en: <>Private plan. Base rates calculated from <strong>{priceOriginName}</strong>. Saving does not reserve cargo.</>,
            vi: <>Chỉ bạn thấy kế hoạch. Cước cơ bản tính từ <strong>{priceOriginName}</strong>. Lưu kế hoạch không giữ hàng hoặc chỗ nhận.</>,
            ko: <>비공개 계획입니다. 기본 운임은 <strong>{priceOriginName}</strong> 기준이며 저장해도 화물이 예약되지 않습니다.</>,
            zh: <>仅你可见的计划。基础运费按 <strong>{priceOriginName}</strong> 计算，保存不会锁定货物或泊位。</>,
          })}
        </p>
        {captain.cargo ? <strong data-watch-service="redirect" className="market-watch-cod">
          {pick({ en: 'Divert cargo', vi: 'Đổi cảng dỡ', ko: '목적항 변경', zh: '改港卸货' })} · {serviceLabels[cargoService]}
        </strong> : <fieldset className="market-watch-services">
          <legend className="sr-only">{pick({ en: 'Planned cargo type', vi: 'Loại lô hàng dự kiến', ko: '예정 화물 유형', zh: '计划货物类型' })}</legend>
          {(['laden', 'empty', 'reefer'] as const).filter(kind => kind !== 'reefer' || gameState.logistics?.reeferSlots).map(kind =>
            <label key={kind}><input type="radio" name={watchGroup} value={kind} checked={watchType === kind}
              data-watch-service={kind} onChange={() => setWatchService(kind)} /><span>{serviceLabels[kind]}</span></label>)}
        </fieldset>}
        {!hasPlans && <p className="market-watch-empty">{pick({ en: 'No eligible destinations in this filter.', vi: 'Không có đích phù hợp trong danh sách này.', ko: '이 필터에 해당하는 목적항이 없습니다.', zh: '当前筛选下无合适目的港。' })}</p>}
      </section>}
      <div className="market-board-toolbar">
        <div className="market-board-filters" role="group" aria-label={pick({ en: 'Filter ports by demand', vi: 'Lọc theo nhu cầu tại cảng', ko: '항만 수요별 필터', zh: '按港口需求筛选' })}>
          {filters.map(({ key, label }) => <button type="button" key={key} data-market-filter={key}
            aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
        </div>
        <label htmlFor={sortId} className="market-board-sort">{pick({ en: 'Sort', vi: 'Sắp xếp', ko: '정렬', zh: '排序' })}
          <select id={sortId} data-market-sort value={effectiveSort} onChange={event => setSort(event.target.value as PlanSort)}>
            <option value="opportunity">{pick({ en: 'By Opportunity', vi: 'Theo cơ hội', ko: '기회순', zh: '按商机' })}</option>
            <option value="distance">{pick({ en: 'Nearest First', vi: 'Gần tàu nhất', ko: '가까운 순', zh: '距离最近' })}</option>
            {hasRateSort && <option value="baseRate">{pick({ en: 'Highest Base Rate', vi: 'Cước cơ bản cao nhất', ko: '기본 운임 높은 순', zh: '基础运费最高' })}</option>}
          </select>
        </label>
      </div>
      <div className="market-board-context">
        <strong role="status">{rows.length} {pick({ en: 'ports', vi: 'cảng', ko: '항구', zh: '座港口' })}</strong>
        {effectiveSort === 'opportunity' && <span>{filter !== 'all'
          ? pick({ en: 'Highest volume listed first.', vi: 'Số lượng lớn nhất xếp trước.', ko: '물량이 많은 항구부터 표시됩니다.', zh: '按数量从高到低排列。' })
          : captain?.cargo
            ? pick({ en: 'Prioritizes booked destination, contracts, and open receivers.', vi: 'Ưu tiên đích vận đơn, hợp đồng và bến còn chỗ nhận hàng.', ko: '예약 목적항, 계약 및 여유 하역장을 우선합니다.', zh: '优先显示已订目的港、合同港与空闲接收泊位。' })
            : pick({ en: 'Prioritizes contracts, then berths with export supply or empty surplus.', vi: 'Ưu tiên hợp đồng, sau đó đến bến có nhiều hàng xuất hoặc vỏ dư.', ko: '계약을 우선하며 수출 화물이나 여유 공컨이 많은 선석을 표시합니다.', zh: '优先显示合同港，其次是出口货或空箱充裕的泊位。' })}</span>}
        {canPlan && <span className="market-plan-context" data-market-service={cargoService}>
          <strong>{serviceLabels[cargoService]}</strong>
          {hasPlans
            ? (planType === 'redirect'
              ? pick({ en: ' · Compare base rates and pick a diversion port.', vi: ' · So cước cơ bản rồi chọn đích đổi vận đơn.', ko: ' · 기본 운임을 비교해 변경할 목적항을 선택하세요.', zh: ' · 对比基础运费后选择改港目的港。' })
              : pick({ en: ' · Compare base rates and pick a booking port.', vi: ' · So cước cơ bản rồi chọn đích đặt chỗ.', ko: ' · 기본 운임을 비교해 예약할 목적항을 선택하세요.', zh: ' · 对比基础运费后选择订舱目的港。' }))
            : pick({ en: ' · No matching destinations in this view.', vi: ' · Chưa có đích phù hợp trong danh sách này.', ko: ' · 이 목록에 적합한 목적항이 없습니다.', zh: ' · 当前列表中暂无合适目的港。' })}
        </span>}
      </div>
      {rows.length ? <div className="market-board-list" tabIndex={0} role="region" aria-label={pick({ en: 'Compare ports', vi: 'So sánh các cảng', ko: '항구 비교', zh: '港口比较' })}>
        <table><thead><tr>
          <th scope="col">{pick({ en: 'Port', vi: 'Cảng', ko: '항구', zh: '港口' })}</th>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}
          <th scope="col" className="market-distance">{pick({ en: 'Dist (nm)', vi: 'Hải lý', ko: '거리 (해리)', zh: '航距 (海里)' })}</th>
          {hasActivity && <th scope="col" className="market-activity-header">{pick({ en: 'Berth Activity', vi: 'Hàng đặt tại bến', ko: '선석 활동', zh: '泊位动态' })}</th>}
          {hasPlans && <th scope="col" className="market-plan-heading">{pick({ en: 'Base Rate', vi: 'Cước cơ bản', ko: '기본 운임', zh: '基础运费' })}</th>}
        </tr></thead>
        <tbody>{rows.map(row => {
          const rate = baseRates.get(row.tileId);
          const savedHere = watching && saved?.service === watchType && saved.tileId === row.tileId;
          const pg = portGuide[row.code];
          const loc = pg ? localizePort(pg, lang) : { name: row.name, country: row.country };
          const rowName = loc.name;
          const rowCountry = loc.country;
          return <tr key={row.tileId} data-market-row={row.tileId} data-market-current={row.current || undefined}>
            <th scope="row" className="market-port-cell">
              <button type="button" data-market-port={row.tileId}
                aria-label={pick({ en: `Inspect ${rowName}, ${rowCountry}`, vi: `Xem cảng ${rowName}, ${rowCountry}`, ko: `${rowName}, ${rowCountry} 보기`, zh: `查看 ${rowName}（${rowCountry}）` })}
                onClick={() => inspect(row.tileId)}>
                <span className="market-port-title">{rowName}<ArrowUpRight aria-hidden="true" /></span>
                <span className="market-port-location">{row.code} · {rowCountry}</span>
              </button>
              {(row.current || row.booked) && <span className="market-row-mark"><Ship aria-hidden="true" />
                {row.current ? pick({ en: 'Docked', vi: 'Đang neo', ko: '정박 중', zh: '已停靠' }) : ''}
                {row.current && row.booked ? ' · ' : ''}
                {row.booked ? pick({ en: 'Booked', vi: 'Đích vận đơn', ko: '운송장 목적항', zh: '运单目的港' }) : ''}
              </span>}
            </th>
            {columns.map(column => <td key={column.key} className="market-quantity" data-zero={row[column.key] === 0 || undefined}>
              <span className="market-mobile-label" aria-hidden="true">{column.label}</span>{row[column.key]}</td>)}
            <td className="market-distance"><span className="market-mobile-label" aria-hidden="true">{pick({ en: 'nm', vi: 'Hải lý', ko: '해리', zh: '海里' })}</span>
              {row.distanceNm === null ? '—' : (lang === 'vi' ? number.format(row.distanceNm) : row.distanceNm.toLocaleString('en-US'))}</td>
            {hasActivity && <td className="market-activity" data-empty={!row.award && !row.incoming.length && row.ownTruckThrough === undefined || undefined}>
              {row.ownTruckThrough !== undefined && <div className="market-award" data-market-held-truck><Truck aria-hidden="true" />
                <span>{captain.id === myPlayerId
                  ? pick({
                      en: `Your truck · held through R${row.ownTruckThrough}`,
                      vi: `Xe của bạn · giữ đến hết vòng ${row.ownTruckThrough}`,
                      ko: `내 트럭 · ${row.ownTruckThrough}R까지 예약`,
                      zh: `你的卡车 · 预留至第 ${row.ownTruckThrough} 回合`,
                    })
                  : pick({
                      en: `${captainName}'s truck · held through R${row.ownTruckThrough}`,
                      vi: `Xe của ${captainName} · giữ đến hết vòng ${row.ownTruckThrough}`,
                      ko: `${captainName} 트럭 · ${row.ownTruckThrough}R까지 예약`,
                      zh: `${captainName} 的卡车 · 预留至第 ${row.ownTruckThrough} 回合`,
                    })}</span></div>}
              {row.award && <div className="market-award"><Award aria-hidden="true" /><span>
                {row.award.own
                  ? pick({ en: 'Your contract', vi: 'Hợp đồng của bạn', ko: '내 계약', zh: '你的合同' })
                  : pick({
                      en: `Contract · ${localizeBotName(row.award.name, lang)}`,
                      vi: `Hợp đồng · ${localizeBotName(row.award.name, lang)}`,
                      ko: `계약 · ${localizeBotName(row.award.name, lang)}`,
                      zh: `合同 · ${localizeBotName(row.award.name, lang)}`,
                    })}
                {' · '}
                {row.award.kind === 'empty'
                  ? pick({ en: 'empty', vi: 'vỏ rỗng', ko: '공컨', zh: '空箱' })
                  : pick({ en: 'export', vi: 'hàng xuất', ko: '수출', zh: '出口货' })}
                {' '}+${row.award.amount}M
              </span></div>}
              {row.incoming.map((shipment, index) => <div className="market-inbound" key={index}>{shipment.kind === 'empty'
                ? <Container aria-hidden="true" /> : <Truck aria-hidden="true" />}<span>{localizeBotName(shipment.captain, lang)} · {shipment.refrigerated
                  ? pick({ en: 'reefer', vi: 'hàng lạnh', ko: '냉동', zh: '冷箱' })
                  : shipment.kind === 'empty'
                    ? pick({ en: 'empty', vi: 'vỏ rỗng', ko: '공컨', zh: '空箱' })
                    : pick({ en: 'export', vi: 'hàng xuất', ko: '수출', zh: '出口货' })}
                  {shipment.heldThrough !== undefined && <strong data-market-held-truck>
                    {pick({
                      en: ` · truck held R${shipment.heldThrough}`,
                      vi: ` · xe giữ đến hết vòng ${shipment.heldThrough}`,
                      ko: ` · 트럭 ${shipment.heldThrough}R 예약`,
                      zh: ` · 卡车预留至 R${shipment.heldThrough}`,
                    })}
                  </strong>}</span></div>)}
              {!row.award && !row.incoming.length && row.ownTruckThrough === undefined && <span aria-label={pick({ en: 'No berth activity', vi: 'Chưa có lô đặt tại bến', ko: '선석 활동 없음', zh: '暂无泊位动态' })}>—</span>}
            </td>}
            {hasPlans && <td className="market-plan-cell" data-empty={rate === undefined || undefined}>
              {rate !== undefined && watching && <button type="button" className="market-plan-button" data-watch-save={row.tileId}
                data-watch-saved={savedHere || undefined}
                aria-label={savedHere
                  ? pick({ en: `Saved plan to ${rowName}, base rate $${rate}M`, vi: `Đã lưu kế hoạch đi ${rowName}, cước cơ bản $${rate}M`, ko: `${rowName} 계획 저장됨, 기본 운임 $${rate}M`, zh: `已保存前往 ${rowName} 的计划，基础运费 $${rate}M` })
                  : pick({ en: `Save plan to ${rowName}, base rate $${rate}M`, vi: `Lưu kế hoạch đi ${rowName}, cước cơ bản $${rate}M`, ko: `${rowName} 계획 저장, 기본 운임 $${rate}M`, zh: `保存前往 ${rowName} 的计划，基础运费 $${rate}M` })}
                onClick={() => onSaveWatchPlan?.(watchType, row.tileId)}>
                <span>{savedHere ? pick({ en: 'Saved', vi: 'Đã lưu', ko: '저장됨', zh: '已保存' }) : pick({ en: 'Save', vi: 'Lưu đích', ko: '저장', zh: '保存' })}</span><strong>${rate}M</strong>
              </button>}
              {rate !== undefined && canPlan && <button type="button" className="market-plan-button" data-market-plan={row.tileId}
                aria-label={pick({ en: `Select ${rowName}, base rate $${rate}M`, vi: `Chọn đích ${rowName}, cước cơ bản $${rate}M`, ko: `${rowName} 선택, 기본 운임 $${rate}M`, zh: `选择 ${rowName}，基础运费 $${rate}M` })}
                onClick={() => onPlanPort?.(row.tileId, planType)}>
                <span>{pick({ en: 'Select', vi: 'Chọn đích', ko: '선택', zh: '选择' })}</span><strong>${rate}M</strong>
              </button>}
            </td>}
          </tr>;
        })}</tbody></table>
      </div> : <p className="market-board-empty">{pick({ en: 'No ports match this filter.', vi: 'Hiện chưa có cảng đáp ứng bộ lọc này.', ko: '이 필터에 일치하는 항구가 없습니다.', zh: '当前筛选条件下没有匹配的港口。' })}</p>}
      </>}
    </MarketContent>
  </BoardDialog>;
}
