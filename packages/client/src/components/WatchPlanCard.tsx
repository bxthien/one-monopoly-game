import { useId, useMemo } from 'react';
import { ArrowRight, ArrowUpRight, Bookmark, ClipboardCheck, Snowflake, X } from 'lucide-react';
import {
  BOARD_TILES, canReceiveCargo, getFreightQuote, hasReeferSlot,
  type CargoKind, type GameAction, type GameState,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizePort, portGuide, type PortGuide } from './ports/portGuide.js';
import { voyageRoute } from './ports/voyageRoute.js';
import { getWatchTurn, type WatchPlan, type WatchPlanResolution } from './watchPlan.js';
import './watch-plan-card.css';

interface Props {
  state: GameState;
  playerId: string;
  plan: WatchPlan | null;
  resolution: WatchPlanResolution | null;
  animate: boolean;
  onOpenMarket: () => void;
  onClear: () => void;
  onConfirm: (action: GameAction) => void;
  busy: boolean;
}

const port = (id: number) => portGuide[BOARD_TILES[id]?.code];

function formatNumber(value: number, lang: Language) {
  const locale = lang === 'vi' ? 'vi-VN' : lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'en-US';
  return new Intl.NumberFormat(locale).format(value);
}

function RouteChart({ from, to, animate }: { from: PortGuide; to: PortGuide; animate: boolean }) {
  const { lang, pick } = useI18n();
  const titleId = useId();
  const route = useMemo(() => voyageRoute(from, to), [from, to]);
  const first = route.points[0], last = route.points[route.points.length - 1];
  const fromName = localizePort(from, lang).name;
  const toName = localizePort(to, lang).name;
  return <figure className="watch-route-figure">
    <svg className="watch-route-chart" viewBox="0 0 480 224" role="img" aria-labelledby={titleId} focusable="false"
      data-watch-route="" data-origin-port={from.code} data-destination-port={to.code}>
      <title id={titleId}>{pick({
        en: `Illustrative line connecting loading port ${fromName} to destination port ${toName}. Actual sea route may vary.`,
        vi: `Đường nối cảng xếp ${fromName} với cảng đích ${toName} chỉ để minh họa. Hải trình thực tế có thể khác.`,
        ko: `선적항 ${fromName}과(와) 목적항 ${toName}을(를) 잇는 예시 경로입니다. 실제 항로는 다를 수 있습니다.`,
        zh: `连接装货港${fromName}与目的港${toName}的示意航线，实际海运路线可能有所不同。`,
      })}</title>
      <g transform={`translate(${route.left} ${route.top}) scale(${route.scale})`}>
        {route.mapOffsets.map(x => <image key={x} href="/images/world-atlas.svg" x={x} width="360" height="180" />)}
      </g>
      <path d={route.path} fill="none" stroke="#fff7dc" strokeWidth="13" />
      <path d={route.path} fill="none" stroke="#982953" strokeWidth="6.5" strokeLinecap="round" pathLength="1"
        strokeDasharray="1 1" data-watch-path="" data-animate={animate} />
      <circle cx={first.x} cy={first.y} r="11" fill="#1e5056" stroke="#fff8e6" strokeWidth="4" />
      <circle cx={last.x} cy={last.y} r="13" fill="#fff8e6" stroke="#8e2751" strokeWidth="5" />
      <circle cx={last.x} cy={last.y} r="5" fill="#8e2751" />
    </svg>
    <figcaption>{pick({ en: 'Illustrative route', vi: 'Tuyến minh họa', ko: '예시 항로', zh: '示意航线' })}</figcaption>
  </figure>;
}

function blockedReason(state: GameState, plan: WatchPlan, kind: CargoKind, fromName: string, toName: string, lang: Language) {
  const source = state.logistics?.ports[plan.berthId];
  if (source && plan.service !== 'redirect') {
    if (kind === 'empty' && source.empties <= source.emptyTarget) {
      return pickText(lang, {
        en: `${fromName} has no surplus empty containers left to load.`,
        vi: `${fromName} không còn vỏ rỗng dư để xếp.`,
        ko: `${fromName}에 선적할 여유 공컨테이너가 남아 있지 않습니다.`,
        zh: `${fromName}已无富余空箱可供装载。`,
      });
    }
    if (kind === 'laden' && source.supply === 0) {
      return pickText(lang, {
        en: `${fromName} has no export cargo trucks left.`,
        vi: `${fromName} đã hết xe chở hàng xuất.`,
        ko: `${fromName}에 수출 화물 트럭이 남아 있지 않습니다.`,
        zh: `${fromName}已无出口货运卡车。`,
      });
    }
    if (plan.service === 'reefer' && !hasReeferSlot(state, plan.berthId)) {
      return pickText(lang, {
        en: `${fromName} has no reefer loading slot left this round.`,
        vi: `${fromName} không còn suất xếp hàng lạnh trong vòng này.`,
        ko: `${fromName}에 이번 라운드 냉동 화물 선적 슬롯이 남아 있지 않습니다.`,
        zh: `${fromName}本轮已无冷藏货装船名额。`,
      });
    }
  }
  if (!canReceiveCargo(state, plan.playerId, plan.tileId, kind)) {
    return kind === 'empty'
      ? pickText(lang, {
        en: `${toName} already has enough empty containers.`,
        vi: `${toName} đã đủ vỏ rỗng.`,
        ko: `${toName}에 공컨테이너가 이미 충분합니다.`,
        zh: `${toName}空箱已足够。`,
      })
      : pickText(lang, {
        en: `${toName} has no pickup trucks left for this shipment.`,
        vi: `${toName} đã hết xe nhận lô hàng này.`,
        ko: `${toName}에 이 화물을 인수할 트럭이 남아 있지 않습니다.`,
        zh: `${toName}已无卡车可接收该批货物。`,
      });
  }
  return plan.service === 'redirect'
    ? pickText(lang, {
      en: `Cannot divert waybill to ${toName} yet. Please check the market.`,
      vi: `Chưa thể đổi vận đơn sang ${toName}. Hãy kiểm tra lại thị trường.`,
      ko: `아직 선하증권을 ${toName}(으)로 변경할 수 없습니다. 시장을 다시 확인하세요.`,
      zh: `暂无法将运单改港至${toName}，请重新查看市场。`,
    })
    : pickText(lang, {
      en: `Cannot load shipment to ${toName} yet. Please check the market.`,
      vi: `Chưa thể xếp lô hàng đi ${toName}. Hãy kiểm tra lại thị trường.`,
      ko: `아직 ${toName}행 화물을 선적할 수 없습니다. 시장을 다시 확인하세요.`,
      zh: `暂无法装载发往${toName}的货物，请重新查看市场。`,
    });
}

export function WatchPlanCard({ state, playerId, plan, resolution, animate, onOpenMarket, onClear, onConfirm, busy }: Props) {
  const { lang, pick } = useI18n();
  const titleId = useId();
  const viewer = state.players.find(player => player.id === playerId);
  if (!viewer || !state.logistics || state.winnerId) return null;
  if (!plan || !resolution || plan.playerId !== playerId || plan.roomId !== state.roomId) {
    if (!getWatchTurn(state, playerId)) return null;
    return <section className="watch-plan-card watch-plan-invite" data-watch-card="invite" data-status="invite" aria-labelledby={titleId}>
      <Bookmark aria-hidden="true" size={17} />
      <h2 id={titleId}>{pick({ en: 'Plan for next turn', vi: 'Kế hoạch cho lượt tới', ko: '다음 턴 계획', zh: '下回合计划' })}</h2>
      <button type="button" data-watch-market="" onClick={onOpenMarket}>{pick({ en: 'Compare ports', vi: 'So sánh cảng', ko: '항구 비교', zh: '对比港口' })} <ArrowUpRight aria-hidden="true" size={14} /></button>
    </section>;
  }

  const redirect = plan.service === 'redirect';
  const cargo = redirect ? viewer.cargo : undefined;
  if (redirect && (!cargo || cargo.bookingId !== plan.bookingId)) return null;
  const fromId = cargo?.originTileId ?? plan.berthId;
  const from = port(fromId), to = port(plan.tileId);
  if (!from || !to) return null;
  const fromName = localizePort(from, lang).name;
  const toName = localizePort(to, lang).name;
  const kind = cargo?.kind ?? (plan.service === 'empty' ? 'empty' : 'laden');
  const reefer = plan.service === 'reefer' || cargo?.reeferDueRound !== undefined;
  const cargoLabel = reefer
    ? pick({ en: 'Reefer cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷藏货' })
    : kind === 'empty'
      ? pick({ en: 'Empty container', vi: 'Vỏ rỗng', ko: '공컨테이너', zh: '空箱' })
      : pick({ en: 'Export cargo', vi: 'Hàng xuất', ko: '수출 화물', zh: '出口货' });
  const rate = getFreightQuote(fromId, plan.tileId, kind)?.reward;
  const previous = cargo ? port(cargo.destinationTileId) : undefined;
  const previousName = previous ? localizePort(previous, lang).name : undefined;
  const { status, action } = resolution;
  const ready = status === 'ready' && (action?.type === 'LOAD_CARGO' || action?.type === 'CHANGE_DESTINATION');
  const confirmLabel = redirect
    ? pick({ en: 'Confirm port diversion', vi: 'Xác nhận đổi cảng dỡ', ko: '하역항 변경 확정', zh: '确认改港' })
    : reefer
      ? pick({ en: 'Load reefer container', vi: 'Xếp container lạnh', ko: '냉동 컨테이너 선적', zh: '装载冷藏箱' })
      : kind === 'empty'
        ? pick({ en: 'Load empty container', vi: 'Xếp container rỗng', ko: '공컨테이너 선적', zh: '装载空箱' })
        : pick({ en: 'Load export container', vi: 'Xếp container hàng xuất', ko: '수출 컨테이너 선적', zh: '装载出口箱' });
  const statusText = status === 'blocked'
    ? blockedReason(state, plan, kind, fromName, toName, lang)
    : status === 'waiting'
      ? pick({
        en: 'Saved privately. Availability will be rechecked on your turn.',
        vi: 'Đã lưu riêng. Đến lượt bạn sẽ kiểm tra lại chỗ.',
        ko: '비공개로 저장되었습니다. 내 턴이 되면 잔여 슬롯을 다시 확인합니다.',
        zh: '已私密保存。轮到你时将重新检查可用名额。',
      })
      : pick({
        en: 'Your turn. This plan is ready to confirm.',
        vi: 'Đến lượt bạn. Có thể xác nhận kế hoạch này.',
        ko: '당신의 턴입니다. 이 계획을 확정할 수 있습니다.',
        zh: '轮到你了。现在可以确认此计划。',
      });

  return <section className="watch-plan-card" data-watch-card={status} data-status={status} tabIndex={-1} aria-labelledby={titleId}>
    <header className="watch-plan-head"><h2 id={titleId}><Bookmark aria-hidden="true" size={15} /> {pick({ en: 'Private plan', vi: 'Kế hoạch riêng', ko: '개인 계획', zh: '私人计划' })}</h2>
      <span>{pick({ en: `Round ${plan.turnRound}`, vi: `Vòng ${plan.turnRound}`, ko: `${plan.turnRound}라운드`, zh: `第 ${plan.turnRound} 轮` })}</span></header>
    <div className="watch-plan-itinerary">
      <div>
        <p className="watch-route-title"><span>{fromName}</span><ArrowRight size={14} aria-label={pick({ en: 'to', vi: 'đến', ko: '에서 목적지', zh: '至' })} /><span>{toName}</span></p>
        <p className="watch-port-codes"><span>{from.code}</span><span aria-hidden="true"> → </span><span>{to.code}</span></p>
        <p className="watch-plan-terms">{reefer && <Snowflake aria-hidden="true" size={13} />}{cargoLabel}
          {rate !== undefined && <span> · {pick({ en: 'Base freight', vi: 'Cước cơ bản', ko: '기본 운임', zh: '基础运费' })} <strong>${formatNumber(rate, lang)}M</strong></span>}</p>
      </div>
      <RouteChart key={[plan.turnRound, plan.service, from.code, to.code].join('/')} from={from} to={to} animate={animate} />
    </div>
    {redirect && previousName && <p className="watch-plan-diversion">{pick({
      en: `Divert waybill #${plan.bookingId} from ${previousName} to ${toName}.`,
      vi: `Đổi đích vận đơn #${plan.bookingId} từ ${previousName} sang ${toName}.`,
      ko: `선하증권 #${plan.bookingId}의 목적지를 ${previousName}에서 ${toName}(으)로 변경합니다.`,
      zh: `将运单 #${plan.bookingId} 的目的港从${previousName}改为${toName}。`,
    })}</p>}
    <p className="watch-plan-status" role="status" data-watch-reason="">{statusText}</p>
    <div className="watch-plan-actions">
      {ready && <button type="button" className="watch-plan-confirm" disabled={busy} data-watch-confirm={action.type}
        aria-label={redirect
          ? pick({
            en: `${confirmLabel} for waybill #${plan.bookingId} to ${toName}`,
            vi: `${confirmLabel} cho vận đơn #${plan.bookingId} sang ${toName}`,
            ko: `선하증권 #${plan.bookingId} ${toName}(으)로 ${confirmLabel}`,
            zh: `为运单 #${plan.bookingId} ${confirmLabel}至${toName}`,
          })
          : pick({
            en: `${confirmLabel} from ${fromName} to ${toName}`,
            vi: `${confirmLabel} từ ${fromName} đi ${toName}`,
            ko: `${fromName}에서 ${toName}행 ${confirmLabel}`,
            zh: `${confirmLabel}（从${fromName}至${toName}）`,
          })}
        onClick={() => onConfirm(action)}><ClipboardCheck aria-hidden="true" size={15} />
        {confirmLabel}
      </button>}
      {!ready && <button type="button" disabled={busy} data-watch-market="" onClick={onOpenMarket}>
        {status === 'waiting'
          ? pick({ en: 'Edit plan', vi: 'Sửa kế hoạch', ko: '계획 수정', zh: '修改计划' })
          : pick({ en: 'Compare ports', vi: 'So sánh cảng', ko: '항구 비교', zh: '对比港口' })} <ArrowUpRight aria-hidden="true" size={13} /></button>}
      <button type="button" className="watch-plan-clear" disabled={busy} data-watch-clear="" onClick={onClear}>
        <X aria-hidden="true" size={13} />{pick({ en: 'Clear plan', vi: 'Bỏ kế hoạch', ko: '계획 삭제', zh: '清除计划' })}</button>
    </div>
  </section>;
}
