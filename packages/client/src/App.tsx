import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BOARD_TILES, GameCard, getMissionProgress, getVoyagePayment, STORM_DRIFT_STEPS, STORM_TUG_FEE, type PortStock } from '@one-monopoly/shared';
import { useSocket } from './hooks/useSocket.js';
import { Lobby } from './components/Lobby.js';
import { Board } from './components/Board.js';
import { getBoardLighting } from './components/boardLighting.js';
import { PlayerSidebar, localizePlayerName } from './components/PlayerSidebar.js';
import { ActionControls } from './components/ActionControls.js';
import { DiversionReceipt, type DiversionEvent } from './components/DiversionReceipt.js';
import { TruckCallReceipt, type TruckCallEvent } from './components/TruckCallReceipt.js';
import { portGuide } from './components/ports/portGuide.js';
import { SecretMissionCardView } from './components/SecretMissionCardView.js';
import { ReactionFloatingBar } from './components/ReactionFloatingBar.js';
import type { RentReceipt } from './components/useBoardPlayback.js';
import { useI18n } from './i18n/I18nContext.js';
import { LanguageToggle } from './components/LanguageToggle.js';
import { soundEngine } from './utils/soundEngine.js';
import { AlertCircle, BookOpen, Box, CloudLightning, CloudRain, Compass, Gavel, Handshake, HelpCircle, LifeBuoy, LogOut, Map, MapPin, MessageSquarePlus, Moon, Radio, Route, Store, Sun, Truck, Volume2, VolumeX, X } from 'lucide-react';

const TradeDesk = lazy(() => import('./components/TradeDesk.js').then((m) => ({ default: m.TradeDesk })));
const FreightDesk = lazy(() => import('./components/CargoManifest.js').then((m) => ({ default: m.FreightDesk })));
const RivalDispatch = lazy(() => import('./components/RivalDispatch.js').then((m) => ({ default: m.RivalDispatch })));
const VoyageLog = lazy(() => import('./components/VoyageLog.js').then((m) => ({ default: m.VoyageLog })));
const FeederChartDialog = lazy(() => import('./components/FeederChartDialog.js').then((m) => ({ default: m.FeederChartDialog })));
const GameOverModal = lazy(() => import('./components/GameOverModal.js').then((m) => ({ default: m.GameOverModal })));
const ModeGuideModal = lazy(() => import('./components/ModeGuideModal.js').then((m) => ({ default: m.ModeGuideModal })));

const FEEDBACK_FORM_URL = 'https://docs.google.com/spreadsheets/d/1CvtYPhEX1A_rxVMK0k8vZ8sJh2dPFj9mtp7vxGrLQgo/edit?usp=sharing';

const noticeIcons = { auction: Gavel, trade: Handshake, debt: LifeBuoy, freight: Truck };
type BoardNotice = { type: keyof typeof noticeIcons; text: string }
  | { type: 'truckCall'; call: TruckCallEvent; captain: string; stock: PortStock; revision: number }
  | { type: 'diversion'; change: DiversionEvent; captain: string; revision: number };
const weatherReadouts = {
  sun: { Icon: Sun, labelVi: 'Nắng', labelEn: 'Sunny' },
  moon: { Icon: Moon, labelVi: 'Trời quang', labelEn: 'Clear Sky' },
  showers: { Icon: CloudRain, labelVi: 'Mưa rào', labelEn: 'Showers' },
  storm: { Icon: CloudLightning, labelVi: 'Bão', labelEn: 'Storm' },
};

export const App: React.FC = () => {
  const { t, lang } = useI18n();
  const {
    isConnected,
    isStarting,
    subscribeBoard,
    room,
    gameState,
    myPlayerId,
    turnTimer,
    reactions,
    quickChats,
    reactionCooldownSeconds,
    errorMsg,
    isRolling,
    clearError,
    createRoom,
    joinRoom,
    toggleReady,
    startGame,
    addBot,
    removeBot,
    rematchGame,
    sendAction,
    sendReaction,
    sendQuickChat,
    leaveRoom,
  } = useSocket();

  const [activeCard, setActiveCard] = useState<GameCard | null>(null);
  const [cardDismissSeq, setCardDismissSeq] = useState(0);
  const [isPawnMoving, setIsPawnMoving] = useState(false);
  const [rent, setRent] = useState<{
    visible: Record<number, RentReceipt>;
    pending: Record<number, RentReceipt>;
  }>({ visible: {}, pending: {} });
  const updateRent = React.useCallback((visible: Record<number, RentReceipt>, pending: Record<number, RentReceipt>) => {
    setRent({ visible, pending });
  }, []);
  const pendingCardRef = React.useRef<GameCard | null>(null);
  const [eventLogs, setEventLogs] = useState<string[]>([]);
  const [boardNotice, setBoardNotice] = useState<BoardNotice | null>(null);
  const [tradeDesk, setTradeDesk] = useState<{ tileId: number | null } | null>(null);
  const [freightTool, setFreightTool] = useState<'market' | 'voyages' | { captainId: string; originTileId: number; initialTileId?: number } | null>(null);
  const [feederFocus, setFeederFocus] = useState<{ room: string; round: number; captainId: string; tileId: number } | null>(null);
  function openFeederChart(captainId: string, originTileId: number, initialTileId?: number) {
    setFeederFocus(null);
    setFreightTool({ captainId, originTileId, initialTileId });
  }
  useEffect(() => { setFreightTool(null); }, [room?.id]);
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [showMissionTargets, setShowMissionTargets] = useState(false);
  const openTrades = (tileId: number | null = null) => setTradeDesk({ tileId });
  const [is3D, setIs3D] = useState(true);
  const [highlightedTileId, setHighlightedTileId] = useState<number | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [pingedPlayer, setPingedPlayer] = useState<{ playerId: string; seq: number } | null>(null);
  const pingSeqRef = React.useRef(0);
  const pingTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const locatePlayer = React.useCallback((playerId: string) => {
    const seq = ++pingSeqRef.current;
    setPingedPlayer({ playerId, seq });
    soundEngine.playTurnNotify();
    if (pingTimerRef.current) clearTimeout(pingTimerRef.current);
    pingTimerRef.current = setTimeout(() => {
      setPingedPlayer((current) => (current?.seq === seq ? null : current));
    }, 2200);
  }, []);
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());
  const toggleSound = () => setIsMuted(soundEngine.toggleMute());
  const prevActiveIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    const activeId = gameState?.players[gameState.activePlayerIndex]?.id ?? null;
    if (activeId && activeId === myPlayerId && prevActiveIdRef.current && prevActiveIdRef.current !== activeId && !gameState?.winnerId) {
      soundEngine.playTurnNotify();
    }
    prevActiveIdRef.current = activeId;
  }, [gameState?.activePlayerIndex, gameState?.players, gameState?.winnerId, myPlayerId]);

  // Global keyboard shortcuts: 2/3 (view mode), M (mute SFX), Space (Roll Dice / End Turn)
  useEffect(() => {
    if (!gameState || gameState.winnerId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      if (document.querySelector('dialog[open]') || activeCard || selectedTileId !== null || tradeDesk || freightTool) return;

      if (event.key === '2') {
        event.preventDefault();
        setIs3D(false);
        return;
      }
      if (event.key === '3') {
        event.preventDefault();
        setIs3D(true);
        return;
      }
      if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        setIsMuted(soundEngine.toggleMute());
        return;
      }
      if (event.code === 'Space' && !isRolling && !isPawnMoving && gameState.mode !== 'logistics') {
        const active = gameState.players[gameState.activePlayerIndex];
        if (!active || active.id !== myPlayerId) return;
        // Avoid triggering Space twice if a button already has focus
        if (target?.tagName === 'BUTTON') return;
        if (gameState.phase === 'WAIT_FOR_ROLL' && !active.inHold) {
          event.preventDefault();
          sendAction({ type: 'ROLL_DICE' });
        } else if (gameState.phase === 'END_OF_TURN') {
          event.preventDefault();
          sendAction({ type: 'END_TURN' });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, myPlayerId, isRolling, isPawnMoving, activeCard, selectedTileId, tradeDesk, freightTool, sendAction]);

  const handleCardPause = React.useCallback(() => {
    if (pendingCardRef.current) {
      const card = pendingCardRef.current;
      pendingCardRef.current = null;
      setActiveCard(card);
    } else if (!activeCard) {
      // No card modal to show (already dismissed or non-card event) -> resume immediately
      setCardDismissSeq((s) => s + 1);
    }
  }, [activeCard]);

  const handleCloseCard = React.useCallback(() => {
    setActiveCard(null);
    setCardDismissSeq((s) => s + 1);
  }, []);

  // Smart Auto-End Turn (Classic): tự động chuyển lượt sau 1.2s nếu không có nâng cấp cảng đang đậu & không mở modal
  const isAutoEndingTurn = Boolean(
    gameState &&
    gameState.mode !== 'logistics' &&
    !gameState.winnerId &&
    gameState.phase === 'END_OF_TURN' &&
    gameState.players[gameState.activePlayerIndex]?.id === myPlayerId &&
    !gameState.canUpgradeCurrentPort &&
    !isRolling &&
    !isPawnMoving &&
    !activeCard &&
    !tradeDesk &&
    selectedTileId === null &&
    !showRulesModal
  );

  useEffect(() => {
    if (!isAutoEndingTurn) return;
    const timer = window.setTimeout(() => {
      sendAction({ type: 'END_TURN' });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [isAutoEndingTurn, gameState?.turnCount, gameState?.activePlayerIndex, sendAction]);

  // Fallback: nếu tàu không có frame dừng (vd reduced-motion), vẫn mở thẻ bài khi tàu dừng hẳn
  useEffect(() => {
    if (!tradeDesk && selectedTileId === null && !isRolling && !isPawnMoving && pendingCardRef.current) {
      const card = pendingCardRef.current;
      const timer = setTimeout(() => {
        if (pendingCardRef.current !== card) return;
        pendingCardRef.current = null;
        setActiveCard(card);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [isRolling, isPawnMoving, tradeDesk, selectedTileId]);

  const logDetailsRef = React.useRef<HTMLDetailsElement | null>(null);
  const langRef = React.useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && logDetailsRef.current?.open) {
        logDetailsRef.current.open = false;
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (logDetailsRef.current?.open && !logDetailsRef.current.contains(e.target as Node)) {
        logDetailsRef.current.open = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  // Pair each event with the exact board snapshot that produced it.
  useEffect(() => subscribeBoard((state, events) => {
    if (!events) {
      pendingCardRef.current = null;
      setActiveCard(null);
      setBoardNotice(null);
      return;
    }
    const sale = events.find(event => event.type === 'AUCTION_ENDED');
    const tradeSettled = events.some(event => event.type === 'TRADE_CLOSED' && event.result === 'ACCEPTED');
    for (const evt of events) {
      // Trigger tactile Web Audio SFX
      if (evt.type === 'DICE_ROLLED') soundEngine.playDiceRoll();
      else if (evt.type === 'CONTAINER_BUILT' || evt.type === 'GREEN_FLEET_UPGRADED' || evt.type === 'CARGO_LOADED') soundEngine.playContainerDrop();
      else if (evt.type === 'CARGO_UNLOADED') { soundEngine.playContainerDrop(); soundEngine.playCashCredit(); }
      else if (evt.type === 'PASSED_GO') soundEngine.playCashCredit();
      else if (evt.type === 'TILE_PURCHASED' || evt.type === 'TAX_PAID' || evt.type === 'PROPERTY_TAKEOVER') soundEngine.playCashDeduct();
      else if (evt.type === 'DEMURRAGE_PAID') {
        if (evt.creditorId === myPlayerId) soundEngine.playCashCredit();
        else soundEngine.playCashDeduct();
      } else if (evt.type === 'SLOT_CHARTER_RENT_SPLIT') {
        if (evt.ownerId === myPlayerId || evt.partnerId === myPlayerId) soundEngine.playCashCredit();
        else soundEngine.playCashDeduct();
      } else if (evt.type === 'CANAL_TRANSITED' && evt.choice === 'TRANSIT') soundEngine.playShipHorn();
      else if (evt.type === 'CARD_DRAWN') soundEngine.playCardDraw();
      else if (evt.type === 'AUCTION_STARTED' || evt.type === 'AUCTION_ENDED') soundEngine.playAuctionGavel();
      else if (evt.type === 'GAME_OVER') soundEngine.playVictory();

      if (evt.type === 'AUCTION_STARTED') {
        pendingCardRef.current = null;
        setActiveCard(null);
        setBoardNotice(null);
      }
      if (evt.type === 'CARD_DRAWN') {
        if (evt.card.effect.type === 'STORM_CHOICE') {
          // The action panel is the storm card. Keep its two routes directly accessible.
          pendingCardRef.current = null;
          setActiveCard(null);
        } else {
          pendingCardRef.current = evt.card;
        }
      }

      // Add to event logs
      const isVi = langRef.current === 'vi';
      const tileLabel = (tileId: number) => {
        const tile = BOARD_TILES[tileId];
        if (!tile) return `#${tileId + 1}`;
        const guide = portGuide[tile.code];
        if (guide) return isVi ? guide.name : guide.nameEn;
        return (isVi && tile.nameVi) ? tile.nameVi : tile.name;
      };
      const playerLabel = (playerId?: string) => {
        const raw = state.players.find(p => p.id === playerId)?.name;
        return raw ? localizePlayerName(raw, isVi) : (isVi ? 'Thuyền trưởng' : 'Captain');
      };

      let logMsg = '';
      if (evt.type === 'BACKHAUL_ACCEPTED' || evt.type === 'BACKHAUL_EXPIRED' || evt.type === 'BACKHAUL_FULFILLED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.job.destinationTileId);
        if (evt.type === 'BACKHAUL_ACCEPTED') {
          logMsg = isVi
            ? `${who} nhận chuyến về ${port}, hạn vòng ${evt.job.deadlineRound}.`
            : `${who} accepted backhaul to ${port} (due Round ${evt.job.deadlineRound}).`;
        } else if (evt.type === 'BACKHAUL_FULFILLED') {
          logMsg = isVi ? `${who} hoàn thành chuyến về ${port}.` : `${who} completed backhaul to ${port}.`;
        } else {
          logMsg = isVi ? `Chuyến về ${port} của ${who} đã hết hiệu lực.` : `${who}'s backhaul to ${port} expired.`;
        }
        setBoardNotice({ type: 'freight', text: logMsg });
      } else if (evt.type === 'FREIGHT_TENDER_BID' || evt.type === 'FREIGHT_TENDER_BID_WITHDRAWN') {
        const who = playerLabel(evt.playerId);
        logMsg = evt.type === 'FREIGHT_TENDER_BID'
          ? (isVi ? `${who} đã gửi chào giá kín cho chủ hàng.` : `${who} submitted a sealed freight bid.`)
          : (isVi ? `${who} đã rút báo giá kín.` : `${who} withdrew a sealed bid.`);
      } else if (evt.type === 'FREIGHT_TENDER_AWARDED' || evt.type === 'FREIGHT_CONTRACT_FULFILLED' || evt.type === 'FREIGHT_CONTRACT_EXPIRED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.destinationTileId);
        if (evt.type === 'FREIGHT_TENDER_AWARDED') {
          logMsg = isVi
            ? `${who} trúng thầu giao tại ${port} trong vòng ${evt.deliveryRound}, thưởng $${evt.amount}M nếu đúng hạn.`
            : `${who} won tender to ${port} (due Round ${evt.deliveryRound}, +$${evt.amount}M on-time bonus).`;
        } else if (evt.type === 'FREIGHT_CONTRACT_FULFILLED') {
          logMsg = isVi
            ? `${who} đã giao đúng hạn tại ${port} và nhận thêm $${evt.amount}M tiền thưởng hợp đồng.`
            : `${who} delivered on time at ${port} (+$${evt.amount}M contract bonus).`;
        } else {
          logMsg = isVi ? `Hợp đồng giao tại ${port} của ${who} đã hết hạn.` : `${who}'s contract to ${port} expired.`;
        }
        setBoardNotice({ type: 'freight', text: logMsg });
      } else if (evt.type === 'PORT_TRUCK_CALLED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.tileId);
        const stock = state.logistics?.ports[evt.tileId];
        logMsg = isVi
          ? `${who} gọi sớm ${evt.operation === 'export' ? 'xe xuất' : 'xe nhận hàng'} của vòng ${evt.scheduledRound} tại ${port}.`
          : `${who} called Round ${evt.scheduledRound} ${evt.operation === 'export' ? 'export' : 'import'} truck early at ${port}.`;
        if (stock) setBoardNotice({ type: 'truckCall', call: evt, captain: who, stock, revision: state.cargoRevision ?? 0 });
      } else if (evt.type === 'CARGO_LOADED' || evt.type === 'CARGO_UNLOADED' || evt.type === 'CARGO_DESTINATION_CHANGED') {
        const who = playerLabel(evt.playerId);
        const to = tileLabel(evt.destinationTileId);
        const box = isVi
          ? (evt.reeferDueRound !== undefined ? 'container lạnh' : evt.kind === 'empty' ? 'container rỗng' : 'container hàng')
          : (evt.reeferDueRound !== undefined ? 'reefer container' : evt.kind === 'empty' ? 'empty container' : 'laden container');
        if (evt.type === 'CARGO_LOADED') {
          logMsg = isVi ? `${who} đã xếp ${box} lên tàu đi ${to}.` : `${who} loaded ${box} bound for ${to}.`;
        } else if (evt.type === 'CARGO_UNLOADED') {
          logMsg = isVi
            ? `${who} giao ${box} cho xe tại ${to}, nhận $${getVoyagePayment(evt)}M.`
            : `${who} discharged ${box} at ${to} (+$${getVoyagePayment(evt)}M).`;
          if (evt.streetTurn) {
            logMsg += isVi ? ' Vỏ được chuyển thẳng để đóng thêm 1 lô hàng xuất tại bến.' : ' Street-turn added +1 export lot at berth.';
          }
        } else {
          const from = tileLabel(evt.previousDestinationTileId);
          logMsg = isVi
            ? `${who} đổi cảng đích của ${box} từ ${from} sang ${to}.`
            : `${who} diverted ${box} from ${from} to ${to}.`;
        }
        setBoardNotice(evt.type === 'CARGO_DESTINATION_CHANGED'
          ? { type: 'diversion', change: evt, captain: who, revision: state.cargoRevision ?? 0 }
          : { type: 'freight', text: logMsg });
      } else if (state.mode === 'logistics' && evt.type === 'SHIP_STEPPED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.to);
        logMsg = evt.feeder
          ? (isVi ? `${who} dùng chuyến trung chuyển để cập cảng ${port}.` : `${who} took a feeder service to ${port}.`)
          : (isVi ? `${who} cập cảng ${port}.` : `${who} arrived at ${port}.`);
        setBoardNotice(null);
      } else if (evt.type === 'LOGISTICS_TURN_ENDED') {
        setBoardNotice(null);
      } else if (evt.type === 'DICE_ROLLED') {
        setBoardNotice(null);
        const who = playerLabel(evt.playerId);
        logMsg = isVi
          ? `🎲 ${who} đổ được ${evt.dice[0]} + ${evt.dice[1]} = ${evt.dice[0] + evt.dice[1]}`
          : `🎲 ${who} rolled ${evt.dice[0]} + ${evt.dice[1]} = ${evt.dice[0] + evt.dice[1]}`;
      } else if (evt.type === 'AUCTION_STARTED') {
        const property = tileLabel(evt.tileId);
        logMsg = isVi ? `Mở đấu giá ${property}.` : `Auction opened for ${property}.`;
      } else if (evt.type === 'AUCTION_ENDED') {
        const property = tileLabel(evt.tileId);
        const winner = state.players.find(player => player.id === evt.winnerId);
        logMsg = winner
          ? (isVi ? `${winner.name} thắng đấu giá ${property} với giá $${evt.price}M.` : `${winner.name} won ${property} auction for $${evt.price}M.`)
          : (isVi ? `${property} chưa có người mua.` : `${property} went unsold.`);
        setBoardNotice({ type: 'auction', text: logMsg });
      } else if (evt.type === 'TRADE_OFFERED' && evt.offer.sellerId === myPlayerId) {
        const buyer = playerLabel(evt.offer.buyerId);
        const property = tileLabel(evt.offer.tileId);
        logMsg = isVi
          ? `${buyer} đề nghị mua ${property} với giá $${evt.offer.price}M.`
          : `${buyer} offered $${evt.offer.price}M for ${property}.`;
        setBoardNotice({ type: 'trade', text: logMsg });
      } else if (evt.type === 'TRADE_CLOSED') {
        const { buyerId, sellerId, price, tileId } = evt.offer;
        const property = tileLabel(tileId);
        if (evt.result === 'ACCEPTED') {
          logMsg = isVi
            ? `${playerLabel(buyerId)} mua ${property} từ ${playerLabel(sellerId)} với giá $${price}M.`
            : `${playerLabel(buyerId)} bought ${property} from ${playerLabel(sellerId)} for $${price}M.`;
        } else if (myPlayerId === buyerId || myPlayerId === sellerId) {
          const status = isVi
            ? { DECLINED: 'đã bị từ chối', WITHDRAWN: 'đã được rút lại', EXPIRED: 'đã hết hiệu lực' }
            : { DECLINED: 'was declined', WITHDRAWN: 'was withdrawn', EXPIRED: 'expired' };
          logMsg = isVi
            ? `Đề nghị mua ${property} với giá $${price}M ${status[evt.result]}.`
            : `Offer of $${price}M for ${property} ${status[evt.result]}.`;
        }
        if (logMsg && (evt.result === 'ACCEPTED' || !tradeSettled)) setBoardNotice({ type: 'trade', text: logMsg });
      } else if (evt.type === 'STORM_RESOLVED') {
        logMsg = evt.choice === 'TUG'
          ? (isVi ? `⚓ Thuê tàu kéo giữ vị trí với phí $${STORM_TUG_FEE}M` : `⚓ Hired tugboat to hold position (-$${STORM_TUG_FEE}M)`)
          : (isVi ? `🌊 Tàu trôi lùi ${Math.abs(STORM_DRIFT_STEPS)} ô trong bão` : `🌊 Drifted back ${Math.abs(STORM_DRIFT_STEPS)} tiles in storm`);
      } else if (evt.type === 'PASSED_GO') {
        const who = playerLabel(evt.playerId);
        logMsg = isVi
          ? `🏁 ${who} đi qua Singapore Hub nhận $${evt.reward}M`
          : `🏁 ${who} passed Singapore Hub (+$${evt.reward}M)`;
      } else if (evt.type === 'TILE_PURCHASED' && sale?.tileId !== evt.tileId) {
        const who = playerLabel(evt.playerId);
        const property = tileLabel(evt.tileId);
        logMsg = isVi
          ? `🏗️ ${who} đã mua ${property} với giá $${evt.price}M`
          : `🏗️ ${who} purchased ${property} for $${evt.price}M`;
      } else if (evt.type === 'DEMURRAGE_PAID') {
        logMsg = isVi ? `💸 Nộp $${evt.amount}M phí lưu bãi` : `💸 Paid $${evt.amount}M demurrage fee`;
      } else if (evt.type === 'DEBT_SETTLED') {
        const debtor = playerLabel(evt.debtorId);
        logMsg = isVi ? `${debtor} đã thanh toán khoản nợ $${evt.amount}M.` : `${debtor} settled $${evt.amount}M debt.`;
        setBoardNotice({ type: 'debt', text: logMsg });
      } else if (evt.type === 'TILE_MORTGAGED') {
        const property = tileLabel(evt.tileId);
        logMsg = isVi ? `⚓ Thế chấp ${property}, nhận $${evt.amount}M.` : `⚓ Mortgaged ${property} (+$${evt.amount}M).`;
      } else if (evt.type === 'SENT_TO_HOLD') {
        logMsg = isVi ? `⚓ Bị giữ tàu kiểm hóa: ${evt.reason}` : `⚓ Detained at Customs Hold: ${evt.reason}`;
      } else if (evt.type === 'RELEASED_FROM_HOLD') {
        logMsg = isVi ? `🚢 Đã được thông quan hải quan` : `🚢 Cleared Customs Hold`;
      } else if (evt.type === 'CONTAINER_BUILT') {
        const property = tileLabel(evt.tileId);
        logMsg = isVi ? `📦 Nâng cấp ${property} lên cấp ${evt.newLevel}` : `📦 Upgraded ${property} to Level ${evt.newLevel}`;
      } else if (evt.type === 'CONTAINER_SOLD') {
        logMsg = isVi ? `💰 Bán bớt container thu hồi $${evt.refund}M` : `💰 Sold container (+$${evt.refund}M)`;
      } else if (evt.type === 'GREEN_FLEET_UPGRADED') {
        logMsg = isVi ? `🌱 Nâng cấp Tàu Nhiên Liệu Xanh (Green Fuel Ready)` : `🌱 Upgraded to Green Fuel Fleet`;
      } else if (evt.type === 'SLOT_CHARTER_ACCEPTED') {
        logMsg = isVi ? `🤝 Liên minh "As ONE, We Can": Chia sẻ chỗ thành công (giảm 50% cước)` : `🤝 "As ONE, We Can": Slot Charter active (-50% port fee)`;
      } else if (evt.type === 'SLOT_CHARTER_RENT_SPLIT') {
        logMsg = isVi
          ? `⚓ Chủ cảng nhận $${evt.ownerAmount ?? evt.splitAmount}M, đối tác nhận $${evt.splitAmount}M`
          : `⚓ Owner received $${evt.ownerAmount ?? evt.splitAmount}M, partner received $${evt.splitAmount}M`;
      } else if (evt.type === 'MISSION_COMPLETED') {
        const captain = playerLabel(evt.playerId);
        logMsg = isVi
          ? `🎯 ${captain} hoàn thành ${evt.mission.title} (+$${evt.reward}M)!`
          : `🎯 ${captain} completed ${evt.mission.title} (+$${evt.reward}M)!`;
      } else if (evt.type === 'CARBON_TAX_EXEMPTED') {
        logMsg = isVi ? `🌱 Miễn 100% Thuế Carbon nhờ Tàu Nhiên Liệu Xanh` : `🌱 100% Carbon Tax exempted via Green Fleet`;
      } else if (evt.type === 'CANAL_TRANSITED') {
        const name = playerLabel(evt.playerId);
        if (evt.choice === 'TRANSIT') {
          const toName = tileLabel(evt.to);
          logMsg = `🚢 ${name} ${isVi ? `quá cảnh qua kênh đào tới ${toName} (-$${evt.fee}M)` : `cruised via canal to ${toName} (-$${evt.fee}M)`}`;
        } else if (evt.choice === 'ROLL_AGAIN') {
          logMsg = `⚡ ${name} ${isVi ? `nộp $${evt.fee}M để tăng tốc gieo xúc xắc tiếp` : `paid $${evt.fee}M to roll again immediately`}`;
        } else {
          logMsg = `⚓ ${name} ${isVi ? 'neo đậu an toàn tại khu vực kênh đào' : 'anchored safely in canal harbor'}`;
        }
      } else if (evt.type === 'PROPERTY_TAKEOVER') {
        const tileName = tileLabel(evt.tileId);
        const buyerName = playerLabel(evt.newOwnerId);
        const prevName = playerLabel(evt.previousOwnerId);
        logMsg = `🏴‍☠️ ${buyerName} ${isVi ? `thâu tóm ${tileName} từ ${prevName} với giá $${evt.price}M!` : `acquired ${tileName} from ${prevName} for $${evt.price}M!`}`;
      } else if (evt.type === 'PLAYER_BANKRUPT') {
        const who = playerLabel(evt.debtorId);
        logMsg = isVi ? `💥 ${who} đã tuyên bố phá sản!` : `💥 ${who} declared bankruptcy!`;
      } else if (evt.type === 'GAME_OVER' && evt.reason?.type === 'MONOPOLY_LINE') {
        const who = playerLabel(evt.winnerId);
        logMsg = isVi
          ? `🏆 ${who} thắng độc quyền (sở hữu trọn Dãy ${evt.reason.sideIndex} của bàn cờ)!`
          : `🏆 ${who} won by Monopoly (owned all of Board Side ${evt.reason.sideIndex})!`;
      } else if (evt.type === 'GAME_OVER' && evt.reason?.type === 'MONOPOLY_TRIPLE_COLOR') {
        const who = playerLabel(evt.winnerId);
        logMsg = isVi
          ? `🏆 ${who} thắng độc quyền (hoàn thành ${evt.reason.groups.length} bộ màu)!`
          : `🏆 ${who} won by Monopoly (completed ${evt.reason.groups.length} color sets)!`;
      }

      if (logMsg) {
        setEventLogs((prev) => [logMsg, ...prev.slice(0, 15)]);
      }
    }
  }), [subscribeBoard, myPlayerId]);

  const activePlayer = gameState?.players[gameState.activePlayerIndex];
  const NoticeIcon = boardNotice && 'text' in boardNotice ? noticeIcons[boardNotice.type] : MapPin;
  const captain = gameState?.players.find(player => player.id === myPlayerId);
  const freightGame = gameState?.mode === 'logistics';
  const canOpenTrades = !freightGame && captain && !captain.isBankrupt && !gameState?.winnerId;
  const mission = React.useMemo(() => gameState && gameState.mode !== 'logistics' && myPlayerId ? getMissionProgress(gameState, myPlayerId) : null,
    [gameState, myPlayerId]);
  const missionTargetIds = showMissionTargets && mission && !captain?.secretMission?.isCompleted && !captain?.isBankrupt
    ? mission.objectives.flatMap(objective => !objective.achieved && objective.tileId !== undefined ? [objective.tileId] : [])
    : [];
  const incoming = gameState?.tradeOffers?.filter(offer => offer.sellerId === myPlayerId).length ?? 0;
  const sky = gameState && getBoardLighting({
    turnCount: gameState.turnCount,
    activePlayerIndex: gameState.activePlayerIndex,
    playerCount: gameState.players.length,
    stormActive: gameState.stormActive,
  });
  const conditions = weatherReadouts[sky && sky.weather !== 'clear' ? sky.weather : sky?.body ?? 'sun'];

  return (
    <div className="chart-app">
      <header className="chart-masthead">
        <div className="chart-brand">
          <Compass aria-hidden="true" />
          <div><strong>ONE</strong> <span>Monopoly</span></div>
        </div>
        <nav className="chart-nav" aria-label="Thông tin phòng">
          <button
            type="button"
            className="chart-nav-icon"
            onClick={toggleSound}
            aria-pressed={!isMuted}
            title={isMuted ? (lang === 'vi' ? 'Bật âm thanh SFX' : 'Unmute SFX') : (lang === 'vi' ? 'Tắt âm thanh SFX' : 'Mute SFX')}
            aria-label={isMuted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute sound') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute sound')}
          >
            {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <LanguageToggle />
          <a
            href={FEEDBACK_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="chart-nav-icon hover:text-[#f5a3c5] transition-colors"
            title={lang === 'vi' ? 'Gửi góp ý cải thiện game' : 'Send Game Feedback'}
            aria-label={lang === 'vi' ? 'Gửi góp ý cải thiện game' : 'Send Game Feedback'}
          >
            <MessageSquarePlus size={17} aria-hidden="true" />
          </a>
          {room && <span className="chart-room">{lang === 'vi' ? 'Phòng' : 'Room'} <b>{room.id}</b></span>}
          <span className={`chart-connection ${isConnected ? 'online' : ''}`} title={isConnected ? (lang === 'vi' ? 'Đã kết nối' : 'Connected') : (lang === 'vi' ? 'Đang kết nối...' : 'Connecting...')}>
            <Radio size={16} aria-hidden="true" />
            <span>{isConnected ? (lang === 'vi' ? 'Đã kết nối' : 'Connected') : (lang === 'vi' ? 'Đang kết nối...' : 'Connecting...')}</span>
          </span>
          {gameState && (
            <button
              type="button"
              className="chart-nav-icon"
              onClick={() => setShowRulesModal(true)}
              aria-haspopup="dialog"
              title={lang === 'vi' ? 'Hướng dẫn & Luật chơi' : 'Guide & Rules'}
              aria-label={lang === 'vi' ? 'Hướng dẫn & Luật chơi' : 'Guide & Rules'}
            >
              <HelpCircle size={17} />
            </button>
          )}
          {gameState && (
            <details ref={logDetailsRef} className="chart-log">
              <summary aria-label={lang === 'vi' ? 'Nhật ký vận hành' : 'Operations Log'}><BookOpen size={17} /> <span>{lang === 'vi' ? 'Nhật ký' : 'Log'}</span></summary>
              <div className="chart-log-popover">
                <h2>{lang === 'vi' ? 'Nhật ký vận hành' : 'Operations Log'}</h2>
                {eventLogs.length === 0
                  ? <p>{lang === 'vi' ? 'Ván chơi mới bắt đầu.' : 'A new voyage has started.'}</p>
                  : <ol>{eventLogs.map((log, idx) => <li key={idx}>{log}</li>)}</ol>}
              </div>
            </details>
          )}
          {room && <button className="chart-nav-icon" onClick={leaveRoom} title={lang === 'vi' ? 'Rời phòng' : 'Leave Room'} aria-label={lang === 'vi' ? 'Rời phòng' : 'Leave Room'}><LogOut size={17} /></button>}
        </nav>
      </header>

      {errorMsg && (
        <div className="chart-error" role="alert">
          <AlertCircle size={17} />
          <span>{errorMsg}</span>
          <button onClick={clearError} aria-label={lang === 'vi' ? 'Đóng thông báo' : 'Dismiss'}><X size={16} /></button>
        </div>
      )}

      {!room || !gameState || !activePlayer || !sky ? (
        <main className="chart-lobby-main">
          <Lobby
            room={room}
            isStarting={isStarting}
            myPlayerId={myPlayerId}
            onCreateRoom={createRoom}
            onJoinRoom={joinRoom}
            onToggleReady={toggleReady}
            onStartGame={startGame}
            onAddBot={addBot}
            onRemoveBot={removeBot}
            onLeaveRoom={leaveRoom}
          />
        </main>
      ) : (
        <main className="game-table">
          <section className="chart-sheet" aria-label={lang === 'vi' ? 'Hải đồ hành trình' : 'Voyage Chart'}>
            <header className="chart-sheet-header">
              <div className="chart-sheet-heading">
                <h1>{lang === 'vi' ? 'Hải đồ' : 'Chart'}</h1>
                <div className="chart-voyage-meta">
                  <span>{lang === 'vi' ? `Vòng ${gameState.turnCount}` : `Round ${gameState.turnCount}`}</span>
                  <span className="chart-weather-readout" role="status"><conditions.Icon size={13} aria-hidden="true" />{lang === 'vi' ? sky.label : sky.labelEn} · {lang === 'vi' ? conditions.labelVi : conditions.labelEn}</span>
                </div>
              </div>
              {freightGame && <div className="freight-chart-tools" role="group" aria-label={lang === 'vi' ? 'Công cụ vận tải' : 'Logistics Tools'}>
                <button type="button" data-freight-tool="market" aria-haspopup="dialog" onClick={() => setFreightTool('market')}>
                  <Store size={15} aria-hidden="true" />{lang === 'vi' ? 'Thị trường cảng' : 'Port Market'}
                </button>
                <button type="button" data-freight-tool="voyages" aria-haspopup="dialog" onClick={() => setFreightTool('voyages')}>
                  <Route size={15} aria-hidden="true" />{lang === 'vi' ? 'Sổ chuyến' : 'Voyage Log'}
                </button>
              </div>}
              {canOpenTrades && (
                <button type="button" className="chart-trade-open" onClick={() => openTrades()} aria-haspopup="dialog"
                  aria-label={incoming ? (lang === 'vi' ? `Giao dịch, ${incoming} đề nghị đang chờ` : `Trades, ${incoming} pending offers`) : (lang === 'vi' ? 'Giao dịch' : 'Trade')} aria-expanded={!!tradeDesk}>
                  <Handshake size={16} aria-hidden="true" /> {lang === 'vi' ? 'Giao dịch' : 'Trade'}
                  {incoming > 0 && <strong className="chart-trade-count">{incoming}</strong>}
                </button>
              )}
              <div className="chart-view-picker" role="group" aria-label={lang === 'vi' ? 'Góc nhìn bàn cờ' : 'Board View'}>
                <button type="button" aria-pressed={!is3D} onClick={() => setIs3D(false)} title={lang === 'vi' ? 'Chế độ 2D [Phím 2]' : '2D View [Key 2]'}><Map size={15} />2D</button>
                <button type="button" aria-pressed={is3D} onClick={() => setIs3D(true)} title={lang === 'vi' ? 'Chế độ 3D [Phím 3]' : '3D View [Key 3]'}><Box size={15} />3D</button>
              </div>
            </header>
            <div className="board-viewport">
              <Board
                gameState={gameState}
                sky={sky}
                subscribeBoard={subscribeBoard}
                myPlayerId={myPlayerId}
                selectedTileId={selectedTileId}
                onSelectTile={setSelectedTileId}
                missionTargetIds={missionTargetIds}
                onAction={sendAction}
                onOfferForTile={openTrades}
                onOpenFeederChart={openFeederChart}
                focusFeederTileId={feederFocus?.room === gameState.roomId && feederFocus.round === gameState.turnCount &&
                  feederFocus.captainId === activePlayer?.id ? feederFocus.tileId : undefined}
                isRolling={isRolling}
                activeCard={activeCard}
                onCloseCard={handleCloseCard}
                onCardPause={handleCardPause}
                cardDismissSeq={cardDismissSeq}
                is3D={is3D}
                onPawnMovingChange={setIsPawnMoving}
                onRentReceiptsChange={updateRent}
                highlightedTileId={highlightedTileId}
                reactions={reactions}
                quickChats={quickChats}
                pingedPlayer={pingedPlayer}
                onLocatePlayer={locatePlayer}
              />
            </div>
            <div className="chart-position" role="status">
              {boardNotice?.type === 'truckCall' ? (
                <TruckCallReceipt key={boardNotice.revision} call={boardNotice.call} captain={boardNotice.captain} stock={boardNotice.stock} is3D={is3D} />
              ) : boardNotice?.type === 'diversion' ? (
                <DiversionReceipt key={boardNotice.revision} change={boardNotice.change} captain={boardNotice.captain} />
              ) : boardNotice ? (
                <><NoticeIcon size={14} aria-hidden="true" /><strong>{boardNotice.text}</strong></>
              ) : (isRolling || isPawnMoving) ? (
                <><Compass size={14} className="animate-spin text-[#be165e]" aria-hidden="true" /><span className="text-slate-500">{lang === 'vi' ? 'Hành trình' : 'Underway'}</span><strong>{lang === 'vi' ? '🌊 Đang di chuyển trên biển…' : '🌊 Sailing to destination…'}</strong></>
              ) : (
                <><MapPin size={14} aria-hidden="true" /><span>{lang === 'vi' ? 'Vị trí tàu' : 'Position'}</span><strong>{BOARD_TILES[activePlayer.position].name}</strong></>
              )}
            </div>
          </section>
          <aside className="table-controls">
            <PlayerSidebar gameState={gameState} myPlayerId={myPlayerId} turnTimer={turnTimer} isPawnMoving={isPawnMoving}
              onOfferForTile={openTrades} rentReceipts={rent.visible} pendingRent={rent.pending} reactions={reactions} onLocatePlayer={locatePlayer} />
            <div className="table-actions">
              <Suspense fallback={null}>
                {freightGame && <RivalDispatch state={gameState} myPlayerId={myPlayerId} subscribeBoard={subscribeBoard} onInspectPort={setSelectedTileId} />}
                {freightGame ? <FreightDesk key={`${gameState.roomId}/${myPlayerId}`} gameState={gameState} myPlayerId={myPlayerId} is3D={is3D} onAction={sendAction}
                  remainingSeconds={turnTimer?.playerId === activePlayer.id ? turnTimer.seconds : undefined}
                  isPawnMoving={isPawnMoving}
                  onOpenFeederChart={openFeederChart} marketOpen={freightTool === 'market'} onOpenMarket={() => setFreightTool('market')}
                  onCloseMarket={() => setFreightTool(null)} onInspectPort={setSelectedTileId} /> : <ActionControls
                  gameState={gameState}
                  myPlayerId={myPlayerId}
                  onAction={sendAction}
                  onOpenTrades={() => openTrades()}
                  isRolling={isRolling}
                  isPawnMoving={isPawnMoving}
                  isAutoEndingTurn={isAutoEndingTurn}
                  onHighlightTile={setHighlightedTileId}
                />}
              </Suspense>
              {captain && mission && (!captain.isBankrupt || captain.secretMission?.isCompleted) && (
                <SecretMissionCardView gameState={gameState} player={captain} progress={mission}
                  showTargets={showMissionTargets} onToggleTargets={() => setShowMissionTargets(value => !value)}
                  onInspectTile={setSelectedTileId} />
              )}
            </div>
            <ReactionFloatingBar
              onSendReaction={sendReaction}
              onSendQuickChat={sendQuickChat}
              cooldownSeconds={reactionCooldownSeconds}
            />
          </aside>
          <Suspense fallback={null}>
            {tradeDesk && myPlayerId && canOpenTrades && (
              <TradeDesk gameState={gameState} myPlayerId={myPlayerId} initialTileId={tradeDesk.tileId}
                onAction={sendAction} onClose={() => setTradeDesk(null)} />
            )}
            {freightGame && !gameState.winnerId && freightTool === 'voyages' &&
              <VoyageLog gameState={gameState} myPlayerId={myPlayerId} onClose={() => setFreightTool(null)} />}
            {freightGame && !gameState.winnerId && freightTool && typeof freightTool === 'object' &&
              <FeederChartDialog state={gameState} {...freightTool} myPlayerId={myPlayerId} is3D={is3D} onAction={sendAction}
                onClose={() => setFreightTool(null)} onSailed={(tileId, keyboard) => {
                  if (keyboard) setFeederFocus({ room: gameState.roomId, round: gameState.turnCount, captainId: freightTool.captainId, tileId });
                  setFreightTool(null);
                }} />}
            {showRulesModal && <ModeGuideModal mode={freightGame ? 'logistics' : 'classic'} onClose={() => setShowRulesModal(false)} />}
            {gameState.winnerId && (
              <GameOverModal
                gameState={gameState}
                myPlayerId={myPlayerId}
                isHost={room?.hostId === myPlayerId}
                onRematch={rematchGame}
                onRestart={leaveRoom}
              />
            )}
          </Suspense>
        </main>
      )}
    </div>
  );
};
