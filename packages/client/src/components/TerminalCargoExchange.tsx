import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Container, Snowflake } from 'lucide-react';
import { getEmptyNeed, isReeferPort, type GameAction, type GameState } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
import { DiversionComparison } from './DiversionComparison.js';
import { StreetTurnOption } from './StreetTurnOption.js';
import { WaybillAmendment } from './WaybillAmendment.js';
import { getPortCallCargo } from './ports/portCallCargo.js';
import './terminal-cargo-exchange.css';

interface Props {
  state: GameState;
  tileId: number;
  playerId: string;
  myPlayerId: string | null;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
}

export function TerminalCargoExchange({ state, tileId, playerId, myPlayerId, onAction }: Props) {
  const { lang, pick } = useI18n();
  const model = getPortCallCargo(state, tileId, playerId);
  const comparisonId = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const inFlight = useRef<string | null>(null);
  const unloadButton = useRef<HTMLButtonElement>(null);
  const pendingHandoff = useRef<string | null>(null);
  const callId = [state.roomId, state.turnCount, playerId, tileId, model?.booking?.bookingId].join('/');
  const canUnload = !!model?.unloadAction && myPlayerId === playerId;
  useEffect(() => {
    if (canUnload && pendingHandoff.current === callId) {
      pendingHandoff.current = null;
      unloadButton.current?.focus();
    }
  }, [callId, canUnload]);
  if (!model?.booking || !model.cargoType) return null;

  const cargoNames = {
    empty: pick({ en: 'Empty Container', vi: 'Container rỗng', ko: '공컨테이너', zh: '空箱' }),
    laden: pick({ en: 'Export Cargo', vi: 'Hàng xuất', ko: '수출 화물', zh: '出口货' }),
    reefer: pick({ en: 'Reefer Cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷藏货' }),
  };

  const { booking, cargoType, estimate, stock, stockAfterUnload, unloadAction, redirectAction } = model;
  const playerName = localizeBotName(model.playerName, lang);
  const originName = localizeTileName(booking.originTileId, lang);
  const destName = localizeTileName(booking.destinationTileId, lang);

  if (!model.active) return <p className="terminal-cargo-wait" data-terminal-cargo={tileId} data-terminal-status="waiting">
    {pick({
      en: <><strong>{playerName}</strong> waiting for turn · {cargoNames[cargoType]} to {destName}.</>,
      vi: <><strong>{playerName}</strong> đang chờ lượt · {cargoNames[cargoType]} đi {destName}.</>,
      ko: <><strong>{playerName}</strong> 턴 대기 중 · {destName}행 {cargoNames[cargoType]}.</>,
      zh: <><strong>{playerName}</strong> 等待回合 · 运往{destName}的{cargoNames[cargoType]}。</>,
    })}
  </p>;
  const mine = playerId === myPlayerId;
  const scope = `${callId}/${state.cargoRevision ?? 0}`;
  const comparing = !!redirectAction && mine && preview === scope;
  const busy = submitted === scope;
  const empty = booking.kind === 'empty';
  const status = unloadAction ? 'unload' : redirectAction ? 'redirect' : 'blocked';
  const CargoIcon = cargoType === 'reefer' ? Snowflake : Container;
  const port = localizeTileName(tileId, lang);

  function send(action: NonNullable<typeof unloadAction | typeof redirectAction>) {
    if (!mine || inFlight.current === scope) return;
    inFlight.current = scope;
    setSubmitted(scope);
    if (action.type === 'CHANGE_DESTINATION') pendingHandoff.current = callId;
    // A successful command advances the cargo revision. Only a refusal reopens this exact draft.
    onAction(action, () => {
      if (inFlight.current === scope) {
        inFlight.current = null;
        pendingHandoff.current = null;
        setSubmitted(null);
      }
    });
  }

  return <section className="terminal-cargo-exchange" data-terminal-cargo={tileId} data-terminal-status={status}
    aria-label={pick({ en: 'Quayside container delivery', vi: 'Giao container tại cầu cảng', ko: '부두 컨테이너 인도', zh: '码头集装箱交付' })}>
    <header><h4>{pick({ en: 'Quayside container delivery', vi: 'Giao container tại cầu cảng', ko: '부두 컨테이너 인도', zh: '码头集装箱交付' })}</h4>
      <span className="quay-cargo-kind"><CargoIcon aria-hidden="true" />{cargoNames[cargoType]}</span></header>
    <div className="quay-booked-route"><span>{pick({ en: 'Waybill', vi: 'Vận đơn', ko: '선하증권', zh: '运单' })}</span>
      <strong>{originName}</strong><ArrowRight aria-label={pick({ en: 'to', vi: 'đến', ko: '에서 목적지', zh: '至' })} /><strong>{destName}</strong>
    </div>
    <WaybillAmendment booking={booking} />
    {estimate?.total != null && <p className="quay-total"><span>{redirectAction
      ? pick({ en: 'Est. payout if diverted', vi: 'Dự thu nếu đổi cảng', ko: '하역항 변경 시 예상 수익', zh: '改港预计收益' })
      : pick({ en: 'Est. payout on discharge', vi: 'Dự thu khi dỡ', ko: '하역 시 예상 수익', zh: '卸货预计收益' })}</span>
      <strong data-quay-total={estimate.total}>${estimate.total}M</strong></p>}
    {unloadAction && stockAfterUnload && <div className="quay-discharge">
      {model.receiver === 'reserved' && <p>{pick({
        en: 'Shipper has reserved a receiving slot at this berth.',
        vi: 'Chủ hàng đã dành chỗ nhận tại bến.',
        ko: '화주가 이 부두에 인수 슬롯을 예약했습니다.',
        zh: '货主已在该泊位预留了接收车位。',
      })}</p>}
      <dl aria-label={pick({ en: 'Port stock before and after discharge', vi: 'Tồn bến trước và sau khi dỡ', ko: '하역 전후 항만 재고', zh: '卸货前后港口库存' })}>
        {model.receiver === 'appointment' ? <div><dt>{pick({ en: 'Truck held for this shipment', vi: 'Xe đã giữ cho lô này', ko: '이 화물용 예약 트럭', zh: '本批次预留卡车' })}</dt>
          <dd data-quay-stock="receiver">1 → 0</dd></div> : <div><dt>{empty
          ? pick({ en: 'Empty container slots', vi: 'Chỗ nhận vỏ rỗng', ko: '공컨테이너 수요', zh: '空箱需求位' })
          : pick({ en: 'Import pickup trucks', vi: 'Xe nhận hàng nhập', ko: '수입 인수 트럭', zh: '进口提货卡车' })}</dt>
          <dd data-quay-stock="receiver">{empty ? getEmptyNeed(stock) : stock.demand} → {empty ? getEmptyNeed(stockAfterUnload) : stockAfterUnload.demand}</dd></div>}
        <div><dt>{pick({ en: 'Empty containers in yard', vi: 'Vỏ rỗng tại bãi', ko: '야드 공컨테이너', zh: '堆场空箱' })}</dt><dd data-quay-stock="empties">{stock.empties} → {stockAfterUnload.empties}</dd></div>
      </dl>
      {mine && <button ref={unloadButton} type="button" className="quay-primary" data-terminal-unload disabled={busy} onClick={() => send(unloadAction)}>
        {empty
          ? pick({ en: `Unload empty container at ${port}`, vi: `Dỡ container rỗng tại ${port}`, ko: `${port}에서 공컨테이너 하역`, zh: `在${port}卸下空箱` })
          : cargoType === 'reefer'
            ? pick({ en: `Unload reefer cargo at ${port}`, vi: `Dỡ hàng lạnh tại ${port}`, ko: `${port}에서 냉동 화물 하역`, zh: `在${port}卸下冷藏货` })
            : pick({ en: `Unload export cargo at ${port}`, vi: `Dỡ hàng xuất tại ${port}`, ko: `${port}에서 수출 화물 하역`, zh: `在${port}卸下出口货` })}
      </button>}
      {mine && <StreetTurnOption state={state} playerId={playerId} placement="quay" busy={busy} onChoose={send} />}
    </div>}
    {redirectAction && (mine ? <>
      <button type="button" className="quay-preview" data-terminal-cod-preview aria-expanded={comparing} aria-controls={comparisonId}
        disabled={busy} onClick={() => setPreview(comparing ? null : scope)}>
        {comparing
          ? pick({ en: 'Hide comparison', vi: 'Thu gọn so sánh', ko: '비교 접기', zh: '收起对比' })
          : pick({ en: `Compare diversion to ${port}`, vi: `So sánh đổi cảng dỡ sang ${port}`, ko: `${port}(으)로 하역항 변경 비교`, zh: `对比改港至${port}` })}
      </button>
      <div id={comparisonId} hidden={!comparing}>{comparing && <div className="quay-diversion">
        <DiversionComparison state={state} playerId={playerId} currentId={booking.destinationTileId} proposedId={tileId} />
        <button type="button" className="quay-primary" data-terminal-cod-confirm disabled={busy} onClick={() => send(redirectAction)}>
          {pick({ en: `Confirm diversion to ${port}`, vi: `Xác nhận đổi cảng dỡ sang ${port}`, ko: `${port}(으)로 하역항 변경 확정`, zh: `确认改港至${port}` })}
        </button>
      </div>}</div>
    </> : <p>{pick({
      en: `${playerName} can divert discharge to ${port}.`,
      vi: `${playerName} có thể đổi cảng dỡ sang ${port}.`,
      ko: `${playerName}님이 하역항을 ${port}(으)로 변경할 수 있습니다.`,
      zh: `${playerName}可以将卸货港改至${port}。`,
    })}</p>)}
    {status === 'blocked' && <p>{tileId === booking.originTileId
      ? pick({ en: 'Vessel is at the loading port.', vi: 'Tàu đang ở cảng xếp hàng.', ko: '선박이 선적항에 있습니다.', zh: '船只正停靠在装货港。' })
      : cargoType === 'reefer' && !isReeferPort(tileId)
        ? pick({ en: 'This terminal has no cold storage for reefer cargo.', vi: 'Bến này không có kho lạnh để nhận lô hàng.', ko: '이 터미널에는 냉동 화물을 받을 냉동 창고가 없습니다.', zh: '该码头没有冷库可接收冷藏货。' })
        : empty
          ? pick({ en: 'Terminal already has enough empty containers.', vi: 'Bến đã đủ vỏ rỗng.', ko: '터미널에 공컨테이너가 이미 충분합니다.', zh: '码头空箱已足够。' })
          : pick({ en: 'No import pickup trucks available at this terminal.', vi: 'Bến chưa có xe trống để nhận hàng nhập.', ko: '이 터미널에 수입 화물을 인수할 빈 트럭이 없습니다.', zh: '该码头暂无空闲卡车可接收进口货。' })}</p>}
  </section>;
}
