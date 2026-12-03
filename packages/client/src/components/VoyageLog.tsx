import { useEffect, useId, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, RotateCcw, X } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { BOARD_TILES, getVoyagePayment, type GameState, type VoyageLogEntry } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { localizePort, portGuide } from './ports/portGuide.js';
import { voyageRoute } from './ports/voyageRoute.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName } from '../i18n/helpers.js';
import './voyage-log.css';

const number = new Intl.NumberFormat('vi-VN');
const money = (amount: number) => `$${number.format(amount)}M`;
const guide = (id: number) => portGuide[BOARD_TILES[id].code];
const cargoName = (entry: VoyageLogEntry, lang: Language) =>
  entry.kind === 'empty'
    ? pickText(lang, { en: 'Empty Container', vi: 'Container rỗng', ko: '공컨테이너', zh: '空箱' })
    : entry.reeferBonus !== undefined
      ? pickText(lang, { en: 'Reefer Cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷箱货物' })
      : pickText(lang, { en: 'Dry Cargo', vi: 'Hàng khô', ko: '일반 화물', zh: '干货' });

type ChartRoute = 'delivered' | 'original';

function VoyageMap({ entry, view }: { entry: VoyageLogEntry; view: ChartRoute }) {
  const { lang, pick } = useI18n();
  const original = view === 'original' ? entry.destinationAmendment : undefined;
  const from = guide(entry.originTileId), to = guide(original?.firstDestinationTileId ?? entry.destinationTileId);
  const fromLoc = localizePort(from, lang), toLoc = localizePort(to, lang);
  const distance = original?.originalQuote.distanceNm ?? entry.distanceNm;
  const formattedDist = lang === 'vi' ? number.format(distance) : distance.toLocaleString('en-US');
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
  const nmUnit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });

  return <figure className="voyage-map">
    <svg viewBox="0 0 480 224" role="img"
      aria-label={original
        ? pick({
            en: `Original planned route from ${fromLoc.name} to ${toLoc.name}, ${formattedDist} ${nmUnit}`,
            vi: `Tuyến dự kiến ban đầu từ ${fromLoc.name} đến ${toLoc.name}, ${formattedDist} ${nmUnit}`,
            ko: `${fromLoc.name}에서 ${toLoc.name}까지 최초 예정 항로, ${formattedDist} ${nmUnit}`,
            zh: `原计划航线：${fromLoc.name} 至 ${toLoc.name}，${formattedDist} ${nmUnit}`,
          })
        : pick({
            en: `Cargo route from ${fromLoc.name} to ${toLoc.name}, ${formattedDist} ${nmUnit}`,
            vi: `Tuyến hàng từ ${fromLoc.name} đến ${toLoc.name}, ${formattedDist} ${nmUnit}`,
            ko: `${fromLoc.name}에서 ${toLoc.name}까지 화물 항로, ${formattedDist} ${nmUnit}`,
            zh: `货运航线：${fromLoc.name} 至 ${toLoc.name}，${formattedDist} ${nmUnit}`,
          })}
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
        {original
          ? pick({ en: 'Original planned route', vi: 'Tuyến dự kiến', ko: '최초 예정 항로', zh: '原计划航线' })
          : pick({ en: 'Illustrated route from load to discharge port', vi: 'Tuyến minh họa từ cảng xếp đến cảng dỡ', ko: '선적항에서 하역항까지 예시 항로', zh: '装货港至卸货港示意航线' })}
        {' · '}{toLoc.name}{toLoc.country !== toLoc.name && `, ${toLoc.country}`}
      </span>
      : <span>{pick({ en: 'Illustrated route from load to discharge port.', vi: 'Tuyến minh họa từ cảng xếp đến cảng dỡ.', ko: '선적항에서 하역항까지 예시 항로.', zh: '装货港至卸货港示意航线。' })}</span>}
      {!staticMap && <button type="button" data-voyage-replay onClick={() => setPlay(n => n + 1)}>
        <RotateCcw size={13} aria-hidden="true" /> {pick({ en: 'Replay', vi: 'Phát lại', ko: '다시 재생', zh: '重放' })}</button>}
    </figcaption>
  </figure>;
}

function AmendmentSummary({ entry, view, onView }: {
  entry: VoyageLogEntry; view: ChartRoute; onView: (view: ChartRoute) => void;
}) {
  const { lang, pick } = useI18n();
  const id = useId();
  const amendment = entry.destinationAmendment;
  if (!amendment) return null;
  const delivered = localizePort(guide(entry.destinationTileId), lang);
  const original = localizePort(guide(amendment.firstDestinationTileId), lang);
  const originalQuote = amendment.originalQuote;
  const nmUnit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  const freight = (distance: number, reward: number) => `${lang === 'vi' ? number.format(distance) : distance.toLocaleString('en-US')} ${nmUnit} · ${money(reward)}`;

  if (entry.destinationTileId === amendment.firstDestinationTileId) {
    const sameQuote = entry.distanceNm === originalQuote.distanceNm && entry.baseFreight === originalQuote.reward;
    return <div className="voyage-amendment voyage-amendment-return" data-amendment-summary>
      <strong>
        {pick({
          en: `Diverted ${amendment.count} time(s) and delivered at ${delivered.name}, the original destination.`,
          vi: `Đã đổi đích ${amendment.count} lần và giao tại ${delivered.name}, cảng dỡ trước lần đổi đầu tiên được ghi.`,
          ko: `${amendment.count}회 목적항 변경 후 최초 목적항인 ${delivered.name}에 배송했습니다.`,
          zh: `经过 ${amendment.count} 次改港后最终仍在原目的港 ${delivered.name} 交付。`,
        })}
      </strong>
      <p>
        {sameQuote
          ? pick({ en: 'Base freight (before diversion & at delivery)', vi: 'Cước cơ bản trước khi đổi và khi giao', ko: '변경 전 및 배송 시 기본 운임', zh: '改港前与交付时基础运费' })
          : pick({ en: 'Base freight before diversion', vi: 'Cước cơ bản trước khi đổi', ko: '변경 전 기본 운임', zh: '改港前基础运费' })}
        {' · '}{freight(originalQuote.distanceNm, originalQuote.reward)}
      </p>
      {!sameQuote && <p>{pick({ en: 'Base freight at delivery', vi: 'Cước cơ bản khi giao', ko: '배송 시 기본 운임', zh: '交付时基础运费' })} · {freight(entry.distanceNm, entry.baseFreight)}</p>}
    </div>;
  }

  const options = [
    { route: 'delivered', label: pick({ en: 'Delivered Port', vi: 'Cảng đã giao', ko: '실제 하역항', zh: '实际交付港' }), port: delivered, distance: entry.distanceNm, amount: entry.baseFreight },
    { route: 'original', label: pick({ en: 'Original Destination', vi: 'Đích trước khi đổi', ko: '변경 전 목적항', zh: '改港前目的港' }), port: original, distance: originalQuote.distanceNm, amount: originalQuote.reward },
  ] as const;
  return <div className="voyage-amendment" data-amendment-summary>
    <div className="voyage-amendment-heading">
      <strong>{pick({ en: `Diverted ${amendment.count} time(s)`, vi: `Đã đổi đích ${amendment.count} lần`, ko: `목적항 ${amendment.count}회 변경`, zh: `改港 ${amendment.count} 次` })}</strong>
      <span>{pick({ en: 'Distance · Base Freight', vi: 'Hải lý · Cước cơ bản', ko: '해리 · 기본 운임', zh: '海里 · 基础运费' })}</span>
    </div>
    <div className="voyage-amendment-routes" role="group" aria-label={pick({ en: 'Select route to view on chart', vi: 'Chọn tuyến để xem trên hải đồ', ko: '해도에서 볼 항로 선택', zh: '选择要在海图上查看的航线' })}>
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

function Fare({ entry, lang }: { entry: VoyageLogEntry; lang: Language }) {
  return <dl className="voyage-fare">
    <div data-voyage-fare="base"><dt>{pickText(lang, { en: 'Base Freight', vi: 'Cước cơ bản', ko: '기본 운임', zh: '基础运费' })}</dt><dd>{money(entry.baseFreight)}</dd></div>
    {entry.reeferBonus !== undefined && <div data-voyage-fare="reefer"><dt>
      {entry.reeferBonus
        ? pickText(lang, { en: 'Reefer Bonus', vi: 'Phụ phí lạnh', ko: '냉동 보너스', zh: '冷箱奖励' })
        : pickText(lang, { en: 'Reefer · Missed', vi: 'Phụ phí lạnh · trễ hạn', ko: '냉동 · 기한 초과', zh: '冷箱 · 逾期' })}
    </dt>
      <dd>{money(entry.reeferBonus)}</dd></div>}
    {entry.tenderBonus !== undefined && <div data-voyage-fare="tender"><dt>{pickText(lang, { en: 'Contract Bonus', vi: 'Thưởng hợp đồng', ko: '계약 보너스', zh: '合同奖励' })}</dt><dd>{money(entry.tenderBonus)}</dd></div>}
    {entry.backhaulBonus !== undefined && <div data-voyage-fare="backhaul"><dt>{pickText(lang, { en: 'Backhaul Bonus', vi: 'Thưởng chiều về', ko: '복화물 보너스', zh: '回程奖励' })}</dt><dd>{money(entry.backhaulBonus)}</dd></div>}
    <div data-voyage-fare="total"><dt>{pickText(lang, { en: 'Total Earned', vi: 'Tổng đã nhận', ko: '총 수익', zh: '总收入' })}</dt><dd>{money(getVoyagePayment(entry))}</dd></div>
  </dl>;
}

function VoyageDetail({ entry, lang }: { entry: VoyageLogEntry; lang: Language }) {
  const [view, setView] = useState<ChartRoute>('delivered');
  const original = view === 'original' ? entry.destinationAmendment : undefined;
  const destination = localizePort(guide(original?.firstDestinationTileId ?? entry.destinationTileId), lang);
  const originGuide = localizePort(guide(entry.originTileId), lang);
  const deliveredPort = localizePort(guide(entry.destinationTileId), lang);
  const nmUnit = pickText(lang, { en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  return <article className="voyage-selected" aria-label={pickText(lang, { en: 'Selected Voyage', vi: 'Chuyến đang xem', ko: '선택한 항차', zh: '当前查看的航次' })}>
    <div className="voyage-log-meta">{pickText(lang, { en: `Round ${entry.round}`, vi: `Vòng ${entry.round}`, ko: `${entry.round}라운드`, zh: `第 ${entry.round} 回合` })} <span>·</span> {cargoName(entry, lang)}</div>
    <h3>{originGuide.name} <ArrowRight aria-label={pickText(lang, { en: 'to', vi: 'đến', ko: '→', zh: '至' })} /> {destination.name}</h3>
    {entry.destinationAmendment ? <AmendmentSummary entry={entry} view={view} onView={setView} />
      : <p className="voyage-distance">{`${lang === 'vi' ? number.format(entry.distanceNm) : entry.distanceNm.toLocaleString('en-US')} ${nmUnit}`}</p>}
    <VoyageMap key={view} entry={entry} view={view} />
    {entry.streetTurn && <p className="voyage-distance" data-voyage-street-turn>
      {pickText(lang, {
        en: `Street-turn created +1 export lot at ${deliveredPort.name}.`,
        vi: `Vỏ nhập được chuyển thẳng đến nhà xuất khẩu, tạo 1 lô hàng tại ${deliveredPort.name}.`,
        ko: `스트리트 턴으로 ${deliveredPort.name}에 수출 +1로트가 생성되었습니다.`,
        zh: `通过原地回用在 ${deliveredPort.name} 新增 1 批出口货。`,
      })}
    </p>}
    {entry.destinationAmendment && <h4 className="voyage-payment-heading">
      {pickText(lang, {
        en: `Settled at ${deliveredPort.name}`,
        vi: `Đã thanh toán tại ${deliveredPort.name}`,
        ko: `${deliveredPort.name}에서 정산 완료`,
        zh: `已在 ${deliveredPort.name} 结算`,
      })}
    </h4>}
    <Fare entry={entry} lang={lang} />
  </article>;
}

interface Props { gameState: GameState; myPlayerId: string | null; onClose: () => void }

export function VoyageLog({ gameState, myPlayerId, onClose }: Props) {
  const { lang, pick } = useI18n();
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
        <h2 className="chart-dialog-title" id={titleId}>{pick({ en: 'Voyage Log', vi: 'Nhật ký hành trình', ko: '항해 기록', zh: '航行日志' })}</h2>
        <button type="button" onClick={onClose} aria-label={pick({ en: 'Close Voyage Log', vi: 'Đóng nhật ký hành trình', ko: '항해 기록 닫기', zh: '关闭航行日志' })} className="chart-dialog-close"><X /></button>
      </header>
      <div className="voyage-log-toolbar">
        <label>{pick({ en: 'Captain', vi: 'Thuyền trưởng', ko: '선장', zh: '船长' })} <select value={captain} data-voyage-captain
          onChange={e => { setCaptain(e.target.value); setSelected(null); }}>
          {gameState.players.map(p => <option key={p.id} value={p.id}>
            {localizeBotName(p.name, lang)}{p.id === myPlayerId ? pick({ en: ' (you)', vi: ' (bạn)', ko: ' (나)', zh: '（你）' }) : ''}
          </option>)}
        </select></label>
        <dl className="voyage-summary">
          <div><dt>{pick({ en: 'Logged Voyages', vi: 'Chuyến đã ghi', ko: '기록된 항차', zh: '已记录航次' })}</dt><dd>{entries.length}</dd></div>
          <div><dt>{pick({ en: 'Nautical Miles', vi: 'Hải lý', ko: '해리', zh: '海里' })}</dt><dd>{lang === 'vi' ? number.format(miles) : miles.toLocaleString('en-US')}</dd></div>
          <div><dt>{pick({ en: 'Total Earned', vi: 'Tổng đã ghi', ko: '총 수익', zh: '总收入' })}</dt><dd>{money(total)}</dd></div>
        </dl>
      </div>
      {active ? <div className="voyage-log-content">
        <VoyageDetail key={`${active.playerId}:${active.bookingId}`} entry={active} lang={lang} />
        <section className="voyage-entries" aria-label={pick({ en: 'Completed Voyages', vi: 'Các chuyến đã giao', ko: '완료된 항차', zh: '已完成航次' })}>
          <h3>{pick({ en: 'Completed Voyages', vi: 'Các chuyến đã giao', ko: '완료된 항차', zh: '已完成航次' })}</h3>
          <ol>{entries.map(entry => <li key={entry.bookingId}><button type="button" data-voyage-booking={entry.bookingId}
            aria-pressed={active.bookingId === entry.bookingId} onClick={() => setSelected(entry.bookingId)}>
            <span>{pick({ en: `Round ${entry.round}`, vi: `Vòng ${entry.round}`, ko: `${entry.round}라운드`, zh: `第 ${entry.round} 回合` })} · {cargoName(entry, lang)}</span>
            <strong>{guide(entry.originTileId).code} → {guide(entry.destinationTileId).code}</strong>
            <small>{money(getVoyagePayment(entry))}</small>
          </button></li>)}</ol>
        </section>
      </div> : <div className="voyage-empty"><BookOpen aria-hidden="true" />
        <p>{pick({ en: 'No completed voyages recorded for this captain yet.', vi: 'Chưa có chuyến giao nào được ghi cho thuyền trưởng này.', ko: '이 선장의 완료된 항해 기록이 아직 없습니다.', zh: '该船长暂无已记录的完成航次。' })}</p></div>}
      {incomplete && <p className="voyage-partial">{pick({ en: 'Earlier deliveries do not have detailed receipts.', vi: 'Các chuyến giao trước khi có nhật ký chưa có biên nhận chi tiết.', ko: '이전 배송 건에는 상세 영수증이 없습니다.', zh: '早期交付记录不包含详细回执。' })}</p>}
    </section>
  </BoardDialog>;
}
