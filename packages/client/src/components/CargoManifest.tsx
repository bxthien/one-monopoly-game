import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  getLogisticsDeliveryTarget, getCargoBookings, getCargoDestinationEstimate, getCargoOpportunity, getCargoRedirections, getVoyagePayment,
  getEmptyNeed, getFeederDistanceNm, getFreightQuote, getImportTruckReservation, getLogisticsRoutes, getTenderBonus,
  isFinalLogisticsRound, type GameAction, type GameState, type Player,
} from '@one-monopoly/shared';
import { ArrowRight, Check, Container, MapPin, Route, Ship, Snowflake, Truck } from 'lucide-react';
import {
  CargoBooking, ContractRate, PortSelect, Quote, getDefaultBookingService, port, receiving, typeName,
  type DestinationDraft, type DraftControls, type Submit,
} from './CargoBookingForm.js';
import './cargo-manifest.css';
import { DiversionComparison } from './DiversionComparison.js';
import { FreightMarketBoard } from './FreightMarketBoard.js';
import { TenderDesk } from './TenderDesk.js';
import { BackhaulDesk } from './BackhaulDesk.js';
import { EarlyTruckDesk } from './EarlyTruckDesk.js';
import { ImportTruckDesk } from './ImportTruckDesk.js';
import { FeederSailing } from './FeederSailing.js';
import { ReeferDeadline, ReeferReceipt } from './ReeferCargo.js';
import { FinalPortCallEnd } from './FinalPortCallEnd.js';
import { PortDeliverySlip } from './PortDeliverySlip.js';
import { StreetTurnOption } from './StreetTurnOption.js';
import { WaybillAmendment } from './WaybillAmendment.js';
import { WatchPlanCard } from './WatchPlanCard.js';
import { useWatchPlan } from '../hooks/useWatchPlan.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName } from '../i18n/helpers.js';
import { localizePort } from './ports/portGuide.js';

interface DeskProps {
  gameState: GameState;
  myPlayerId: string | null;
  is3D: boolean;
  onOpenFeederChart: (captainId: string, originTileId: number) => void;
  remainingSeconds?: number;
  dockCargoTarget?: HTMLDivElement | null;
  isPawnMoving?: boolean;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
}

type PortStock = NonNullable<GameState['logistics']>['ports'][number];
const distance = new Intl.NumberFormat('vi-VN');
const distanceEn = new Intl.NumberFormat('en-US');

function portLabel(tileId: number, lang: Language) {
  return localizePort(port(tileId), lang).name;
}

function Stock({ stock, lang }: { stock: PortStock; lang: Language }) {
  return (
    <dl className="freight-stock">
      <div><dt>{pickText(lang, { en: 'Export Trucks', vi: 'Xe chở hàng xuất', ko: '수출 트럭', zh: '出口卡车' })}</dt><dd>{stock.supply}</dd></div>
      <div><dt>{pickText(lang, { en: 'Import Trucks', vi: 'Xe nhận hàng nhập', ko: '수입 트럭', zh: '提货卡车' })}</dt><dd>{stock.demand}</dd></div>
      <div><dt>{pickText(lang, { en: 'Empty Containers', vi: 'Vỏ rỗng tại bến', ko: '선석 공컨', zh: '泊位空箱' })}</dt><dd>{stock.empties}
        <small>{stock.empties > stock.emptyTarget
          ? pickText(lang, {
              en: `+${stock.empties - stock.emptyTarget} surplus`,
              vi: `dư ${stock.empties - stock.emptyTarget}`,
              ko: `여유 +${stock.empties - stock.emptyTarget}`,
              zh: `盈余 ${stock.empties - stock.emptyTarget}`,
            })
          : getEmptyNeed(stock)
            ? pickText(lang, {
                en: `-${getEmptyNeed(stock)} needed`,
                vi: `thiếu ${getEmptyNeed(stock)}`,
                ko: `부족 -${getEmptyNeed(stock)}`,
                zh: `缺 ${getEmptyNeed(stock)}`,
              })
            : pickText(lang, { en: 'balanced', vi: 'đủ', ko: '균형', zh: '充足' })}</small>
      </dd></div>
    </dl>
  );
}

function ChangeDestination({ choices, booked, state, busy, submit, draft, editDraft, onOpenMarket, lang }: {
  choices: ReturnType<typeof getCargoRedirections>; booked: NonNullable<Player['cargo']>; state: GameState; busy: boolean; submit: Submit; lang: Language;
} & DraftControls) {
  const open = !!draft.redirectOpen;
  const fieldId = useId();
  const playerId = state.players[state.activePlayerIndex].id;
  const choice = choices.find(b => b.tileId === draft.tileId) ?? choices.find(b => getTenderBonus(state, playerId, b.tileId, booked.kind)) ?? choices[0];
  return (
    <div className="freight-amend">
      <button type="button" className="freight-link" aria-expanded={open} aria-controls={fieldId}
        onClick={() => editDraft({ service: draft.service, redirectOpen: !open })}><Route aria-hidden="true" />
        {open
          ? pickText(lang, { en: 'Cancel Diversion', vi: 'Hủy đổi cảng đích', ko: '목적항 변경 취소', zh: '取消改港' })
          : pickText(lang, { en: 'Change Destination', vi: 'Đổi cảng đích', ko: '목적항 변경', zh: '更改目的港' })}
      </button>
      {open && <div className="freight-amend-form" id={fieldId}>
        <strong lang="en">Change of Destination (COD)</strong>
        {booked.reeferDueRound !== undefined && (
          <p className="freight-note">
            {pickText(lang, {
              en: `Reefer cargo requires cold-storage ports. Deadline stays Round ${booked.reeferDueRound}.`,
              vi: `Hàng lạnh chỉ đổi sang cảng có kho lạnh. Hạn giao vẫn là vòng ${booked.reeferDueRound}.`,
              ko: `냉동 화물은 냉동 창고 항만으로만 변경할 수 있습니다. 기한은 ${booked.reeferDueRound}라운드입니다.`,
              zh: `冷箱仅可改至具备冷库的港口，截止回合仍为第 ${booked.reeferDueRound} 回合。`,
            })}
          </p>
        )}
        {choice ? <>
          <PortSelect label={pickText(lang, { en: 'New destination port', vi: 'Cảng đích mới của lô hàng', ko: '새 목적항', zh: '新目的港' })}
            value={choice.tileId} purpose="redirect"
            onChange={tileId => editDraft({ service: draft.service, redirectOpen: true, tileId })} onOpenMarket={onOpenMarket} focusDraft={draft.fromMarket ? draft : undefined}
            options={choices.map(b => ({ tileId: b.tileId, description: receiving(state, playerId, b.tileId, booked.kind, lang) }))} />
          <DiversionComparison state={state} playerId={playerId} currentId={booked.destinationTileId} proposedId={choice.tileId} />
          <button type="button" className="chart-button freight-handling" disabled={busy} data-cargo-action="CHANGE_DESTINATION"
            onClick={() => submit(choice.action, () => editDraft({ service: draft.service }))}><Check aria-hidden="true" />
            {pickText(lang, { en: 'Confirm Diversion', vi: 'Xác nhận đổi cảng đích', ko: '목적항 변경 확정', zh: '确认改港' })}
          </button>
        </> : (
          <p className="freight-note">
            {pickText(lang, {
              en: 'No other ports can receive this cargo.',
              vi: 'Chưa có bến khác nhận được lô hàng này.',
              ko: '이 화물을 받을 수 있는 다른 항구가 없습니다.',
              zh: '暂无其他港口可接收此货物。',
            })}
          </p>
        )}
      </div>}
    </div>
  );
}

function Sailing({ state, player, busy, routes, submit, lang }: {
  state: GameState; player: Player; busy: boolean; routes: ReturnType<typeof getLogisticsRoutes>; submit: Submit; lang: Language;
}) {
  const [chosen, setChosen] = useState<number | undefined>();
  const preferred = player.cargo?.destinationTileId;
  const stocked = routes.find(route => {
    const stock = state.logistics!.ports[route.tileId];
    return stock.supply > 0 || stock.empties > stock.emptyTarget;
  });
  const choice = routes.find(r => r.tileId === chosen) ?? routes.find(r => r.tileId === preferred) ?? stocked ?? routes[0];
  if (!choice) return null;
  const feederDistance = preferred !== undefined && state.logistics?.feederAvailable?.[player.id] === true
    ? getFeederDistanceNm(choice.tileId, preferred) : null;
  const bonus = player.cargo && choice.tileId === preferred ? getTenderBonus(state, player.id, choice.tileId, player.cargo.kind) : 0;
  const tenderSlot = bonus > 0 && player.cargo && (player.cargo.kind === 'empty'
    ? getEmptyNeed(state.logistics!.ports[choice.tileId]) : choice.demand) === 0;
  const appointment = getImportTruckReservation(state, player.id);
  let arrivalNote = pickText(lang, { en: 'Call port, keep cargo onboard', vi: 'Ghé bến, giữ hàng trên tàu', ko: '입항 후 화물 적재 유지', zh: '停靠港口，货物留船' });
  if (choice.tileId === preferred) {
    if (!choice.quote) arrivalNote = pickText(lang, { en: 'Destination berth full', vi: 'Bến đích đã hết chỗ nhận', ko: '목적항 선석 만석', zh: '目的港接收位已满' });
    else if (appointment?.destinationTileId === choice.tileId && appointment.throughRound >= state.turnCount) {
      arrivalNote = pickText(lang, {
        en: `Import truck reserved through Round ${appointment.throughRound}`,
        vi: `Xe nhận đã giữ đến hết vòng ${appointment.throughRound}`,
        ko: `${appointment.throughRound}라운드까지 수입 트럭 예약됨`,
        zh: `已预约提货卡车至第 ${appointment.throughRound} 回合`,
      });
    } else arrivalNote = tenderSlot
      ? pickText(lang, { en: 'Dedicated shipper receiver', vi: 'Chỗ nhận riêng của chủ hàng', ko: '화주 전용 하역장', zh: '货主专属接收位' })
      : pickText(lang, { en: 'Booked destination', vi: 'Đến cảng đã đặt', ko: '예약된 목적항', zh: '已订目的港' });
  }
  const contents = <>
    <PortSelect label={pickText(lang, { en: 'Next port of call', vi: 'Cảng ghé tiếp theo của tàu', ko: '다음 기항지', zh: '下一挂靠港' })}
      value={choice.tileId} purpose="destination" onChange={setChosen}
      options={routes.map(r => ({
        tileId: r.tileId,
        description: pickText(lang, {
          en: `${r.supply} export · ${r.demand} import`,
          vi: `${r.supply} xe xuất · ${r.demand} xe nhận`,
          ko: `수출 ${r.supply} · 수입 ${r.demand}`,
          zh: `${r.supply} 出口 · ${r.demand} 提货`,
        }),
      }))} />
    <div className="freight-terms">
      <span>{player.cargo ? arrivalNote
        : pickText(lang, {
            en: `${state.logistics!.ports[choice.tileId].empties} empties at berth`,
            vi: `${state.logistics!.ports[choice.tileId].empties} vỏ rỗng tại bến`,
            ko: `선석 공컨 ${state.logistics!.ports[choice.tileId].empties}개`,
            zh: `泊位有 ${state.logistics!.ports[choice.tileId].empties} 个空箱`,
          })}</span>
      <Quote nm={choice.distanceNm} reward={choice.quote?.reward} />
    </div>
    {feederDistance !== null && preferred !== undefined && <p className="freight-feeder-preview" data-feeder-preview={preferred}>
      <Route aria-hidden="true" />
      <span>
        {pickText(lang, {
          en: <>From {portLabel(choice.tileId, lang)}, a feeder connects to <strong>{portLabel(preferred, lang)}</strong> · {distanceEn.format(feederDistance)} nm.</>,
          vi: <>Từ {portLabel(choice.tileId, lang)}, bạn có thể dùng chuyến nối cảng đến <strong>{portLabel(preferred, lang)}</strong> · {distance.format(feederDistance)} hải lý.</>,
          ko: <>{portLabel(choice.tileId, lang)}에서 <strong>{portLabel(preferred, lang)}</strong>까지 피더 노선 연결 · {distanceEn.format(feederDistance)} 해리.</>,
          zh: <>从 {portLabel(choice.tileId, lang)} 可通过支线驳船前往 <strong>{portLabel(preferred, lang)}</strong> · {distanceEn.format(feederDistance)} 海里。</>,
        })}
      </span>
    </p>}
    <ContractRate amount={bonus} />
    <button type="button" className="chart-button freight-sail" disabled={busy} data-cargo-action="SAIL_TO_PORT"
      onClick={() => submit(choice.action)}><Ship aria-hidden="true" />
      {pickText(lang, {
        en: `Sail to ${portLabel(choice.tileId, lang)}`,
        vi: `Khởi hành đến ${portLabel(choice.tileId, lang)}`,
        ko: `${portLabel(choice.tileId, lang)}(으)로 출항`,
        zh: `启航前往 ${portLabel(choice.tileId, lang)}`,
      })}
    </button>
  </>;
  if (!player.cargo) {
    const canBookHere = getCargoBookings(state, player.id, 'laden').length > 0 || getCargoBookings(state, player.id, 'empty').length > 0;
    if (!canBookHere) return <div className="freight-sailing">{contents}</div>;
    return <details className="freight-empty-sailing"><summary><Ship aria-hidden="true" />
      {pickText(lang, { en: 'Sail in Ballast (Empty)', vi: 'Chạy tàu không chở hàng', ko: '공선 항해 (빈 선창)', zh: '空载航行' })}
    </summary>{contents}</details>;
  }
  return <div className="freight-sailing">{contents}</div>;
}

function CargoTicket({ state, player, lang }: { state: GameState; player: Player; lang: Language }) {
  const cargo = player.cargo!;
  const quote = getFreightQuote(cargo.originTileId, cargo.destinationTileId, cargo.kind);
  const cargoLabel = cargo.reeferDueRound !== undefined
    ? pickText(lang, { en: 'Reefer Cargo', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷箱货物' })
    : typeName(cargo.kind, lang);
  return <div className="freight-ticket" role="group" aria-label={pickText(lang, { en: 'Active Waybill', vi: 'Vận đơn đang chở', ko: '선적 중인 운송장', zh: '在途运单' })} tabIndex={-1}
    data-booked-port={cargo.destinationTileId} data-cargo-kind={cargo.kind}>
    <div className="freight-ticket-type">{cargo.reeferDueRound !== undefined ? <Snowflake aria-hidden="true" /> : <Container aria-hidden="true" />}
      <span>{pickText(lang, { en: `Onboard · ${cargoLabel}`, vi: `Trên tàu · ${cargoLabel}`, ko: `선적 중 · ${cargoLabel}`, zh: `在船 · ${cargoLabel}` })}</span></div>
    <div className="freight-ticket-route"><strong>{portLabel(cargo.originTileId, lang)}</strong><ArrowRight aria-label={pickText(lang, { en: 'to', vi: 'đến', ko: '→', zh: '至' })} />
      <strong>{portLabel(cargo.destinationTileId, lang)}</strong></div>
    <WaybillAmendment booking={cargo} />
    {quote && <Quote nm={quote.distanceNm} reward={quote.reward} />}
    <ReeferDeadline booking={cargo} round={state.turnCount} />
    <ContractRate amount={getTenderBonus(state, player.id, cargo.destinationTileId, cargo.kind)} />
  </div>;
}

function CaptainDesk({ gameState, myPlayerId, is3D, remainingSeconds, isPawnMoving, dockCargoTarget, onAction, onOpenFeederChart, player, ...planning }: DeskProps & DraftControls & { player: Player }) {
  const { lang, pick } = useI18n();
  const [busy, setBusy] = useState(false);
  const [receiptBooking, setReceiptBooking] = useState<number | null>(null);
  const settlementRef = useRef<HTMLDivElement>(null);
  const unloadRef = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const logistics = gameState.logistics!;
  const mine = player.id === myPlayerId;
  const canAct = mine && !gameState.winnerId && !player.isBankrupt && !isPawnMoving;
  const location = port(player.position);
  const locationName = localizePort(location, lang).name;
  const stock = logistics.ports[player.position];
  const cargo = player.cargo;
  const receipt = player.lastDelivery;
  const opportunity = canAct ? getCargoOpportunity(gameState, player.id) : null;
  const unload = opportunity?.action.type === 'UNLOAD_CARGO' ? opportunity : null;
  const payable = unload ? getCargoDestinationEstimate(gameState, player.id, player.position)?.total : null;
  const showSettlement = !!receipt && !cargo && receipt.bookingId === receiptBooking && canAct;
  const canFinishReviewedCall = !!cargo && cargo.bookingId === receiptBooking && !!unload;
  useLayoutEffect(() => {
    if (document.hidden) return;
    if (showSettlement && receipt?.streetTurn) settlementRef.current?.querySelector<HTMLElement>('[data-terminal-receipt]')?.focus();
    else if (showSettlement) settlementRef.current?.focus();
    else if (canFinishReviewedCall) unloadRef.current?.focus();
  }, [showSettlement, canFinishReviewedCall, receipt?.streetTurn]);
  const dischargeBonus = unload && cargo ? getTenderBonus(gameState, player.id, player.position, cargo.kind) : 0;
  const tenderReceiver = dischargeBonus > 0 && cargo && !getImportTruckReservation(gameState, player.id) &&
    (cargo.kind === 'empty' ? getEmptyNeed(stock) : stock.demand) === 0;
  const routes = canAct ? getLogisticsRoutes(gameState, player.id) : [];
  const delivered = logistics.deliveries[player.id] ?? 0;
  const finalRound = isFinalLogisticsRound(gameState);
  const me = mine ? undefined : gameState.players.find(p => p.id === myPlayerId);
  const target = cargo && cargo.destinationTileId === player.position;
  const submit: Submit = (action, after) => {
    if (!canAct || inFlight.current) return;
    inFlight.current = true; setBusy(true);
    const release = () => { inFlight.current = false; setBusy(false); };
    onAction(action, release, () => { release(); after?.(); });
  };
  const submitWithReceipt: Submit = (action, after) => submit(action, () => {
    if (action.type !== 'END_TURN' && cargo && !document.hidden) setReceiptBooking(cargo.bookingId);
    after?.();
  });
  const deliveryTarget = getLogisticsDeliveryTarget(gameState);
  const unloadButton = unload && cargo && <button ref={unloadRef} type="button" className="chart-button freight-handling"
    data-cargo-action="UNLOAD_CARGO" disabled={busy} onClick={() => submit(unload.action)}><Truck aria-hidden="true" />
    {cargo.kind === 'empty'
      ? pick({ en: 'Discharge Empty Container', vi: 'Dỡ container rỗng', ko: '공컨테이너 하역', zh: '卸下空箱' })
      : pick({ en: 'Discharge Laden Cargo', vi: 'Dỡ hàng lên xe', ko: '적재 화물 하역', zh: '卸货装车' })}
    {payable != null && <strong>+${payable}M</strong>}</button>;
  const booking = <CargoBooking state={gameState} player={player} busy={busy} submit={submit} {...planning} />;
  return <section className="freight-desk" aria-label={pick({ en: 'Logistics Dispatch', vi: 'Điều độ vận tải', ko: '물류 배선', zh: '物流调度' })} data-captain={player.id} data-berth={player.position}>
    <header className="freight-desk-header">
      <div><h2>{pick({ en: 'Logistics Dispatch', vi: 'Điều độ vận tải', ko: '물류 배선', zh: '物流调度' })}</h2><p>{finalRound
        ? pick({
            en: 'Final Round · If deliveries are tied, highest earnings win.',
            vi: 'Vòng cuối · Nếu bằng số lô đã giao, cước cao hơn thắng.',
            ko: '최종 라운드 · 배송 수가 같으면 총 수익이 높은 팀이 우승합니다.',
            zh: '最终回合 · 若交付数相同，总运费更高者获胜。',
          })
        : pick({
            en: `Deliver ${deliveryTarget} containers to trigger final round.`,
            vi: `Giao ${deliveryTarget} container để mở vòng cuối.`,
            ko: `컨테이너 ${deliveryTarget}건 배송 시 최종 라운드 시작.`,
            zh: `交付 ${deliveryTarget} 个集装箱即可触发最终回合。`,
          })}</p></div>
      <span className="freight-progress"><Container aria-hidden="true" /><span className="sr-only">{pick({ en: 'Delivered ', vi: 'Đã giao ', ko: '배송 완료 ', zh: '已交付 ' })}</span>
        {delivered > deliveryTarget
          ? pick({ en: `${delivered} shipments`, vi: `${delivered} lô`, ko: `${delivered}건`, zh: `${delivered} 票` })
          : `${delivered}/${deliveryTarget}`}</span>
    </header>
    <TenderDesk state={gameState} viewerId={myPlayerId} canAct={canAct} busy={busy} is3D={is3D} submit={submit} />
    <div className="freight-berth">
      <MapPin aria-hidden="true" />
      {isPawnMoving ? (
        <span>{pick({ en: 'Status ', vi: 'Hành trình ', ko: '상태 ', zh: '状态 ' })}<strong>{pick({ en: 'Underway to berth…', vi: 'Đang cập bến…', ko: '입항 중…', zh: '正在靠泊…' })}</strong></span>
      ) : (
        <>
          <span>{pick({ en: 'Current Berth ', vi: 'Bến hiện tại ', ko: '현재 선석 ', zh: '当前泊位 ' })}<strong>{locationName}</strong></span>
          <span className="freight-port-code">{location.code}</span>
        </>
      )}
    </div>
    {!isPawnMoving && stock && <Stock stock={stock} lang={lang} />}
    <EarlyTruckDesk state={gameState} player={player} canAct={canAct} busy={busy} submit={submit} />
    {cargo ? <CargoTicket state={gameState} player={player} lang={lang} /> : <p className="freight-empty"><Container aria-hidden="true" />{pick({ en: 'Empty Cargo Hold', vi: 'Khoang tàu trống', ko: '빈 선창', zh: '货舱为空' })}</p>}
    {cargo && <ImportTruckDesk state={gameState} playerId={player.id} myPlayerId={myPlayerId} onAction={onAction} />}
    {canAct && (cargo ? <>
      {unloadButton && dockCargoTarget ? createPortal(unloadButton, dockCargoTarget) : unloadButton}
      {dischargeBonus > 0 && (
        <p className="freight-note freight-discharge-bonus">
          {tenderReceiver && pick({ en: 'Shipper has designated private facility. ', vi: 'Chủ hàng có chỗ nhận riêng. ', ko: '화주 전용 하역장 배정. ', zh: '货主已安排专属接收位。' })}
          {pick({
            en: `Total includes $${dischargeBonus}M contract bonus.`,
            vi: `Tổng thu đã gồm $${dischargeBonus}M phụ phí hợp đồng.`,
            ko: `계약 보너스 $${dischargeBonus}M이 포함된 총액입니다.`,
            zh: `总收入已包含 $${dischargeBonus}M 合同奖励。`,
          })}
        </p>
      )}
      {unload && <StreetTurnOption state={gameState} playerId={player.id} placement="desk" busy={busy} onChoose={submitWithReceipt} />}
      {target && !unload && (
        <p className="freight-note">
          {cargo.kind === 'empty'
            ? pick({ en: 'Berth has sufficient empty equipment.', vi: 'Bến đã đủ vỏ rỗng.', ko: '이 선석의 공컨 재고가 충분합니다.', zh: '该泊位空箱已充足。' })
            : pick({ en: 'No appointment trucks available.', vi: 'Bến đã hết xe chờ nhận hàng.', ko: '대기 중인 수입 트럭이 없습니다.', zh: '该泊位暂无空闲提货卡车。' })}
          {' '}
          {pick({ en: 'You may change destination.', vi: 'Bạn có thể đổi cảng đích.', ko: '목적항을 변경할 수 있습니다.', zh: '你可以更改目的港。' })}
        </p>
      )}
      <ChangeDestination key={cargo.bookingId} choices={getCargoRedirections(gameState, player.id)} booked={cargo}
        state={gameState} busy={busy} submit={submit} lang={lang} {...planning} />
    </> : dockCargoTarget && opportunity?.action.type === 'LOAD_CARGO'
      ? createPortal(
        <details className="chart-dock-booking">
          <summary><Container size={17} aria-hidden="true" />{pick({ en: 'Choose cargo to load', vi: 'Chọn lô hàng để xếp', ko: '선적할 화물 선택', zh: '选择要装载的货物' })}</summary>
          {booking}
        </details>, dockCargoTarget)
      : booking)}
    {canAct && gameState.phase === 'AWAITING_SAIL' && !!routes.length && <Sailing key={cargo?.destinationTileId ?? 'empty'} state={gameState} player={player}
      routes={routes} busy={busy} submit={submit} lang={lang} />}
    {canAct && <FeederSailing key={player.position} state={gameState} captain={player} busy={busy} submit={submit}
      onOpenChart={() => onOpenFeederChart(player.id, player.position)} />}
    {showSettlement && <div ref={settlementRef} tabIndex={-1} role="region" aria-label={pick({ en: 'Discharge Receipt', vi: 'Biên nhận dỡ hàng', ko: '하역 영수증', zh: '卸货回执' })} data-desk-settlement>
      <PortDeliverySlip event={receipt} captainName={localizeBotName(player.name, lang)} is3D={is3D} />
    </div>}
    {canAct && (gameState.phase === 'AWAITING_SAIL' || gameState.phase === 'END_OF_TURN') &&
      <FinalPortCallEnd state={gameState} playerId={player.id} remainingSeconds={remainingSeconds} busy={busy} submit={submitWithReceipt} />}
    {mine && isPawnMoving && <p className="freight-wait" role="status">{pick({ en: 'Vessel is underway to berth…', vi: 'Tàu đang di chuyển cập bến cảng…', ko: '선박이 선석으로 이동 중…', zh: '船只正在驶向泊位…' })}</p>}
    {!mine && !gameState.winnerId && (
      <p className="freight-wait" role="status">
        {pick({
          en: `Waiting for ${localizeBotName(player.name, lang)} to dispatch vessel.`,
          vi: `Đang chờ ${localizeBotName(player.name, lang)} điều độ tàu.`,
          ko: `${localizeBotName(player.name, lang)}의 선박 배선 대기 중.`,
          zh: `正在等待 ${localizeBotName(player.name, lang)} 调度船只。`,
        })}
      </p>
    )}
    <BackhaulDesk state={gameState} viewerId={myPlayerId} busy={busy} submit={submit} />
    {receipt && !showSettlement && <div className="freight-receipt-wrap"><p className="freight-receipt"><Check aria-hidden="true" />
      <span>
        {receipt.reeferDueRound !== undefined
          ? pick({ en: 'Delivered reefer', vi: 'Đã giao hàng lạnh', ko: '냉동 화물 배송 완료', zh: '已交付冷箱' })
          : receipt.kind === 'empty'
            ? pick({ en: 'Delivered empty container', vi: 'Đã giao container rỗng', ko: '공컨테이너 배송 완료', zh: '已交付空箱' })
            : pick({ en: 'Delivered laden cargo', vi: 'Đã giao hàng xuất', ko: '수출 화물 배송 완료', zh: '已交付重箱' })}
        {' · '}{portLabel(receipt.originTileId, lang)} → {portLabel(receipt.tileId, lang)}
      </span>
      <strong>{pick({ en: 'Total ', vi: 'Tổng ', ko: '총액 ', zh: '总计 ' })}+${getVoyagePayment(receipt)}M</strong></p>
      {receipt.streetTurn && (
        <p className="freight-note" data-street-turn-summary>
          {pick({
            en: `Street-turn added +1 export lot at ${portLabel(receipt.tileId, lang)}.`,
            vi: `Đã chuyển thẳng vỏ để đóng thêm 1 lô hàng xuất tại ${portLabel(receipt.tileId, lang)}.`,
            ko: `${portLabel(receipt.tileId, lang)}에서 스트리트 턴으로 수출 +1로트 추가.`,
            zh: `在 ${portLabel(receipt.tileId, lang)} 通过原地回用新增 +1 批出口货。`,
          })}
        </p>
      )}
      <WaybillAmendment booking={receipt} />
      <ReeferReceipt bonus={receipt.reeferBonus} />
      {!!receipt.tenderBonus && <span className="freight-contract-paid" data-paid-contract-bonus={receipt.tenderBonus}>{pick({ en: 'Contract bonus paid ', vi: 'Đã nhận phụ phí hợp đồng ', ko: '계약 보너스 수령 ', zh: '已获合同奖励 ' })}<strong>+${receipt.tenderBonus}M</strong></span>}
      {!!receipt.backhaulBonus && <span className="freight-contract-paid">{pick({ en: 'Backhaul bonus paid ', vi: 'Đã nhận phụ phí chiều về ', ko: '복화물 보너스 수령 ', zh: '已获回程奖励 ' })}<strong>+${receipt.backhaulBonus}M</strong></span>}
    </div>}
    {me?.cargo && <p className="freight-own-cargo">{pick({ en: 'Your cargo ', vi: 'Hàng của bạn ', ko: '내 화물 ', zh: '你的货物 ' })}<strong>{portLabel(me.cargo.originTileId, lang)} → {portLabel(me.cargo.destinationTileId, lang)}</strong></p>}
  </section>;
}

interface FreightDeskProps extends DeskProps {
  marketOpen: boolean;
  onOpenMarket: () => void;
  onCloseMarket: () => void;
  onInspectPort: (tileId: number) => void;
}

export function FreightDesk({ marketOpen, onOpenMarket, onCloseMarket, onInspectPort, ...props }: FreightDeskProps) {
  const { gameState, myPlayerId } = props;
  const player = gameState.players[gameState.activePlayerIndex];
  const [saved, setSaved] = useState<{ scope: string; draft: DestinationDraft }>();
  const watch = useWatchPlan(gameState, myPlayerId ?? '');
  const [marketFromCard, setMarketFromCard] = useState(false);
  const focusSaved = useRef(false);
  useLayoutEffect(() => {
    if (!focusSaved.current || marketOpen) return;
    focusSaved.current = false;
    if (!document.hidden) document.querySelector<HTMLElement>('[data-watch-card][tabindex="-1"]')?.focus();
  }, [marketOpen, watch.drawing]);
  if (!gameState.logistics || !player) return null;
  // Drafts belong to a particular turn, berth and manifest, including a newly emptied hold.
  const scope = [gameState.roomId, gameState.turnCount, player.id, player.position, player.lastDelivery?.bookingId,
    player.cargo?.bookingId, player.cargo?.destinationTileId].join('/');
  const draft = saved?.scope === scope ? saved.draft : { service: getDefaultBookingService(gameState, player.id) };
  const editDraft = (next: DestinationDraft) => setSaved({ scope, draft: next });
  const marketService = marketFromCard && watch.plan && watch.plan.service !== 'redirect' ? watch.plan.service : draft.service;
  function closeMarket() {
    setMarketFromCard(false);
    onCloseMarket();
  }
  function clearWatchPlan() {
    watch.clear();
    requestAnimationFrame(() => {
      if (document.activeElement === document.body && !document.hidden) {
        (document.querySelector<HTMLElement>('[data-watch-market]') ??
          props.dockCargoTarget?.querySelector<HTMLElement>('summary') ??
          document.querySelector<HTMLElement>('.freight-desk [data-cargo-market]'))?.focus();
      }
    });
  }
  function confirmWatchPlan() {
    const destination = watch.plan?.tileId;
    watch.confirm(props.onAction, () => requestAnimationFrame(() => {
      if (document.hidden || document.activeElement !== document.body || document.querySelector('dialog[open]')) return;
      const desk = document.querySelector<HTMLElement>('.freight-desk');
      const ticket = desk?.querySelector<HTMLElement>('.freight-ticket');
      if (desk?.dataset.captain === myPlayerId && ticket?.dataset.bookedPort === String(destination)) ticket.focus();
    }));
  }

  return <>
    {myPlayerId && <WatchPlanCard key={watch.drawing} state={gameState} playerId={myPlayerId}
      plan={watch.plan} resolution={watch.resolution} animate={watch.drawing > 0 && watch.resolution?.status === 'waiting'}
      busy={watch.busy} onClear={clearWatchPlan} onConfirm={confirmWatchPlan}
      onOpenMarket={() => { setMarketFromCard(true); onOpenMarket(); }} />}
    <CaptainDesk key={player.id} {...props} player={player} draft={draft} editDraft={editDraft} onOpenMarket={onOpenMarket} />
    {marketOpen && !gameState.winnerId && <FreightMarketBoard gameState={gameState} myPlayerId={myPlayerId}
      onClose={closeMarket} onSelectPort={onInspectPort} service={marketService} savedWatchPlan={watch.plan}
      onSaveWatchPlan={(service, tileId) => {
        if (watch.save(service, tileId)) {
          focusSaved.current = true;
          closeMarket();
        }
      }}
      onPlanPort={(tileId, service) => {
        if (watch.plan) watch.clear();
        const redirectOpen = service === 'redirect';
        const bookingPanel = props.dockCargoTarget?.querySelector<HTMLDetailsElement>('.chart-dock-booking');
        if (!redirectOpen && bookingPanel) bookingPanel.open = true;
        editDraft({ service: service === 'redirect' ? draft.service : service, redirectOpen, tileId, fromMarket: true });
        closeMarket();
      }} />}
  </>;
}
