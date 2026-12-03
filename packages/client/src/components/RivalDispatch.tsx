import { useLayoutEffect, useState } from 'react';
import {
  BOARD_TILES, FREIGHT_RIVALS, getFreightQuote, getVoyagePayment, isFreightRivalStyle,
  type CargoBooking, type DeliveryReceipt, type FreightRivalStyle, type GameEvent, type GameState, type Player,
} from '@one-monopoly/shared';
import type { SubscribeBoard } from '../hooks/useSocket.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName, localizeFreightRival } from '../i18n/helpers.js';
import { localizePort, portGuide } from './ports/portGuide.js';
import './rival-dispatch.css';

type Service = 'laden' | 'empty' | 'reefer';
type Operation = 'berthed' | 'aboard' | 'loaded' | 'sail' | 'feeder' | 'redirected' | 'delivered';
interface Report {
  operation: Operation;
  action: string;
  from?: number;
  to: number;
  service?: Service;
  payment?: number;
}
const serviceName = (service: Service, lang: Language) => {
  if (service === 'empty') return pickText(lang, { en: 'empty container', vi: 'vỏ rỗng', ko: '공컨테이너', zh: '空箱' });
  if (service === 'reefer') return pickText(lang, { en: 'reefer cargo', vi: 'hàng lạnh', ko: '냉동 화물', zh: '冷箱货物' });
  return pickText(lang, { en: 'export cargo', vi: 'hàng xuất', ko: '수출 화물', zh: '出口货物' });
};
const miles = new Intl.NumberFormat('vi-VN');
const serviceOf = (booking: CargoBooking): Service => booking.reeferDueRound !== undefined ? 'reefer' : booking.kind;
const portName = (id: number, lang: Language) => localizePort(portGuide[BOARD_TILES[id].code], lang).name;

function bookingReport(booking: CargoBooking, lang: Language, berth?: number): Report {
  const service = serviceOf(booking);
  const svc = serviceName(service, lang);
  const deadline = booking.reeferDueRound === undefined
    ? ''
    : pickText(lang, {
        en: ` · due Round ${booking.reeferDueRound}`,
        vi: ` · hạn vòng ${booking.reeferDueRound}`,
        ko: ` · ${booking.reeferDueRound}라운드 기한`,
        zh: ` · 第 ${booking.reeferDueRound} 回合截止`,
      });
  return {
    operation: berth === undefined ? 'loaded' : 'aboard', service,
    action: berth === undefined
      ? pickText(lang, { en: `Loaded ${svc}${deadline}`, vi: `Đã xếp ${svc}${deadline}`, ko: `${svc} 선적 완료${deadline}`, zh: `已装载${svc}${deadline}` })
      : pickText(lang, {
          en: `Carrying ${svc} at ${portName(berth, lang)}${deadline}`,
          vi: `Đang chở ${svc} tại ${portName(berth, lang)}${deadline}`,
          ko: `${portName(berth, lang)}에서 ${svc} 적재 중${deadline}`,
          zh: `在 ${portName(berth, lang)} 载有${svc}${deadline}`,
        }),
    from: booking.originTileId, to: booking.destinationTileId,
  };
}

function deliveryReport(delivery: DeliveryReceipt, historical: boolean, lang: Language): Report {
  const service = serviceOf(delivery);
  const svc = serviceName(service, lang);
  const st = delivery.streetTurn
    ? pickText(lang, { en: ' · +1 export lot at berth', vi: ' · thêm 1 lô xuất tại bến', ko: ' · 선석 수출 +1로트', zh: ' · 泊位新增 +1 出口货' })
    : '';
  return {
    operation: 'delivered', service, payment: getVoyagePayment(delivery),
    action: historical
      ? pickText(lang, { en: `Latest delivery · ${svc}${st}`, vi: `Lô đã giao gần nhất · ${svc}${st}`, ko: `최근 배송 · ${svc}${st}`, zh: `最近交付 · ${svc}${st}` })
      : pickText(lang, { en: `Delivered ${svc}${st}`, vi: `Đã giao ${svc}${st}`, ko: `${svc} 배송 완료${st}`, zh: `已交付${svc}${st}` }),
    from: delivery.originTileId, to: delivery.tileId,
  };
}

function reportFor(event: GameEvent, rival: Player, lang: Language): Report | null {
  if (!('playerId' in event) || event.playerId !== rival.id) return null;
  switch (event.type) {
    case 'CARGO_LOADED': return bookingReport(event, lang);
    case 'CARGO_UNLOADED': return deliveryReport(event, false, lang);
    case 'CARGO_DESTINATION_CHANGED': return {
      operation: 'redirected', service: serviceOf(event),
      action: pickText(lang, { en: 'Diverted waybill destination', vi: 'Đã đổi cảng đích của vận đơn', ko: '운송장 목적항 변경', zh: '已更改运单目的港' }),
      from: event.previousDestinationTileId, to: event.destinationTileId,
    };
    case 'SHIP_STEPPED': {
      const distance = getFreightQuote(event.from, event.to)?.distanceNm;
      const nm = distance === undefined
        ? ''
        : ` · ${lang === 'vi' ? miles.format(distance) : distance.toLocaleString('en-US')} ${pickText(lang, { en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' })}`;
      return {
        operation: event.feeder ? 'feeder' : 'sail', service: rival.cargo && serviceOf(rival.cargo),
        action: (event.feeder
          ? pickText(lang, { en: 'Took feeder connection', vi: 'Đã dùng chuyến nối cảng', ko: '피더 노선 이용', zh: '已乘坐支线驳船' })
          : pickText(lang, { en: 'Arrived at port', vi: 'Đã cập cảng', ko: '입항 완료', zh: '已抵达港口' })) + nm,
        from: event.from, to: event.to,
      };
    }
    default: return null;
  }
}

function RivalVoyage({ report }: { report: Report }) {
  const moored = report.operation === 'berthed' || report.operation === 'aboard';
  const atOrigin = report.operation === 'loaded' || report.operation === 'redirected';
  return <svg className="rival-rule" viewBox="0 0 104 34" aria-hidden="true" focusable="false">
    <path d="M2 26.5h100M8 27v3m8-3v2m8-2v2m8-2v3m8-3v2m8-2v2m8-2v3m8-3v2m8-2v2m8-2v3m8-3v2m8-2v2"
      fill="none" stroke="#94aaa0" strokeWidth=".8" />
    {moored ? <path d="M24 21h13m-11-2v5m8-5v5m33-3h13m-10-2v5m8-5v5" stroke="#64867f" fill="none" /> : <>
      <path d="M13 22q20 0 37-4t36-4" fill="none" stroke="#65878a" strokeWidth="1.2" strokeDasharray="3 3" />
      <circle cx="13" cy="22" r="2.5" fill="#fff9dc" stroke="#47716f" />
      <g data-rival-endpoint="to"><path d="M86 18V5l8 2-8 3" fill="#b3536f" stroke="#74465c" strokeWidth="1" /></g>
    </>}
    <g data-rival-voyage data-position={moored ? 'berth' : atOrigin ? 'origin' : 'destination'} data-service={report.service}>
      <path d="M-11-2h22l-4 5H-7Z" fill="#254a54" /><path d="M-7 3H7L5 4H-5Z" fill="#a84568" />
      <path d="M-8-3v-5h4v5" fill="#f5d89c" stroke="#3d656a" strokeWidth=".9" />
      {report.service && <g className="rival-deck-load"><path d="M-2-7h8v4h-8Z" /><path d="M0-6v2m2-2v2m2-2v2" stroke="#fff7e3" strokeOpacity=".75" strokeWidth=".6" /></g>}
    </g>
  </svg>;
}

function DispatchCard({ rival, style, subscribeBoard, onInspectPort }: {
  rival: Player; style: FreightRivalStyle; subscribeBoard: SubscribeBoard; onInspectPort: (tileId: number) => void;
}) {
  const { lang, pick } = useI18n();
  const [live, setLive] = useState<{ report: Report; revision: number; animate: boolean } | null>(null);
  useLayoutEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const settle = () => {
      if (document.hidden) setLive(null);
      else if (preference.matches) setLive(current => current?.animate ? { ...current, animate: false } : current);
    };
    const stop = subscribeBoard((next, events) => {
      const actor = next.players.find(player => player.id === rival.id);
      if (!events || document.hidden || !actor) { setLive(null); return; }
      for (let i = events.length - 1; i >= 0; i--) {
        const report = reportFor(events[i], actor, lang);
        if (!report) continue;
        const travel = report.operation === 'feeder' || report.operation === 'sail' || report.operation === 'delivered';
        setLive({ report, revision: next.cargoRevision ?? 0, animate: travel && !preference.matches });
        break;
      }
    });
    preference.addEventListener('change', settle);
    document.addEventListener('visibilitychange', settle);
    return () => { stop(); preference.removeEventListener('change', settle); document.removeEventListener('visibilitychange', settle); };
  }, [rival.id, subscribeBoard, lang]);

  const profile = localizeFreightRival(style, lang);
  const rivalName = localizeBotName(rival.name, lang);
  const report: Report = live?.report ?? (rival.cargo ? bookingReport(rival.cargo, lang, rival.position) : rival.lastDelivery
    ? deliveryReport(rival.lastDelivery, true, lang)
    : { operation: 'berthed', action: profile.description, to: rival.position });
  const toName = portName(report.to, lang);
  const destination = <button type="button" className="rival-port" data-rival-port={report.to}
    aria-label={pick({ en: `Inspect ${toName}`, vi: `Xem cảng ${toName}`, ko: `${toName} 항구 보기`, zh: `查看${toName}港` })}
    aria-haspopup="dialog" onClick={() => onInspectPort(report.to)}>{toName}</button>;
  return <section className="rival-dispatch" data-rival-dispatch data-style={style} data-operation={report.operation}
    data-animate={live?.animate ?? false}
    aria-label={pick({ en: `Dispatch of rival ${rivalName}`, vi: `Điều vận của đối thủ ${rivalName}`, ko: `경쟁자 ${rivalName} 배선`, zh: `对手 ${rivalName} 调度动态` })}>
    <div className="rival-dispatch-info" aria-live="polite" aria-atomic="true">
      <h2 title={rivalName}><span aria-hidden="true">{profile.emoji}</span> {pick({ en: 'Rival', vi: 'Đối thủ', ko: '경쟁자', zh: '对手' })} · {profile.shortName}</h2>
      <p><strong>{report.action}</strong>{report.payment !== undefined && <b className="rival-payment">+${report.payment}M</b>}</p>
      <small>
        {report.from !== undefined
          ? <>{portName(report.from, lang)} <span aria-hidden="true">→</span><span className="sr-only"> {pick({ en: 'to ', vi: 'đến ', ko: '→ ', zh: '至 ' })}</span></>
          : pick({ en: 'Anchored at ', vi: 'Đang neo tại ', ko: '정박 중: ', zh: '停泊于 ' })}
        {' '}{destination}
      </small>
    </div>
    <RivalVoyage key={live?.revision ?? 'snapshot'} report={report} />
  </section>;
}

export function RivalDispatch({ state, myPlayerId, subscribeBoard, onInspectPort }: {
  state: GameState; myPlayerId: string | null; subscribeBoard: SubscribeBoard; onInspectPort: (tileId: number) => void;
}) {
  if (state.mode !== 'logistics' || state.players.length !== 2) return null;
  const human = state.players.find(player => player.id === myPlayerId);
  const rival = state.players.find(player => player.id !== myPlayerId);
  if (!human || human.freightRivalStyle || !rival || !isFreightRivalStyle(rival.freightRivalStyle)) return null;
  return <DispatchCard key={`${state.roomId}/${rival.id}`} rival={rival} style={rival.freightRivalStyle}
    subscribeBoard={subscribeBoard} onInspectPort={onInspectPort} />;
}
