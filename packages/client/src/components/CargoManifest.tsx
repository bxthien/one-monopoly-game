import { useId, useLayoutEffect, useRef, useState } from 'react';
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
import { localizePlayerName } from './PlayerSidebar.js';

interface DeskProps {
  gameState: GameState;
  myPlayerId: string | null;
  is3D: boolean;
  onOpenFeederChart: (captainId: string, originTileId: number) => void;
  remainingSeconds?: number;
  isPawnMoving?: boolean;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
}

type PortStock = NonNullable<GameState['logistics']>['ports'][number];
const distance = new Intl.NumberFormat('vi-VN');
const distanceEn = new Intl.NumberFormat('en-US');

function portLabel(tileId: number, isVi: boolean) {
  const g = port(tileId);
  return isVi ? g.name : g.nameEn;
}

function Stock({ stock, isVi }: { stock: PortStock; isVi: boolean }) {
  return (
    <dl className="freight-stock">
      <div><dt>{isVi ? 'Xe chở hàng xuất' : 'Export Trucks'}</dt><dd>{stock.supply}</dd></div>
      <div><dt>{isVi ? 'Xe nhận hàng nhập' : 'Import Trucks'}</dt><dd>{stock.demand}</dd></div>
      <div><dt>{isVi ? 'Vỏ rỗng tại bến' : 'Empty Containers'}</dt><dd>{stock.empties}
        <small>{stock.empties > stock.emptyTarget
          ? (isVi ? `dư ${stock.empties - stock.emptyTarget}` : `+${stock.empties - stock.emptyTarget} surplus`)
          : getEmptyNeed(stock)
            ? (isVi ? `thiếu ${getEmptyNeed(stock)}` : `-${getEmptyNeed(stock)} needed`)
            : (isVi ? 'đủ' : 'balanced')}</small>
      </dd></div>
    </dl>
  );
}

function ChangeDestination({ choices, booked, state, busy, submit, draft, editDraft, onOpenMarket, isVi }: {
  choices: ReturnType<typeof getCargoRedirections>; booked: NonNullable<Player['cargo']>; state: GameState; busy: boolean; submit: Submit; isVi: boolean;
} & DraftControls) {
  const open = !!draft.redirectOpen;
  const fieldId = useId();
  const playerId = state.players[state.activePlayerIndex].id;
  const choice = choices.find(b => b.tileId === draft.tileId) ?? choices.find(b => getTenderBonus(state, playerId, b.tileId, booked.kind)) ?? choices[0];
  return (
    <div className="freight-amend">
      <button type="button" className="freight-link" aria-expanded={open} aria-controls={fieldId}
        onClick={() => editDraft({ service: draft.service, redirectOpen: !open })}><Route aria-hidden="true" />{open ? (isVi ? 'Hủy đổi cảng đích' : 'Cancel Diversion') : (isVi ? 'Đổi cảng đích' : 'Change Destination')}</button>
      {open && <div className="freight-amend-form" id={fieldId}>
        <strong lang="en">Change of Destination (COD)</strong>
        {booked.reeferDueRound !== undefined && <p className="freight-note">{isVi ? `Hàng lạnh chỉ đổi sang cảng có kho lạnh. Hạn giao vẫn là vòng ${booked.reeferDueRound}.` : `Reefer cargo requires cold-storage ports. Deadline stays Round ${booked.reeferDueRound}.`}</p>}
        {choice ? <>
          <PortSelect label={isVi ? 'Cảng đích mới của lô hàng' : 'New destination port'} value={choice.tileId} purpose="redirect"
            onChange={tileId => editDraft({ service: draft.service, redirectOpen: true, tileId })} onOpenMarket={onOpenMarket} focusDraft={draft.fromMarket ? draft : undefined}
            options={choices.map(b => ({ tileId: b.tileId, description: receiving(state, playerId, b.tileId, booked.kind) }))} />
          <DiversionComparison state={state} playerId={playerId} currentId={booked.destinationTileId} proposedId={choice.tileId} />
          <button type="button" className="chart-button freight-handling" disabled={busy} data-cargo-action="CHANGE_DESTINATION"
            onClick={() => submit(choice.action, () => editDraft({ service: draft.service }))}><Check aria-hidden="true" />{isVi ? 'Xác nhận đổi cảng đích' : 'Confirm Diversion'}</button>
        </> : <p className="freight-note">{isVi ? 'Chưa có bến khác nhận được lô hàng này.' : 'No other ports can receive this cargo.'}</p>}
      </div>}
    </div>
  );
}

function Sailing({ state, player, busy, routes, submit, isVi }: {
  state: GameState; player: Player; busy: boolean; routes: ReturnType<typeof getLogisticsRoutes>; submit: Submit; isVi: boolean;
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
  let arrivalNote = isVi ? 'Ghé bến, giữ hàng trên tàu' : 'Call port, keep cargo onboard';
  if (choice.tileId === preferred) {
    if (!choice.quote) arrivalNote = isVi ? 'Bến đích đã hết chỗ nhận' : 'Destination berth full';
    else if (appointment?.destinationTileId === choice.tileId && appointment.throughRound >= state.turnCount) {
      arrivalNote = isVi ? `Xe nhận đã giữ đến hết vòng ${appointment.throughRound}` : `Import truck reserved through Round ${appointment.throughRound}`;
    } else arrivalNote = tenderSlot ? (isVi ? 'Chỗ nhận riêng của chủ hàng' : 'Dedicated shipper receiver') : (isVi ? 'Đến cảng đã đặt' : 'Booked destination');
  }
  const contents = <>
    <PortSelect label={isVi ? 'Cảng ghé tiếp theo của tàu' : 'Next port of call'} value={choice.tileId} purpose="destination" onChange={setChosen}
      options={routes.map(r => ({ tileId: r.tileId, description: isVi ? `${r.supply} xe xuất · ${r.demand} xe nhận` : `${r.supply} export · ${r.demand} import` }))} />
    <div className="freight-terms">
      <span>{player.cargo ? arrivalNote
        : (isVi ? `${state.logistics!.ports[choice.tileId].empties} vỏ rỗng tại bến` : `${state.logistics!.ports[choice.tileId].empties} empties at berth`)}</span>
      <Quote nm={choice.distanceNm} reward={choice.quote?.reward} />
    </div>
    {feederDistance !== null && preferred !== undefined && <p className="freight-feeder-preview" data-feeder-preview={preferred}>
      <Route aria-hidden="true" />
      <span>{isVi
        ? <>Từ {portLabel(choice.tileId, true)}, bạn có thể dùng chuyến nối cảng đến <strong>{portLabel(preferred, true)}</strong> · {distance.format(feederDistance)} hải lý.</>
        : <>From {portLabel(choice.tileId, false)}, a feeder connects to <strong>{portLabel(preferred, false)}</strong> · {distanceEn.format(feederDistance)} nm.</>}</span>
    </p>}
    <ContractRate amount={bonus} />
    <button type="button" className="chart-button freight-sail" disabled={busy} data-cargo-action="SAIL_TO_PORT"
      onClick={() => submit(choice.action)}><Ship aria-hidden="true" />{isVi ? `Khởi hành đến ${portLabel(choice.tileId, true)}` : `Sail to ${portLabel(choice.tileId, false)}`}</button>
  </>;
  if (!player.cargo) {
    const canBookHere = getCargoBookings(state, player.id, 'laden').length > 0 || getCargoBookings(state, player.id, 'empty').length > 0;
    if (!canBookHere) return <div className="freight-sailing">{contents}</div>;
    return <details className="freight-empty-sailing"><summary><Ship aria-hidden="true" />{isVi ? 'Chạy tàu không chở hàng' : 'Sail in Ballast (Empty)'}</summary>{contents}</details>;
  }
  return <div className="freight-sailing">{contents}</div>;
}

function CargoTicket({ state, player, isVi }: { state: GameState; player: Player; isVi: boolean }) {
  const cargo = player.cargo!;
  const quote = getFreightQuote(cargo.originTileId, cargo.destinationTileId, cargo.kind);
  const cargoLabel = cargo.reeferDueRound !== undefined
    ? (isVi ? 'Hàng lạnh' : 'Reefer Cargo')
    : isVi ? typeName(cargo.kind) : (cargo.kind === 'empty' ? 'Empty Container' : 'Laden Container');
  return <div className="freight-ticket" role="group" aria-label={isVi ? 'Vận đơn đang chở' : 'Active Waybill'} tabIndex={-1}
    data-booked-port={cargo.destinationTileId} data-cargo-kind={cargo.kind}>
    <div className="freight-ticket-type">{cargo.reeferDueRound !== undefined ? <Snowflake aria-hidden="true" /> : <Container aria-hidden="true" />}
      <span>{isVi ? `Trên tàu · ${cargoLabel}` : `Onboard · ${cargoLabel}`}</span></div>
    <div className="freight-ticket-route"><strong>{portLabel(cargo.originTileId, isVi)}</strong><ArrowRight aria-label={isVi ? 'đến' : 'to'} />
      <strong>{portLabel(cargo.destinationTileId, isVi)}</strong></div>
    <WaybillAmendment booking={cargo} />
    {quote && <Quote nm={quote.distanceNm} reward={quote.reward} />}
    <ReeferDeadline booking={cargo} round={state.turnCount} />
    <ContractRate amount={getTenderBonus(state, player.id, cargo.destinationTileId, cargo.kind)} />
  </div>;
}

function CaptainDesk({ gameState, myPlayerId, is3D, remainingSeconds, isPawnMoving, onAction, onOpenFeederChart, player, ...planning }: DeskProps & DraftControls & { player: Player }) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const [busy, setBusy] = useState(false);
  const [receiptBooking, setReceiptBooking] = useState<number | null>(null);
  const settlementRef = useRef<HTMLDivElement>(null);
  const unloadRef = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const logistics = gameState.logistics!;
  const mine = player.id === myPlayerId;
  const canAct = mine && !gameState.winnerId && !player.isBankrupt && !isPawnMoving;
  const location = port(player.position);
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
  return <section className="freight-desk" aria-label={isVi ? 'Điều độ vận tải' : 'Logistics Dispatch'} data-captain={player.id} data-berth={player.position}>
    <header className="freight-desk-header">
      <div><h2>{isVi ? 'Điều độ vận tải' : 'Logistics Dispatch'}</h2><p>{finalRound
        ? (isVi ? 'Vòng cuối · Nếu bằng số lô đã giao, cước cao hơn thắng.' : 'Final Round · If deliveries are tied, highest earnings win.')
        : (isVi ? `Giao ${getLogisticsDeliveryTarget(gameState)} container để mở vòng cuối.` : `Deliver ${getLogisticsDeliveryTarget(gameState)} containers to trigger final round.`)}</p></div>
      <span className="freight-progress"><Container aria-hidden="true" /><span className="sr-only">{isVi ? 'Đã giao ' : 'Delivered '}</span>
        {delivered > getLogisticsDeliveryTarget(gameState) ? (isVi ? `${delivered} lô` : `${delivered} shipments`) : `${delivered}/${getLogisticsDeliveryTarget(gameState)}`}</span>
    </header>
    <TenderDesk state={gameState} viewerId={myPlayerId} canAct={canAct} busy={busy} is3D={is3D} submit={submit} />
    <div className="freight-berth">
      <MapPin aria-hidden="true" />
      {isPawnMoving ? (
        <span>{isVi ? 'Hành trình ' : 'Status '}<strong>{isVi ? 'Đang cập bến…' : 'Underway to berth…'}</strong></span>
      ) : (
        <>
          <span>{isVi ? 'Bến hiện tại ' : 'Current Berth '}<strong>{isVi ? location.name : location.nameEn}</strong></span>
          <span className="freight-port-code">{location.code}</span>
        </>
      )}
    </div>
    {!isPawnMoving && stock && <Stock stock={stock} isVi={isVi} />}
    <EarlyTruckDesk state={gameState} player={player} canAct={canAct} busy={busy} submit={submit} />
    {cargo ? <CargoTicket state={gameState} player={player} isVi={isVi} /> : <p className="freight-empty"><Container aria-hidden="true" />{isVi ? 'Khoang tàu trống' : 'Empty Cargo Hold'}</p>}
    {cargo && <ImportTruckDesk state={gameState} playerId={player.id} myPlayerId={myPlayerId} onAction={onAction} />}
    {canAct && (cargo ? <>
      {unload && <button ref={unloadRef} type="button" className="chart-button freight-handling" data-cargo-action="UNLOAD_CARGO" disabled={busy}
        onClick={() => submit(unload.action)}><Truck aria-hidden="true" />{isVi ? `Dỡ ${cargo.kind === 'empty' ? 'container rỗng' : 'hàng lên xe'}` : `Discharge ${cargo.kind === 'empty' ? 'Empty Container' : 'Laden Cargo'}`}{payable != null && <strong>+${payable}M</strong>}</button>}
      {dischargeBonus > 0 && (
        <p className="freight-note freight-discharge-bonus">{tenderReceiver && (isVi ? 'Chủ hàng có chỗ nhận riêng. ' : 'Shipper has designated private facility. ')}{isVi ? `Tổng thu đã gồm $${dischargeBonus}M phụ phí hợp đồng.` : `Total includes $${dischargeBonus}M contract bonus.`}</p>
      )}
      {unload && <StreetTurnOption state={gameState} playerId={player.id} placement="desk" busy={busy} onChoose={submitWithReceipt} />}
      {target && !unload && <p className="freight-note">{isVi ? (cargo.kind === 'empty' ? 'Bến đã đủ vỏ rỗng.' : 'Bến đã hết xe chờ nhận hàng.') : (cargo.kind === 'empty' ? 'Berth has sufficient empty equipment.' : 'No appointment trucks available.')} {isVi ? 'Bạn có thể đổi cảng đích.' : 'You may change destination.'}</p>}
      <ChangeDestination key={cargo.bookingId} choices={getCargoRedirections(gameState, player.id)} booked={cargo}
        state={gameState} busy={busy} submit={submit} isVi={isVi} {...planning} />
    </> : <CargoBooking state={gameState} player={player} busy={busy} submit={submit} {...planning} />)}
    {canAct && gameState.phase === 'AWAITING_SAIL' && !!routes.length && <Sailing key={cargo?.destinationTileId ?? 'empty'} state={gameState} player={player}
      routes={routes} busy={busy} submit={submit} isVi={isVi} />}
    {canAct && <FeederSailing key={player.position} state={gameState} captain={player} busy={busy} submit={submit}
      onOpenChart={() => onOpenFeederChart(player.id, player.position)} />}
    {showSettlement && <div ref={settlementRef} tabIndex={-1} role="region" aria-label={isVi ? 'Biên nhận dỡ hàng' : 'Discharge Receipt'} data-desk-settlement>
      <PortDeliverySlip event={receipt} captainName={localizePlayerName(player.name, isVi)} is3D={is3D} />
    </div>}
    {canAct && (gameState.phase === 'AWAITING_SAIL' || gameState.phase === 'END_OF_TURN') &&
      <FinalPortCallEnd state={gameState} playerId={player.id} remainingSeconds={remainingSeconds} busy={busy} submit={submitWithReceipt} />}
    {mine && isPawnMoving && <p className="freight-wait" role="status">{isVi ? 'Tàu đang di chuyển cập bến cảng…' : 'Vessel is underway to berth…'}</p>}
    {!mine && !gameState.winnerId && <p className="freight-wait" role="status">{isVi ? `Đang chờ ${player.name} điều độ tàu.` : `Waiting for ${localizePlayerName(player.name, false)} to dispatch vessel.`}</p>}
    <BackhaulDesk state={gameState} viewerId={myPlayerId} busy={busy} submit={submit} />
    {receipt && !showSettlement && <div className="freight-receipt-wrap"><p className="freight-receipt"><Check aria-hidden="true" /><span>{isVi ? `Đã giao ${receipt.reeferDueRound !== undefined ? 'hàng lạnh' : typeName(receipt.kind).toLocaleLowerCase('vi')}` : `Delivered ${receipt.reeferDueRound !== undefined ? 'reefer' : receipt.kind === 'empty' ? 'empty container' : 'laden cargo'}`} · {portLabel(receipt.originTileId, isVi)} → {portLabel(receipt.tileId, isVi)}</span><strong>{isVi ? 'Tổng ' : 'Total '}+${getVoyagePayment(receipt)}M</strong></p>
      {receipt.streetTurn && <p className="freight-note" data-street-turn-summary>{isVi ? `Đã chuyển thẳng vỏ để đóng thêm 1 lô hàng xuất tại ${portLabel(receipt.tileId, true)}.` : `Street-turn added +1 export lot at ${portLabel(receipt.tileId, false)}.`}</p>}
      <WaybillAmendment booking={receipt} />
      <ReeferReceipt bonus={receipt.reeferBonus} />
      {!!receipt.tenderBonus && <span className="freight-contract-paid" data-paid-contract-bonus={receipt.tenderBonus}>{isVi ? 'Đã nhận phụ phí hợp đồng ' : 'Contract bonus paid '}<strong>+${receipt.tenderBonus}M</strong></span>}
      {!!receipt.backhaulBonus && <span className="freight-contract-paid">{isVi ? 'Đã nhận phụ phí chiều về ' : 'Backhaul bonus paid '}<strong>+${receipt.backhaulBonus}M</strong></span>}
    </div>}
    {me?.cargo && <p className="freight-own-cargo">{isVi ? 'Hàng của bạn ' : 'Your cargo '}<strong>{portLabel(me.cargo.originTileId, isVi)} → {portLabel(me.cargo.destinationTileId, isVi)}</strong></p>}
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
        document.querySelector<HTMLElement>('[data-watch-market], .freight-desk [data-cargo-market]')?.focus();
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
        editDraft({ service: service === 'redirect' ? draft.service : service, redirectOpen, tileId, fromMarket: true });
        closeMarket();
      }} />}
  </>;
}
