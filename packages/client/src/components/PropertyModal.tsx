import React, { useId, useLayoutEffect, useRef } from 'react';
import {
  BOARD_TILES,
  BoardTile,
  GameAction,
  GameState,
  GREEN_FLEET_COST,
  GREEN_FLEET_ESG_BONUS,
  getTradeRestriction,
  getEmptyNeed,
  getImportTruckReservation,
  getPortTruckSchedule,
  getReserveImportTruckAction,
  type PortTruckSchedule,
  type PortStock,
  LOOP_GROUPS_CONFIG,
  OneMonopolyEngine,
} from '@one-monopoly/shared';
import { TokenBadge } from './TokenBadge.js';
import { TerminalCargoExchange } from './TerminalCargoExchange.js';
import { PortDeliverySlip, PortLoadingSlip } from './PortDeliverySlip.js';
import { TerminalOutboundBooking } from './TerminalOutboundBooking.js';
import { ImportTruckDesk } from './ImportTruckDesk.js';
import { TruckAppointmentNotice } from './TruckAppointmentNotice.js';
import type { SubscribeBoard } from '../hooks/useSocket.js';
import { getPortCallCargo, getPortCallLoad } from './ports/portCallCargo.js';
import type { PortDischarge, PortLoad } from './ports/portArrival.js';
import { ScheduledOperations } from './TruckTimetable.js';
import { BoardDialog } from './BoardDialog.js';
import { PortMiniature } from './ports/PortMiniature.js';
import { localizePort, portGuide, type PortGuide } from './ports/portGuide.js';
import { getPortTender, type PortTenderNotice } from './ports/portTender.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName, localizeGroupName, localizeTileName } from '../i18n/helpers.js';
import { X, Building2, TrendingDown, DollarSign, ShieldAlert, Leaf, Handshake, Truck, Container } from 'lucide-react';

function getRentSchedule(tile: BoardTile, lang: Language): [string, string][] {
  if (tile.type === 'PORT' && tile.rentTiers) {
    const [base, one, two, three, four, terminal] = tile.rentTiers;
    return [
      [pickText(lang, { en: 'Base port fee', vi: 'Phí cước cơ bản', ko: '기본 입항료', zh: '基础港务费' }), `$${base}M`],
      [pickText(lang, { en: 'Full loop set (unimproved)', vi: 'Trọn bộ tuyến, chưa xây', ko: '풀 세트 (미증설)', zh: '整套航线（未升级）' }), `$${base * 2}M`],
      [pickText(lang, { en: '1 Magenta Container Lot', vi: '1 lô Container Magenta', ko: '마젠타 컨테이너 1로트', zh: '1 组洋红集装箱' }), `$${one}M`],
      [pickText(lang, { en: '2 Magenta Container Lots', vi: '2 lô Container Magenta', ko: '마젠타 컨테이너 2로트', zh: '2 组洋红集装箱' }), `$${two}M`],
      [pickText(lang, { en: '3 Magenta Container Lots', vi: '3 lô Container Magenta', ko: '마젠타 컨테이너 3로트', zh: '3 组洋红集装箱' }), `$${three}M`],
      [pickText(lang, { en: '4 Magenta Container Lots', vi: '4 lô Container Magenta', ko: '마젠타 컨테이너 4로트', zh: '4 组洋红集装箱' }), `$${four}M`],
      [pickText(lang, { en: 'ONE Innovation (24K TEU)', vi: 'Siêu tàu ONE Innovation (24K TEU)', ko: 'ONE Innovation 초대형선 (24K TEU)', zh: 'ONE Innovation 巨轮 (24K TEU)' }), `$${terminal}M`],
    ];
  }
  if (tile.type === 'SERVICE_LINE') {
    return [
      [pickText(lang, { en: '1 Service Line owned', vi: 'Sở hữu 1 tuyến', ko: '서비스 노선 1개 보유', zh: '拥有 1 条航线' }), '$25M'],
      [pickText(lang, { en: '2 Service Lines owned', vi: 'Sở hữu 2 tuyến', ko: '서비스 노선 2개 보유', zh: '拥有 2 条航线' }), '$50M'],
      [pickText(lang, { en: '3 Service Lines owned', vi: 'Sở hữu 3 tuyến', ko: '서비스 노선 3개 보유', zh: '拥有 3 条航线' }), '$100M'],
      [pickText(lang, { en: 'All 4 Global Lines owned', vi: 'Trọn bộ 4 tuyến toàn cầu', ko: '글로벌 4개 노선 전부 보유', zh: '拥有全部 4 条全球航线' }), '$200M'],
    ];
  }
  if (tile.type === 'INFRA') {
    return [
      [pickText(lang, { en: '1 Platform owned', vi: 'Sở hữu 1 nền tảng', ko: '플랫폼 1개 보유', zh: '拥有 1 座平台' }), pickText(lang, { en: '4 × dice sum', vi: '4 × tổng xúc xắc', ko: '4 × 주사위 합', zh: '4 × 骰子点数之和' })],
      [pickText(lang, { en: 'Both Platforms owned', vi: 'Sở hữu cả 2 nền tảng', ko: '플랫폼 2개 모두 보유', zh: '拥有全部 2 座平台' }), pickText(lang, { en: '10 × dice sum', vi: '10 × tổng xúc xắc', ko: '10 × 주사위 합', zh: '10 × 骰子点数之和' })],
    ];
  }
  return [];
}

function TerminalQueue({ quantity, direction, lang }: { quantity: number; direction: 'export' | 'import'; lang: Language }) {
  const label = direction === 'export'
    ? pickText(lang, { en: 'Export Trucks', vi: 'Xe chở hàng xuất', ko: '수출 트럭', zh: '出口卡车' })
    : pickText(lang, { en: 'Available Import Trucks', vi: 'Xe nhận hàng còn trống', ko: '대기 중인 수입 트럭', zh: '空闲提货卡车' });
  const unit = pickText(lang, {
    en: quantity === 1 ? 'truck' : 'trucks',
    vi: 'xe',
    ko: '대',
    zh: '辆',
  });
  return (
    <div className="terminal-queue" data-direction={direction}>
      <dt>{label}</dt>
      <dd>
        <span className="terminal-trucks" aria-hidden="true">
          {Array.from({ length: Math.min(quantity, 5) }, (_, index) => <Truck key={index} />)}
        </span>
        <strong>{quantity} {unit}</strong>
      </dd>
    </div>
  );
}

type TerminalHandling = PortDischarge | PortLoad;

function TerminalDetails({ guide, stock, tender, schedule, titleId, onClose, onShowPort, cargo, handling, captainName, is3D, truckNotice }: {
  truckNotice: React.ReactNode;
  cargo: React.ReactNode;
  handling: TerminalHandling | null;
  captainName: string;
  is3D: boolean;
  guide: PortGuide;
  stock?: PortStock;
  tender: PortTenderNotice | null;
  schedule: PortTruckSchedule | null;
  titleId: string;
  onClose: () => void;
  onShowPort: (port: PortGuide) => void;
}) {
  const { lang, pick } = useI18n();
  const handlingOnOpen = useRef(handling);
  const animate = handling?.type !== handlingOnOpen.current?.type || handling?.bookingId !== handlingOnOpen.current?.bookingId;
  const column = useRef<HTMLDivElement>(null);
  const keyboardConfirmation = useRef<TerminalHandling['type'] | null>(null);
  useLayoutEffect(() => {
    if (handling && keyboardConfirmation.current === handling.type) {
      keyboardConfirmation.current = null;
      column.current?.querySelector<HTMLElement>('[data-terminal-load-slip], [data-terminal-receipt]')?.focus();
    }
  }, [handling]);
  const shortage = stock ? getEmptyNeed(stock) : 0;
  const surplus = stock ? Math.max(0, stock.empties - stock.emptyTarget) : 0;
  const equipmentStatus = shortage
    ? pick({ en: `Needs ${shortage} more`, vi: `Cần thêm ${shortage} vỏ`, ko: `${shortage}개 부족`, zh: `缺 ${shortage} 个空箱` })
    : surplus
      ? pick({ en: `${surplus} surplus`, vi: `Dư ${surplus} vỏ`, ko: `${surplus}개 여유`, zh: `盈余 ${surplus} 个` })
      : pick({ en: 'Balanced stock', vi: 'Đủ vỏ dự trữ', ko: '재고 균형', zh: '空箱充足' });
  const { name: portName, country: portCountry, fact: portFact } = localizePort(guide, lang);
  return (
    <BoardDialog labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet chart-manifest terminal-detail" data-working-berth={cargo || handling ? true : undefined}>
        <button type="button" aria-label={pick({ en: 'Close port details', vi: 'Đóng thông tin cảng', ko: '항구 정보 닫기', zh: '关闭港口详情' })} onClick={onClose} className="chart-dialog-close">
          <X aria-hidden="true" />
        </button>
        <header className="chart-manifest-heading">
          <div className="chart-dialog-kicker"><span>{guide.code}</span><span>{portCountry}</span></div>
          <h3 id={titleId} className="chart-dialog-title">
            {pick({ en: `${portName} Port`, vi: `Cảng ${portName}`, ko: `${portName}항`, zh: `${portName}港` })}
          </h3>
        </header>
        {(cargo || handling) && <div className="terminal-quay-column" ref={column}
          onClickCapture={event => {
            if (event.detail !== 0 || !(event.target instanceof Element)) return;
            if (event.target.closest('[data-terminal-load]')) keyboardConfirmation.current = 'CARGO_LOADED';
            if (event.target.closest('[data-terminal-unload], [data-street-turn-unload="quay"]')) keyboardConfirmation.current = 'CARGO_UNLOADED';
          }}>
          {handling?.type === 'CARGO_LOADED' && <PortLoadingSlip key={handling.bookingId} event={handling}
            captainName={captainName} is3D={is3D} animate={animate} />}
          {handling?.type === 'CARGO_UNLOADED' && <PortDeliverySlip key={handling.bookingId} event={handling}
            captainName={captainName} is3D={is3D} animate={animate} />}
          {cargo}
        </div>}
        <div className="terminal-port-information">
          <PortMiniature code={guide.code} variant="detail" />
          {tender && <section className="terminal-tender-note" data-phase={tender.phase}>
            <strong>{tender.label}</strong><p>{tender.detail}</p>
          </section>}
          {stock && (
            <section className="terminal-activity" aria-label={pick({ en: 'Berth Operations', vi: 'Điều độ tại bến', ko: '선석 운영', zh: '泊位作业' })}>
              <h4>{pick({ en: 'Berth Operations', vi: 'Điều độ tại bến', ko: '선석 운영', zh: '泊位作业' })}</h4>
              <dl>
                <TerminalQueue quantity={stock.supply} direction="export" lang={lang} />
                <TerminalQueue quantity={stock.demand} direction="import" lang={lang} />
                <div className="terminal-equipment">
                  <dt><Container aria-hidden="true" /> {pick({ en: 'Empty Yard Stock', vi: 'Vỏ rỗng tại bãi', ko: '야드 공컨 재고', zh: '堆场空箱库存' })}</dt>
                  <dd><strong>{stock.empties} {pick({ en: 'units', vi: 'vỏ', ko: '개', zh: '个' })}</strong>
                    <span>{equipmentStatus}</span>
                  </dd>
                </div>
              </dl>
            </section>
          )}
          {truckNotice}
          {schedule && (schedule.operations.length > 0 || !!schedule.returningImportTrucks) && (
            <section className="terminal-truck-schedule" aria-label={pick({ en: 'Berth Truck Schedule', vi: 'Lịch xe tại bến', ko: '선석 트럭 일정', zh: '泊位卡车时刻表' })}>
              <h4>{pick({ en: `Round ${schedule.scheduledRound} Truck Schedule`, vi: `Lịch xe vòng ${schedule.scheduledRound}`, ko: `${schedule.scheduledRound}라운드 트럭 일정`, zh: `第 ${schedule.scheduledRound} 回合卡车时刻表` })}</h4>
              <ScheduledOperations schedule={schedule} />
            </section>
          )}
          <div className="port-deed-geography terminal-geography">
            <p>{portFact}</p>
            <button type="button" onClick={() => onShowPort(guide)}>
              {pick({ en: 'View on World Map', vi: 'Xem trên bản đồ', ko: '세계 지도에서 보기', zh: '在世界地图上查看' })}
            </button>
          </div>
        </div>
      </div>
    </BoardDialog>
  );
}

interface Props {
  subscribeBoard: SubscribeBoard;
  tileId: number | null;
  gameState: GameState;
  myPlayerId: string | null;
  onClose: () => void;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
  portDischarge: PortDischarge | null;
  portLoad: PortLoad | null;
  arrivalCaptainId?: string;
  is3D: boolean;
  onOfferForTile: (tileId: number) => void;
  onShowPort: (port: PortGuide) => void;
}

export const PropertyModal: React.FC<Props> = ({
  subscribeBoard,
  tileId,
  gameState,
  myPlayerId,
  onClose,
  onAction: dispatch,
  portDischarge,
  portLoad,
  arrivalCaptainId,
  is3D,
  onOfferForTile,
  onShowPort,
}) => {
  const { lang, pick } = useI18n();
  const titleId = useId();

  if (tileId === null) return null;

  const tile = BOARD_TILES[tileId];
  if (!tile) return null;

  const guide = portGuide[tile.code];
  if (gameState.mode === 'logistics') {
    const captainId = arrivalCaptainId ?? gameState.players[gameState.activePlayerIndex]?.id;
    const call = captainId ? getPortCallCargo(gameState, tileId, captainId, portDischarge) : null;
    const load = getPortCallLoad(call, portLoad);
    const captain = gameState.players[gameState.activePlayerIndex];
    // A captain can contact the booked receiver from either end of the voyage.
    const appointmentDesk = captain?.id === myPlayerId && captain.cargo &&
      (captain.position === tileId || captain.cargo.destinationTileId === tileId) &&
      (getImportTruckReservation(gameState, captain.id) || getReserveImportTruckAction(gameState, captain.id));
    const showExchange = call?.booking && !load;
    const showOutbound = call?.active && myPlayerId === call.playerId && (!call.booking ||
      (call.booking.originTileId === tileId && gameState.players[gameState.activePlayerIndex].backhaul?.originTileId === tileId));
    const cargo = showExchange || showOutbound || appointmentDesk ? <>
      {call && showExchange && <TerminalCargoExchange state={gameState} tileId={tileId} playerId={call.playerId}
        myPlayerId={myPlayerId} onAction={dispatch} />}
      {call && showOutbound && <TerminalOutboundBooking state={gameState} tileId={tileId}
        playerId={call.playerId} myPlayerId={myPlayerId} onAction={dispatch} />}
      {appointmentDesk && <ImportTruckDesk state={gameState} playerId={captain.id} myPlayerId={myPlayerId}
        onAction={dispatch} surface="quay" />}
    </> : null;
    return guide ? <TerminalDetails key={tileId} guide={guide} stock={gameState.logistics?.ports[tileId]}
      truckNotice={<TruckAppointmentNotice state={gameState} tileId={tileId} is3D={is3D} subscribeBoard={subscribeBoard} />}
      tender={getPortTender(gameState, tileId, lang)} schedule={getPortTruckSchedule(gameState, tileId)}
      titleId={titleId} onClose={onClose} onShowPort={onShowPort} is3D={is3D} captainName={call?.playerName ?? ''}
      handling={load ?? (call?.receipt ? portDischarge : null)} cargo={cargo} /> : null;
  }
  const onAction = (action: GameAction) => { dispatch(action); onClose(); };
  const rentSchedule = getRentSchedule(tile, lang);
  const prop = gameState.properties[tileId];
  const owner = prop?.ownerId
    ? gameState.players.find((p) => p.id === prop.ownerId)
    : null;
  const charterPartner = prop?.slotCharter?.active
    ? gameState.players.find((player) => player.id === prop.slotCharter?.partnerId)
    : null;
  const isMine = prop?.ownerId === myPlayerId;
  const groupConfig = tile.group ? LOOP_GROUPS_CONFIG[tile.group] : null;
  const localizedGuide = guide ? localizePort(guide, lang) : null;

  const buildCost = tile.buildCost || groupConfig?.buildCost || 50;
  const refund = Math.floor(buildCost * 0.5);
  const mortgageValue = tile.mortgageValue || Math.floor((tile.price || 0) * 0.5);
  const unmortgageCost = Math.ceil(mortgageValue * 1.1);

  const activePlayer = gameState.players[gameState.activePlayerIndex];
  const isMyTurn = activePlayer?.id === myPlayerId;
  const isShipDockedHere = isMyTurn && activePlayer?.position === tileId;
  const canUpgradeThisVisit = isShipDockedHere && Boolean(gameState.canUpgradeCurrentPort);

  // Check if can build (must revisit this port and at most 1 upgrade per visit)
  let canBuild = false;
  let canSell = false;
  let canUpgradeGreen = false;

  if (isMine && tile.type === 'PORT' && !prop.isMortgaged) {
    canBuild =
      canUpgradeThisVisit &&
      prop.containerLevel < 5 &&
      (activePlayer?.balance || 0) >= buildCost;

    canSell = isMyTurn && prop.containerLevel > 0;

    canUpgradeGreen =
      canUpgradeThisVisit &&
      prop.containerLevel === 5 &&
      !prop.hasGreenFleet &&
      (activePlayer?.balance || 0) >= GREEN_FLEET_COST;
  }

  // Check can mortgage (no containers on this tile)
  let canMortgage = false;
  if (isMine && isMyTurn && !prop.isMortgaged) {
    if (tile.type === 'PORT') {
      canMortgage = (prop.containerLevel || 0) === 0;
    } else {
      canMortgage = true;
    }
  }

  return (
    <BoardDialog key={tileId} labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet chart-manifest">
        <button type="button" aria-label={pick({ en: 'Close tile details', vi: 'Đóng chi tiết ô', ko: '타일 상세 닫기', zh: '关闭地块详情' })} onClick={onClose} className="chart-dialog-close">
          <X aria-hidden="true" />
        </button>

        <header className="chart-manifest-heading">
          <div className="chart-dialog-kicker">
            <span>{tile.code}</span>
            {groupConfig && tile.group && (
              <span className="chart-manifest-route">
                <i aria-hidden="true" style={{ backgroundColor: groupConfig.color }} />
                {localizeGroupName(tile.group, lang)}
              </span>
            )}
          </div>
          <h3 id={titleId} className="chart-dialog-title">{localizeTileName(tile.id, lang)}</h3>
        </header>

        {guide && localizedGuide && (
          <div className="port-deed">
            <PortMiniature code={tile.code} variant="detail" />
            <div className="port-deed-geography">
              <strong>{localizedGuide.country}</strong>
              <p>{localizedGuide.fact}</p>
              <button type="button" onClick={() => onShowPort(guide)}>
                {pick({ en: 'View on World Map', vi: 'Xem trên bản đồ', ko: '세계 지도에서 보기', zh: '在世界地图上查看' })}
              </button>
            </div>
          </div>
        )}

        {prop && (
          <dl className="chart-manifest-facts">
            <div>
              <dt>{pick({ en: 'Owner', vi: 'Chủ sở hữu', ko: '소유자', zh: '所有者' })}</dt>
              <dd>{owner ? <><TokenBadge token={owner.token} size="sm" />{localizeBotName(owner.name, lang)}</> : pick({ en: 'Unowned', vi: 'Chưa có ai sở hữu', ko: '소유자 없음', zh: '无主' })}</dd>
            </div>
            {tile.price !== undefined && (
              <div><dt>{pick({ en: 'Purchase Price', vi: 'Giá mua', ko: '매입가', zh: '购买价格' })}</dt><dd>${tile.price}M</dd></div>
            )}
            {owner && (tile.type !== 'INFRA' || gameState.hasRolled) && (
              <div>
                <dt>
                  {tile.type === 'INFRA'
                    ? pick({ en: 'Current Dice Fee', vi: 'Cước theo lần gieo', ko: '현재 주사위 요금', zh: '当前骰子费用' })
                    : pick({ en: 'Current Port Fee', vi: 'Cước niêm yết', ko: '현재 통행료', zh: '当前通行费' })}
                </dt>
                <dd>${OneMonopolyEngine.calculateRent(gameState, tileId, gameState.dice)}M</dd>
              </div>
            )}
            {prop.isMortgaged && (
              <div>
                <dt>{pick({ en: 'Status', vi: 'Trạng thái', ko: '상태', zh: '状态' })}</dt>
                <dd>{pick({ en: 'Mortgaged', vi: 'Đã thế chấp', ko: '저당됨', zh: '已抵押' })}</dd>
              </div>
            )}
          </dl>
        )}

        {prop?.hasGreenFleet && (
          <div className="chart-manifest-note">
            <Leaf aria-hidden="true" />
            <div>
              <strong>{pick({ en: 'Green Fleet Badge (Green Fuel Ready)', vi: 'Huy Hiệu Xanh (Green Fuel Ready)', ko: '친환경 선대 배지 (Green Fuel Ready)', zh: '绿色船队徽章（绿色燃料就绪）' })}</strong>
              <p>
                {pick({
                  en: `Carbon Tax exempt & +$${GREEN_FLEET_ESG_BONUS}M ESG bonus`,
                  vi: `Miễn Thuế Carbon và +$${GREEN_FLEET_ESG_BONUS}M điểm ESG`,
                  ko: `탄소세 면제 및 +$${GREEN_FLEET_ESG_BONUS}M ESG 보너스`,
                  zh: `免征碳税并获 +$${GREEN_FLEET_ESG_BONUS}M ESG 奖励`,
                })}
              </p>
            </div>
          </div>
        )}
        {prop?.slotCharter?.active && (
          <div className="chart-manifest-note">
            <Handshake aria-hidden="true" />
            <div>
              <strong>{pick({ en: '50/50 Slot Charter', vi: 'Chia sẻ cước 50/50', ko: '50/50 선복 공유', zh: '50/50 舱位共享' })}</strong>
              {charterPartner && (
                <p>
                  {pick({
                    en: `${localizeBotName(owner?.name ?? '', lang)} and ${localizeBotName(charterPartner.name, lang)} split fees 50/50 on the next rival visit.`,
                    vi: `${localizeBotName(owner?.name ?? '', lang)} và ${localizeBotName(charterPartner.name, lang)} chia đôi cước khi người chơi khác ghé cảng lần tới.`,
                    ko: `다음 상대 방문 시 ${localizeBotName(owner?.name ?? '', lang)}와(과) ${localizeBotName(charterPartner.name, lang)}이(가) 통행료를 50/50 분배합니다.`,
                    zh: `下次其他玩家抵达时，${localizeBotName(owner?.name ?? '', lang)} 与 ${localizeBotName(charterPartner.name, lang)} 将平分通行费。`,
                  })}
                </p>
              )}
            </div>
          </div>
        )}

        {rentSchedule.length > 0 && (
          <table className="chart-rent-schedule">
            <caption>
              {tile.type === 'SERVICE_LINE'
                ? pick({ en: 'Service Line Tariffs', vi: 'Cước tuyến huyết mạch', ko: '서비스 노선 요율표', zh: '服务航线费率表' })
                : pick({ en: 'Tariff Schedule', vi: 'Biểu cước', ko: '통행료 요율표', zh: '通行费率表' })}
            </caption>
            <tbody>
              {rentSchedule.map(([label, value]) => (
                <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {myPlayerId && owner && !gameState.tradeOffers?.some(offer => offer.buyerId === myPlayerId)
          && !getTradeRestriction(gameState, myPlayerId, tileId) && (
            <button type="button" className="chart-button chart-button-primary" onClick={() => onOfferForTile(tileId)}>
              <Handshake aria-hidden="true" /> {pick({ en: 'Make Offer', vi: 'Đề nghị mua', ko: '매입 제안', zh: '出价收购' })}
            </button>
          )}
        {/* Owner Management Buttons */}
        {isMine && prop && gameState.phase !== 'AWAITING_AUCTION' && (
          <div className="chart-manifest-actions">
            {tile.type === 'PORT' && (
              <>
                <div className="chart-action-row">
                  <button
                    onClick={() => onAction({ type: 'BUILD_CONTAINER', tileId })}
                    disabled={!canBuild}
                    className="chart-button chart-button-primary"
                  >
                    <Building2 aria-hidden="true" />{' '}
                    {prop.containerLevel === 4
                      ? pick({ en: 'Upgrade to ONE Innovation', vi: 'Lên ONE Innovation', ko: 'ONE Innovation 업그레이드', zh: '升级为 ONE Innovation' })
                      : pick({ en: `Build Lot (-$${buildCost}M)`, vi: `Đặt Lô (+$${buildCost}M)`, ko: `컨테이너 증설 (-$${buildCost}M)`, zh: `加装集装箱 (-$${buildCost}M)` })}
                  </button>

                  <button
                    onClick={() => onAction({ type: 'SELL_CONTAINER', tileId })}
                    disabled={!canSell}
                    className="chart-button"
                  >
                    <TrendingDown aria-hidden="true" />{' '}
                    {pick({
                      en: `Sell (+$${refund}M)`,
                      vi: `Bán (Hoàn $${refund}M)`,
                      ko: `매각 (+$${refund}M)`,
                      zh: `出售 (+$${refund}M)`,
                    })}
                  </button>
                </div>

                {/* Green Fleet Upgrade Button */}
                {prop.containerLevel === 5 && !prop.hasGreenFleet && (
                  <button
                    onClick={() => onAction({ type: 'UPGRADE_GREEN_FLEET', tileId })}
                    disabled={!canUpgradeGreen}
                    className="chart-button chart-button-primary"
                  >
                    <Leaf aria-hidden="true" />{' '}
                    {pick({
                      en: `Equip Green Fleet (-$${GREEN_FLEET_COST}M)`,
                      vi: `Gắn Huy Hiệu Xanh (+$${GREEN_FLEET_COST}M)`,
                      ko: `친환경 선대 장착 (-$${GREEN_FLEET_COST}M)`,
                      zh: `装备绿色船队 (-$${GREEN_FLEET_COST}M)`,
                    })}
                  </button>
                )}

                {!prop.isMortgaged && !canUpgradeThisVisit && (prop.containerLevel < 5 || !prop.hasGreenFleet) && (
                  <p className="chart-action-copy">
                    {isShipDockedHere
                      ? pick({
                          en: 'First visit is for acquisition; subsequent visits allow 1 upgrade per call.',
                          vi: 'Lần đầu ghé chỉ được mua cảng; mỗi lần ghé sau chỉ được nâng cấp tối đa 1 lần.',
                          ko: '첫 방문 시 매입만 가능하며 이후 재방문마다 1단계씩 업그레이드할 수 있습니다.',
                          zh: '首次到访仅可购港；之后每次重访最多可升级 1 次。',
                        })
                      : pick({
                          en: 'Upgrades (max 1 per call) require your vessel to dock here again.',
                          vi: 'Chỉ có thể nâng cấp (tối đa 1 lần) khi tàu của bạn ghé lại cảng này.',
                          ko: '업그레이드(방문당 1회)는 선박이 이 항만에 다시 입항해야 가능합니다.',
                          zh: '需要船只再次停靠此港才能升级（每次最多 1 级）。',
                        })}
                  </p>
                )}
              </>
            )}

            {!prop.isMortgaged ? (
              <button
                onClick={() => onAction({ type: 'MORTGAGE_TILE', tileId })}
                disabled={!canMortgage}
                className="chart-button"
              >
                <ShieldAlert aria-hidden="true" />{' '}
                {pick({
                  en: `Mortgage (+$${mortgageValue}M)`,
                  vi: `Thế chấp (Nhận +$${mortgageValue}M)`,
                  ko: `저당 (+$${mortgageValue}M)`,
                  zh: `抵押 (+$${mortgageValue}M)`,
                })}
              </button>
            ) : (
              <button
                onClick={() => onAction({ type: 'UNMORTGAGE_TILE', tileId })}
                className="chart-button chart-button-primary"
              >
                <DollarSign aria-hidden="true" />{' '}
                {pick({
                  en: `Unmortgage (-$${unmortgageCost}M)`,
                  vi: `Chuộc lại (Nộp $${unmortgageCost}M)`,
                  ko: `저당 해제 (-$${unmortgageCost}M)`,
                  zh: `赎回 (-$${unmortgageCost}M)`,
                })}
              </button>
            )}
          </div>
        )}
      </div>
    </BoardDialog>
  );
};
