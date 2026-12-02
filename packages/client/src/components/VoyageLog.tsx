import { useEffect, useId, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, RotateCcw, X } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { BOARD_TILES, getVoyagePayment, type GameState, type VoyageLogEntry } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { portGuide } from './ports/portGuide.js';
import { voyageRoute } from './ports/voyageRoute.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizePlayerName } from './PlayerSidebar.js';
import './voyage-log.css';

const number = new Intl.NumberFormat('vi-VN');
const money = (amount: number) => `$${number.format(amount)}M`;
const guide = (id: number) => portGuide[BOARD_TILES[id].code];
const cargoName = (entry: VoyageLogEntry, isVi: boolean) =>
  isVi
    ? (entry.kind === 'empty' ? 'Container rỗng' : entry.reeferBonus !== undefined ? 'Hàng lạnh' : 'Hàng khô')
    : (entry.kind === 'empty' ? 'Empty Container' : entry.reeferBonus !== undefined ? 'Reefer Cargo' : 'Dry Cargo');

type ChartRoute = 'delivered' | 'original';

function VoyageMap({ entry, view }: { entry: VoyageLogEntry; view: ChartRoute }) {
  const original = view === 'original' ? entry.destinationAmendment : undefined;
  const from = guide(entry.originTileId), to = guide(original?.firstDestinationTileId ?? entry.destinationTileId);
  const distance = original?.originalQuote.distanceNm ?? entry.distanceNm;
  const route = useMemo(() => voyageRoute(from, to), [from, to]);
  const [play, setPlay] = useState(0);
  const reduceMotion = useReducedMotion();
  const pattern = useId();
  const staticMap = !!original || !!reduceMotion;
  const [progress, setProgress] = useState(staticMap ? 1 : 0);
  useEffect(() => {
    if (staticMap) { setProgress(1); return; }
    let start: number | undefined;
    setProgress(0);
    let frame: number;
    const advance = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / 2100);
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(advance);
    };
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [play, staticMap]);

  const first = route.points[0], last = route.points[route.points.length - 1];
  const step = progress * (route.points.length - 1);
  const i = Math.floor(step), next = route.points[Math.min(i + 1, route.points.length - 1)];
  const here = route.points[i];
  const x = here.x + (next.x - here.x) * (step - i);
  const y = here.y + (next.y - here.y) * (step - i);
  const gridSpacing = [1, 5, 15, 30].find(degrees => degrees * route.scale >= 42) ?? 30;

  return <figure className="voyage-map">
    <svg viewBox="0 0 480 224" role="img" aria-label={`${original ? 'Tuyến dự kiến ban đầu' : 'Tuyến hàng'} từ ${from.name} đến ${to.name}, ${number.format(distance)} hải lý`}
      data-voyage-route={entry.bookingId} data-chart-route={view} data-voyage-progress={progress.toFixed(3)}>
      <defs><pattern id={pattern} width={gridSpacing} height={gridSpacing} patternUnits="userSpaceOnUse">
        <path d={`M${gridSpacing} 0H0V${gridSpacing}`} fill="none" stroke="#719891" strokeWidth={.65 / route.scale} />
      </pattern></defs>
      <g transform={`translate(${route.left} ${route.top}) scale(${route.scale})`}>
        {route.mapOffsets.map(offset => <g key={offset} transform={`translate(${offset} 0)`}>
          <image href="/images/world-atlas.svg" width="360" height="180" />
          <rect width="360" height="180" fill={`url(#${pattern})`} opacity=".5" />
        </g>)}
      </g>
      <path d={route.path} fill="none" stroke={original ? '#435b66' : '#5f847c'}
        strokeWidth={original ? 2.2 : 1.6} strokeDasharray={original ? '6 4' : '3 4'} />
      {!original && <path d={route.path} fill="none" stroke="#a2255d" strokeWidth="2.3"
        pathLength="1" strokeDasharray="1" strokeDashoffset={1 - progress} />}
      <circle cx={first.x} cy={first.y} r="4.3" fill="#164b52" stroke="#fff9e7" strokeWidth="1.8" />
      {original ? <rect x={last.x - 4} y={last.y - 4} width="8" height="8"
        transform={`rotate(45 ${last.x} ${last.y})`} fill="#fff9e7" stroke="#435b66" strokeWidth="2" />
        : <><circle cx={last.x} cy={last.y} r="5.3" fill="#fff9e7" stroke="#9e225a" strokeWidth="2" />
          <circle cx={last.x} cy={last.y} r="2" fill="#9e225a" /></>}
      {progress < 1 && <circle cx={x} cy={y} r="3.3" fill="#a2255d" stroke="#fff9e7" strokeWidth="1.2" />}
      {[{ point: first, code: from.code, side: first.x <= last.x ? -1 : 1 },
        { point: last, code: to.code, side: first.x <= last.x ? 1 : -1 }].map(({ point, code, side }) =>
        <text key={code} x={point.x + 8 * side} y={point.y - 7} textAnchor={side < 0 ? 'end' : 'start'}
          className="voyage-port-label">{code}</text>)}
    </svg>
    <figcaption>{entry.destinationAmendment
      ? <span className="voyage-chart-key" data-chart-key={view}>
        {original ? 'Tuyến dự kiến' : 'Tuyến minh họa từ cảng xếp đến cảng dỡ'} · {to.name}{to.country !== to.name && `, ${to.country}`}
      </span>
      : <span>Tuyến minh họa từ cảng xếp đến cảng dỡ.</span>}
      {!staticMap && <button type="button" data-voyage-replay onClick={() => setPlay(n => n + 1)}>
        <RotateCcw size={13} aria-hidden="true" /> Phát lại</button>}
    </figcaption>
  </figure>;
}

function AmendmentSummary({ entry, view, onView }: {
  entry: VoyageLogEntry; view: ChartRoute; onView: (view: ChartRoute) => void;
}) {
  const id = useId();
  const amendment = entry.destinationAmendment;
  if (!amendment) return null;
  const delivered = guide(entry.destinationTileId), original = guide(amendment.firstDestinationTileId);
  const originalQuote = amendment.originalQuote;
  const freight = (distance: number, reward: number) => `${number.format(distance)} hải lý · ${money(reward)}`;

  if (entry.destinationTileId === amendment.firstDestinationTileId) {
    const sameQuote = entry.distanceNm === originalQuote.distanceNm && entry.baseFreight === originalQuote.reward;
    return <div className="voyage-amendment voyage-amendment-return" data-amendment-summary>
      <strong>Đã đổi đích {amendment.count} lần và giao tại {delivered.name}, cảng dỡ trước lần đổi đầu tiên được ghi.</strong>
      <p>{sameQuote ? 'Cước cơ bản trước khi đổi và khi giao' : 'Cước cơ bản trước khi đổi'} · {freight(originalQuote.distanceNm, originalQuote.reward)}</p>
      {!sameQuote && <p>Cước cơ bản khi giao · {freight(entry.distanceNm, entry.baseFreight)}</p>}
    </div>;
  }

  const options = [
    { route: 'delivered', label: 'Cảng đã giao', port: delivered, distance: entry.distanceNm, amount: entry.baseFreight },
    { route: 'original', label: 'Đích trước khi đổi', port: original, distance: originalQuote.distanceNm, amount: originalQuote.reward },
  ] as const;
  return <div className="voyage-amendment" data-amendment-summary>
    <div className="voyage-amendment-heading"><strong>Đã đổi đích {amendment.count} lần</strong><span>Hải lý · Cước cơ bản</span></div>
    <div className="voyage-amendment-routes" role="group" aria-label="Chọn tuyến để xem trên hải đồ">
      {options.map(({ route, label, port, distance, amount }) => <button type="button" key={route}
        data-amendment-route={route} aria-label={label} aria-describedby={`${id}-${route}`}
        aria-pressed={view === route} onClick={() => onView(route)}>
        <span className="voyage-amendment-label">{label}</span>
        <span id={`${id}-${route}`} className="voyage-amendment-quote">
          <strong>{port.name}</strong><span>{freight(distance, amount)}</span>
        </span>
      </button>)}
    </div>
  </div>;
}

function Fare({ entry, isVi }: { entry: VoyageLogEntry; isVi: boolean }) {
  return <dl className="voyage-fare">
    <div data-voyage-fare="base"><dt>{isVi ? 'Cước cơ bản' : 'Base Freight'}</dt><dd>{money(entry.baseFreight)}</dd></div>
    {entry.reeferBonus !== undefined && <div data-voyage-fare="reefer"><dt>{isVi ? (entry.reeferBonus ? 'Phụ phí lạnh' : 'Phụ phí lạnh · trễ hạn') : (entry.reeferBonus ? 'Reefer Bonus' : 'Reefer · Missed')}</dt>
      <dd>{money(entry.reeferBonus)}</dd></div>}
    {entry.tenderBonus !== undefined && <div data-voyage-fare="tender"><dt>{isVi ? 'Thưởng hợp đồng' : 'Contract Bonus'}</dt><dd>{money(entry.tenderBonus)}</dd></div>}
    {entry.backhaulBonus !== undefined && <div data-voyage-fare="backhaul"><dt>{isVi ? 'Thưởng chiều về' : 'Backhaul Bonus'}</dt><dd>{money(entry.backhaulBonus)}</dd></div>}
    <div data-voyage-fare="total"><dt>{isVi ? 'Tổng đã nhận' : 'Total Earned'}</dt><dd>{money(getVoyagePayment(entry))}</dd></div>
  </dl>;
}

function VoyageDetail({ entry, isVi }: { entry: VoyageLogEntry; isVi: boolean }) {
  const [view, setView] = useState<ChartRoute>('delivered');
  const original = view === 'original' ? entry.destinationAmendment : undefined;
  const destination = guide(original?.firstDestinationTileId ?? entry.destinationTileId);
  const originGuide = guide(entry.originTileId);
  return <article className="voyage-selected" aria-label={isVi ? 'Chuyến đang xem' : 'Selected Voyage'}>
    <div className="voyage-log-meta">{isVi ? `Vòng ${entry.round}` : `Round ${entry.round}`} <span>·</span> {cargoName(entry, isVi)}</div>
    <h3>{isVi ? originGuide.name : originGuide.nameEn} <ArrowRight aria-label={isVi ? 'đến' : 'to'} /> {isVi ? destination.name : destination.nameEn}</h3>
    {entry.destinationAmendment ? <AmendmentSummary entry={entry} view={view} onView={setView} />
      : <p className="voyage-distance">{isVi ? `${number.format(entry.distanceNm)} hải lý` : `${entry.distanceNm.toLocaleString('en-US')} nm`}</p>}
    <VoyageMap key={view} entry={entry} view={view} />
    {entry.streetTurn && <p className="voyage-distance" data-voyage-street-turn>{isVi
      ? `Vỏ nhập được chuyển thẳng đến nhà xuất khẩu, tạo 1 lô hàng tại ${guide(entry.destinationTileId).name}.`
      : `Street-turn created +1 export lot at ${guide(entry.destinationTileId).nameEn}.`}</p>}
    {entry.destinationAmendment && <h4 className="voyage-payment-heading">{isVi ? `Đã thanh toán tại ${guide(entry.destinationTileId).name}` : `Settled at ${guide(entry.destinationTileId).nameEn}`}</h4>}
    <Fare entry={entry} isVi={isVi} />
  </article>;
}

interface Props { gameState: GameState; myPlayerId: string | null; onClose: () => void }

export function VoyageLog({ gameState, myPlayerId, onClose }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const titleId = useId();
  const [captain, setCaptain] = useState(myPlayerId ?? gameState.players[0]?.id ?? '');
  const [selected, setSelected] = useState<number | null>(null);
  const log = gameState.logistics?.voyageLog ?? [];
  const entries = log.filter(v => v.playerId === captain).reverse();
  const active = entries.find(v => v.bookingId === selected) ?? entries[0];
  const miles = entries.reduce((sum, v) => sum + v.distanceNm, 0);
  const total = entries.reduce((sum, v) => sum + getVoyagePayment(v), 0);
  const incomplete = (gameState.logistics?.deliveries[captain] ?? 0) > entries.length;
  return <BoardDialog labelledBy={titleId} onClose={onClose}>
    <section className="chart-dialog-sheet voyage-log">
      <header className="voyage-log-heading">
        <h2 className="chart-dialog-title" id={titleId}>{isVi ? 'Nhật ký hành trình' : 'Voyage Log'}</h2>
        <button type="button" onClick={onClose} aria-label={isVi ? 'Đóng nhật ký hành trình' : 'Close Voyage Log'} className="chart-dialog-close"><X /></button>
      </header>
      <div className="voyage-log-toolbar">
        <label>{isVi ? 'Thuyền trưởng' : 'Captain'} <select value={captain} data-voyage-captain
          onChange={e => { setCaptain(e.target.value); setSelected(null); }}>
          {gameState.players.map(p => <option key={p.id} value={p.id}>{localizePlayerName(p.name, isVi)}{p.id === myPlayerId ? (isVi ? ' (bạn)' : ' (you)') : ''}</option>)}
        </select></label>
        <dl className="voyage-summary">
          <div><dt>{isVi ? 'Chuyến đã ghi' : 'Logged Voyages'}</dt><dd>{entries.length}</dd></div>
          <div><dt>{isVi ? 'Hải lý' : 'Nautical Miles'}</dt><dd>{isVi ? number.format(miles) : miles.toLocaleString('en-US')}</dd></div>
          <div><dt>{isVi ? 'Tổng đã ghi' : 'Total Earned'}</dt><dd>{money(total)}</dd></div>
        </dl>
      </div>
      {active ? <div className="voyage-log-content">
        <VoyageDetail key={`${active.playerId}:${active.bookingId}`} entry={active} isVi={isVi} />
        <section className="voyage-entries" aria-label={isVi ? 'Các chuyến đã giao' : 'Completed Voyages'}>
          <h3>{isVi ? 'Các chuyến đã giao' : 'Completed Voyages'}</h3>
          <ol>{entries.map(entry => <li key={entry.bookingId}><button type="button" data-voyage-booking={entry.bookingId}
            aria-pressed={active.bookingId === entry.bookingId} onClick={() => setSelected(entry.bookingId)}>
            <span>{isVi ? `Vòng ${entry.round}` : `Round ${entry.round}`} · {cargoName(entry, isVi)}</span>
            <strong>{guide(entry.originTileId).code} → {guide(entry.destinationTileId).code}</strong>
            <small>{money(getVoyagePayment(entry))}</small>
          </button></li>)}</ol>
        </section>
      </div> : <div className="voyage-empty"><BookOpen aria-hidden="true" />
        <p>{isVi ? 'Chưa có chuyến giao nào được ghi cho thuyền trưởng này.' : 'No completed voyages recorded for this captain yet.'}</p></div>}
      {incomplete && <p className="voyage-partial">{isVi ? 'Các chuyến giao trước khi có nhật ký chưa có biên nhận chi tiết.' : 'Earlier deliveries do not have detailed receipts.'}</p>}
    </section>
  </BoardDialog>;
}
