import { Component, createRef, useId, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight, Award, Container, CalendarDays, MapPin, Ship, Truck, X } from 'lucide-react';
import { BOARD_TILES, isFinalLogisticsRound, type CargoKind, type GameState } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { freightMarketRows, type MarketFilter, type MarketSort } from './freightMarketRows.js';
import { marketPlanRates, marketRowsByRate, type MarketPlanService } from './marketPlanRates.js';
import { getWatchRates, getWatchTurn, type WatchPlan, type WatchService } from './watchPlan.js';
import { portGuide } from './ports/portGuide.js';
import { TruckTimetable } from './TruckTimetable.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizePlayerName } from './PlayerSidebar.js';
import './freight-market-board.css';

type Service = CargoKind | 'reefer';
type PlanSort = MarketSort | 'baseRate';
const serviceLabelsVi: Record<Service, string> = { laden: 'Hàng xuất', empty: 'Vỏ rỗng', reefer: 'Hàng lạnh' };
const serviceLabelsEn: Record<Service, string> = { laden: 'Export Cargo', empty: 'Empty Container', reefer: 'Reefer' };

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

const filtersVi: { key: MarketFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' }, { key: 'export', label: 'Có hàng xuất' },
  { key: 'surplus', label: 'Dư vỏ rỗng' }, { key: 'shortage', label: 'Thiếu vỏ rỗng' },
  { key: 'import', label: 'Có xe nhận' },
];
const filtersEn: { key: MarketFilter; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'export', label: 'Has Export' },
  { key: 'surplus', label: 'Empty Surplus' }, { key: 'shortage', label: 'Needs Empties' },
  { key: 'import', label: 'Import Trucks' },
];
const number = new Intl.NumberFormat('vi-VN');
const columnsVi = [
  { key: 'supply', label: 'Xe hàng xuất' }, { key: 'surplus', label: 'Vỏ dư' },
  { key: 'shortage', label: 'Thiếu vỏ' }, { key: 'demand', label: 'Xe nhận trống' },
] as const;
const columnsEn = [
  { key: 'supply', label: 'Export' }, { key: 'surplus', label: 'Surplus' },
  { key: 'shortage', label: 'Needed' }, { key: 'demand', label: 'Import' },
] as const;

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
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const serviceLabels = isVi ? serviceLabelsVi : serviceLabelsEn;
  const filters = isVi ? filtersVi : filtersEn;
  const columns = isVi ? columnsVi : columnsEn;
  const heading = useId(), sortId = useId(), watchGroup = useId();
  const [showSchedule, setShowSchedule] = useState(false);
  const hasSchedule = !!gameState.logistics?.earlyTruckAvailable && !gameState.winnerId && !isFinalLogisticsRound(gameState);
  const timetableOpen = hasSchedule && showSchedule;
  const [filter, setFilter] = useState<MarketFilter>('all');
  const captain = gameState.players.find(p => p.id === myPlayerId) ?? gameState.players[gameState.activePlayerIndex];
  const berth = captain && portGuide[BOARD_TILES[captain.position]?.code];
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

  return <BoardDialog onClose={onClose} labelledBy={heading}>
    <MarketContent focusScope={`${sessionKey}:${sameSession}`}>
      <header className="market-board-heading">
        <div><h2 id={heading}>{isVi ? 'Thị trường cảng' : 'Port Market'}</h2>
          {berth && <p><MapPin aria-hidden="true" />{isVi
            ? <>Khoảng cách từ {captain.id === myPlayerId ? 'tàu của bạn' : `tàu của ${captain.name}`} tại <strong>{berth.name}</strong></>
            : <>Distances from {captain.id === myPlayerId ? 'your vessel' : `${localizePlayerName(captain.name, false)}'s vessel`} at <strong>{berth.nameEn}</strong></>}</p>}</div>
        <button type="button" className="chart-dialog-close" aria-label={isVi ? 'Đóng thị trường cảng' : 'Close Port Market'} onClick={onClose}><X aria-hidden="true" /></button>
      </header>
      {hasSchedule && <div className="market-view-picker" role="group" aria-label={isVi ? 'Chế độ thị trường cảng' : 'Port market view'}>
        <button type="button" aria-pressed={!timetableOpen} onClick={() => setShowSchedule(false)}>{isVi ? 'Tồn bến hiện tại' : 'Current Berth Stock'}</button>
        <button type="button" data-market-truck-schedule aria-pressed={timetableOpen} onClick={() => setShowSchedule(true)}>
          <CalendarDays size={15} aria-hidden="true" />{isVi ? `Lịch xe vòng ${gameState.turnCount + 1}` : `Round ${gameState.turnCount + 1} Trucks`}
        </button>
      </div>}
      {!sameSession && (session.mode !== 'inspect' || mode !== 'inspect') && <div className="market-watch-handoff" data-watch-notice>
        <span role="status">{active
          ? (session.mode === 'watch'
            ? (isVi ? 'Đã đến lượt bạn. Đã hết thời gian lưu kế hoạch cho lượt này.' : 'It is now your turn. Watch-plan window closed.')
            : (isVi ? 'Đã đến lượt bạn điều độ tàu.' : 'It is now your turn to dispatch.'))
          : mode === 'watch'
            ? (isVi ? 'Lượt điều độ đã đổi. Bạn có thể lập kế hoạch cho lượt tới.' : 'Turn changed. You can plan for your next turn.')
            : (isVi ? 'Không còn lượt tới để lưu kế hoạch.' : 'No upcoming turn to plan for.')}</span>
        {mode !== 'inspect' && <button type="button" data-watch-handoff onClick={enterCurrentMarket}>
          {active ? (isVi ? 'Xem lựa chọn trong lượt' : 'View Turn Options') : (isVi ? 'Lập kế hoạch lượt tới' : 'Plan Next Turn')}
        </button>}
      </div>}
      {timetableOpen ? <TruckTimetable state={gameState} viewerId={myPlayerId} inspect={inspect} /> : <>
      {watching && <section className="market-watch" data-market-watch={watchRound} aria-label={isVi ? 'Kế hoạch lượt tới' : 'Next-turn plan'}>
        <div className="market-watch-head"><h3>{isVi ? 'Kế hoạch lượt tới' : 'Next-Turn Plan'}</h3><span>{isVi ? `Vòng ${watchRound}` : `Round ${watchRound}`}</span></div>
        <p>{isVi
          ? <>Chỉ bạn thấy kế hoạch. Cước cơ bản tính từ <strong>{priceOrigin && (portGuide[priceOrigin.code]?.name ?? priceOrigin.name)}</strong>. Lưu kế hoạch không giữ hàng hoặc chỗ nhận.</>
          : <>Private plan. Base rates calculated from <strong>{priceOrigin && (portGuide[priceOrigin.code]?.nameEn ?? priceOrigin.name)}</strong>. Saving does not reserve cargo.</>}</p>
        {captain.cargo ? <strong data-watch-service="redirect" className="market-watch-cod">
          {isVi ? 'Đổi cảng dỡ' : 'Divert cargo'} · {serviceLabels[cargoService]}
        </strong> : <fieldset className="market-watch-services">
          <legend className="sr-only">{isVi ? 'Loại lô hàng dự kiến' : 'Planned cargo type'}</legend>
          {(['laden', 'empty', 'reefer'] as const).filter(kind => kind !== 'reefer' || gameState.logistics?.reeferSlots).map(kind =>
            <label key={kind}><input type="radio" name={watchGroup} value={kind} checked={watchType === kind}
              data-watch-service={kind} onChange={() => setWatchService(kind)} /><span>{serviceLabels[kind]}</span></label>)}
        </fieldset>}
        {!hasPlans && <p className="market-watch-empty">{isVi ? 'Không có đích phù hợp trong danh sách này.' : 'No eligible destinations in this filter.'}</p>}
      </section>}
      <div className="market-board-toolbar">
        <div className="market-board-filters" role="group" aria-label={isVi ? 'Lọc theo nhu cầu tại cảng' : 'Filter ports by demand'}>
          {filters.map(({ key, label }) => <button type="button" key={key} data-market-filter={key}
            aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
        </div>
        <label htmlFor={sortId} className="market-board-sort">{isVi ? 'Sắp xếp' : 'Sort'}
          <select id={sortId} data-market-sort value={effectiveSort} onChange={event => setSort(event.target.value as PlanSort)}>
            <option value="opportunity">{isVi ? 'Theo cơ hội' : 'By Opportunity'}</option><option value="distance">{isVi ? 'Gần tàu nhất' : 'Nearest First'}</option>
            {hasRateSort && <option value="baseRate">{isVi ? 'Cước cơ bản cao nhất' : 'Highest Base Rate'}</option>}
          </select>
        </label>
      </div>
      <div className="market-board-context">
        <strong role="status">{rows.length} {isVi ? 'cảng' : 'ports'}</strong>
        {effectiveSort === 'opportunity' && <span>{filter !== 'all'
          ? (isVi ? 'Số lượng lớn nhất xếp trước.' : 'Highest volume listed first.')
          : captain?.cargo
            ? (isVi ? 'Ưu tiên đích vận đơn, hợp đồng và bến còn chỗ nhận hàng.' : 'Prioritizes booked destination, contracts, and open receivers.')
            : (isVi ? 'Ưu tiên hợp đồng, sau đó đến bến có nhiều hàng xuất hoặc vỏ dư.' : 'Prioritizes contracts, then berths with export supply or empty surplus.')}</span>}
        {canPlan && <span className="market-plan-context" data-market-service={cargoService}>
          <strong>{serviceLabels[cargoService]}</strong>
          {hasPlans
            ? (planType === 'redirect'
              ? (isVi ? ' · So cước cơ bản rồi chọn đích đổi vận đơn.' : ' · Compare base rates and pick a diversion port.')
              : (isVi ? ' · So cước cơ bản rồi chọn đích đặt chỗ.' : ' · Compare base rates and pick a booking port.'))
            : (isVi ? ' · Chưa có đích phù hợp trong danh sách này.' : ' · No matching destinations in this view.')}
        </span>}
      </div>
      {rows.length ? <div className="market-board-list" tabIndex={0} role="region" aria-label={isVi ? 'So sánh các cảng' : 'Compare ports'}>
        <table><thead><tr>
          <th scope="col">{isVi ? 'Cảng' : 'Port'}</th>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}
          <th scope="col" className="market-distance">{isVi ? 'Hải lý' : 'Dist (nm)'}</th>{hasActivity && <th scope="col" className="market-activity-header">{isVi ? 'Hàng đặt tại bến' : 'Berth Activity'}</th>}
          {hasPlans && <th scope="col" className="market-plan-heading">{isVi ? 'Cước cơ bản' : 'Base Rate'}</th>}
        </tr></thead>
        <tbody>{rows.map(row => {
          const rate = baseRates.get(row.tileId);
          const savedHere = watching && saved?.service === watchType && saved.tileId === row.tileId;
          const pg = portGuide[row.code];
          const rowName = isVi ? row.name : (pg?.nameEn ?? row.name);
          const rowCountry = isVi ? row.country : (pg?.countryEn ?? row.country);
          return <tr key={row.tileId} data-market-row={row.tileId} data-market-current={row.current || undefined}>
            <th scope="row" className="market-port-cell">
              <button type="button" data-market-port={row.tileId} aria-label={isVi ? `Xem cảng ${rowName}, ${rowCountry}` : `Inspect ${rowName}, ${rowCountry}`} onClick={() => inspect(row.tileId)}>
                <span className="market-port-title">{rowName}<ArrowUpRight aria-hidden="true" /></span>
                <span className="market-port-location">{row.code} · {rowCountry}</span>
              </button>
              {(row.current || row.booked) && <span className="market-row-mark"><Ship aria-hidden="true" />{row.current ? (isVi ? 'Đang neo' : 'Docked') : ''}{row.current && row.booked ? ' · ' : ''}{row.booked ? (isVi ? 'Đích vận đơn' : 'Booked') : ''}</span>}
            </th>
            {columns.map(column => <td key={column.key} className="market-quantity" data-zero={row[column.key] === 0 || undefined}>
              <span className="market-mobile-label" aria-hidden="true">{column.label}</span>{row[column.key]}</td>)}
            <td className="market-distance"><span className="market-mobile-label" aria-hidden="true">{isVi ? 'Hải lý' : 'nm'}</span>
              {row.distanceNm === null ? '—' : (isVi ? number.format(row.distanceNm) : row.distanceNm.toLocaleString('en-US'))}</td>
            {hasActivity && <td className="market-activity" data-empty={!row.award && !row.incoming.length && row.ownTruckThrough === undefined || undefined}>
              {row.ownTruckThrough !== undefined && <div className="market-award" data-market-held-truck><Truck aria-hidden="true" />
                <span>{isVi
                  ? `${captain.id === myPlayerId ? 'Xe của bạn' : `Xe của ${captain.name}`} · giữ đến hết vòng ${row.ownTruckThrough}`
                  : `${captain.id === myPlayerId ? 'Your truck' : `${localizePlayerName(captain.name, false)}'s truck`} · held through R${row.ownTruckThrough}`}</span></div>}
              {row.award && <div className="market-award"><Award aria-hidden="true" /><span>{isVi
                ? `${row.award.own ? 'Hợp đồng của bạn' : `Hợp đồng · ${row.award.name}`} · ${row.award.kind === 'empty' ? 'vỏ rỗng' : 'hàng xuất'} +$${row.award.amount}M`
                : `${row.award.own ? 'Your contract' : `Contract · ${localizePlayerName(row.award.name, false)}`} · ${row.award.kind === 'empty' ? 'empty' : 'export'} +$${row.award.amount}M`}</span></div>}
              {row.incoming.map((shipment, index) => <div className="market-inbound" key={index}>{shipment.kind === 'empty'
                ? <Container aria-hidden="true" /> : <Truck aria-hidden="true" />}<span>{localizePlayerName(shipment.captain, isVi)} · {isVi
                  ? (shipment.refrigerated ? 'hàng lạnh' : shipment.kind === 'empty' ? 'vỏ rỗng' : 'hàng xuất')
                  : (shipment.refrigerated ? 'reefer' : shipment.kind === 'empty' ? 'empty' : 'export')}
                  {shipment.heldThrough !== undefined && <strong data-market-held-truck>{isVi ? ` · xe giữ đến hết vòng ${shipment.heldThrough}` : ` · truck held R${shipment.heldThrough}`}</strong>}</span></div>)}
              {!row.award && !row.incoming.length && row.ownTruckThrough === undefined && <span aria-label={isVi ? 'Chưa có lô đặt tại bến' : 'No berth activity'}>—</span>}
            </td>}
            {hasPlans && <td className="market-plan-cell" data-empty={rate === undefined || undefined}>
              {rate !== undefined && watching && <button type="button" className="market-plan-button" data-watch-save={row.tileId}
                data-watch-saved={savedHere || undefined}
                aria-label={isVi ? `${savedHere ? 'Đã lưu' : 'Lưu'} kế hoạch ${watchType === 'redirect' ? 'đổi cảng dỡ' : serviceLabels[watchType]} đi ${rowName}, cước cơ bản $${rate}M` : `${savedHere ? 'Saved' : 'Save'} plan to ${rowName}, base rate $${rate}M`}
                onClick={() => onSaveWatchPlan?.(watchType, row.tileId)}>
                <span>{savedHere ? (isVi ? 'Đã lưu' : 'Saved') : (isVi ? 'Lưu đích' : 'Save')}</span><strong>${rate}M</strong>
              </button>}
              {rate !== undefined && canPlan && <button type="button" className="market-plan-button" data-market-plan={row.tileId}
                aria-label={isVi ? `Chọn đích ${rowName}, cước cơ bản $${rate}M` : `Select ${rowName}, base rate $${rate}M`}
                onClick={() => onPlanPort?.(row.tileId, planType)}>
                <span>{isVi ? 'Chọn đích' : 'Select'}</span><strong>${rate}M</strong>
              </button>}
            </td>}
          </tr>;
        })}</tbody></table>
      </div> : <p className="market-board-empty">{isVi ? 'Hiện chưa có cảng đáp ứng bộ lọc này.' : 'No ports match this filter.'}</p>}
      </>}
    </MarketContent>
  </BoardDialog>;
}
