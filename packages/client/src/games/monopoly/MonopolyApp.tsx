import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BOARD_TILES, GameCard, getMissionProgress, getVoyagePayment, STORM_DRIFT_STEPS, STORM_TUG_FEE, type PortStock } from '@one-monopoly/shared';
import { useSocket } from '../../hooks/useSocket.js';
import { Lobby } from '../../components/Lobby.js';
import { useMonopolyView } from './useMonopolyView.js';
import './monopoly-daylight.css';
import { Board } from '../../components/Board.js';
import { getBoardLighting } from '../../components/boardLighting.js';
import { PlayerSidebar, localizePlayerName } from '../../components/PlayerSidebar.js';
import { ActionControls } from '../../components/ActionControls.js';
import { DiversionReceipt, type DiversionEvent } from '../../components/DiversionReceipt.js';
import { TruckCallReceipt, type TruckCallEvent } from '../../components/TruckCallReceipt.js';
import { portGuide } from '../../components/ports/portGuide.js';
import { SecretMissionCardView } from '../../components/SecretMissionCardView.js';
import { ReactionFloatingBar } from '../../components/ReactionFloatingBar.js';
import type { RentReceipt } from '../../components/useBoardPlayback.js';
import { useI18n } from '../../i18n/I18nContext.js';
import { pickText } from '../../i18n/translations.js';
import { localizeBotName, localizeMission, localizeServerReason, localizeSideName, localizeTileName } from '../../i18n/helpers.js';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { soundEngine } from '../../utils/soundEngine.js';
import './chart-docking.css';
import { AlertCircle, BookOpen, Box, Check, CloudLightning, CloudRain, Compass, Eye, Gavel, Handshake, HelpCircle, LifeBuoy, LogOut, Map, MapPin, MessageSquarePlus, Moon, Radio, Route, Store, Sun, Truck, Volume2, VolumeX, X } from 'lucide-react';

const TradeDesk = lazy(() => import('../../components/TradeDesk.js').then((m) => ({ default: m.TradeDesk })));
const FreightDesk = lazy(() => import('../../components/CargoManifest.js').then((m) => ({ default: m.FreightDesk })));
const RivalDispatch = lazy(() => import('../../components/RivalDispatch.js').then((m) => ({ default: m.RivalDispatch })));
const VoyageLog = lazy(() => import('../../components/VoyageLog.js').then((m) => ({ default: m.VoyageLog })));
const FeederChartDialog = lazy(() => import('../../components/FeederChartDialog.js').then((m) => ({ default: m.FeederChartDialog })));
const GameOverModal = lazy(() => import('../../components/GameOverModal.js').then((m) => ({ default: m.GameOverModal })));
const ModeGuideModal = lazy(() => import('../../components/ModeGuideModal.js').then((m) => ({ default: m.ModeGuideModal })));

const FEEDBACK_FORM_URL = 'https://docs.google.com/spreadsheets/d/1CvtYPhEX1A_rxVMK0k8vZ8sJh2dPFj9mtp7vxGrLQgo/edit?usp=sharing';

const noticeIcons = { auction: Gavel, trade: Handshake, debt: LifeBuoy, freight: Truck };
type BoardNotice = { type: keyof typeof noticeIcons; text: string }
  | { type: 'truckCall'; call: TruckCallEvent; captain: string; stock: PortStock; revision: number }
  | { type: 'diversion'; change: DiversionEvent; captain: string; revision: number };
const weatherReadouts = {
  sun: { Icon: Sun, label: { en: 'Sunny', vi: 'Nắng', ko: '맑음', zh: '晴朗' } },
  moon: { Icon: Moon, label: { en: 'Clear Sky', vi: 'Trời quang', ko: '맑은 밤', zh: '晴夜' } },
  showers: { Icon: CloudRain, label: { en: 'Showers', vi: 'Mưa rào', ko: '소나기', zh: '阵雨' } },
  storm: { Icon: CloudLightning, label: { en: 'Storm', vi: 'Bão', ko: '폭풍', zh: '风暴' } },
};

export interface MonopolyAppProps { onBackToHub?: () => void; }

export const MonopolyApp: React.FC<MonopolyAppProps> = ({ onBackToHub }) => {
  const { t, lang, pick } = useI18n();
  const {
    isConnected,
    isStarting,
    isSpectator,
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
    spectateRoom,
    toggleReady,
    startGame,
    addBot,
    removeBot,
    kickPlayer,
    rematchGame,
    sendAction,
    sendReaction,
    sendQuickChat,
    leaveRoom,
  } = useSocket();

  const [copiedWatchLink, setCopiedWatchLink] = useState(false);
  const handleCopyWatchLink = async () => {
    if (!room) return;
    const url = `${window.location.origin}/?watch=${encodeURIComponent(room.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWatchLink(true);
      window.setTimeout(() => setCopiedWatchLink(false), 2000);
    } catch {
      window.prompt('Watch link:', url);
    }
  };

  const [activeCard, setActiveCard] = useState<GameCard | null>(null);
  const [cardDismissSeq, setCardDismissSeq] = useState(0);
  const [sailingCaptainId, setSailingCaptainId] = useState<string | null>(null);
  const isPawnMoving = sailingCaptainId !== null;
  const [dockCargoTarget, setDockCargoTarget] = useState<HTMLDivElement | null>(null);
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
  const { is3D, setIs3D, available: spatialAvailable } = useMonopolyView();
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
  }, [gameState, myPlayerId, isRolling, isPawnMoving, activeCard, selectedTileId, tradeDesk, freightTool, sendAction, setIs3D]);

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
      const curLang = langRef.current;
      const tr = (map: Record<'en' | 'vi' | 'ko' | 'zh', string>) => pickText(curLang, map);
      const tileLabel = (tileId: number) => localizeTileName(tileId, curLang);
      const playerLabel = (playerId?: string) => {
        const raw = state.players.find(p => p.id === playerId)?.name;
        return raw ? localizeBotName(raw, curLang) : t('logs.unnamedPlayer');
      };

      let logMsg = '';
      if (evt.type === 'BACKHAUL_ACCEPTED' || evt.type === 'BACKHAUL_EXPIRED' || evt.type === 'BACKHAUL_FULFILLED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.job.destinationTileId);
        if (evt.type === 'BACKHAUL_ACCEPTED') {
          logMsg = tr({
            en: `${who} accepted backhaul to ${port} (due Round ${evt.job.deadlineRound}).`,
            vi: `${who} nhận chuyến về ${port}, hạn vòng ${evt.job.deadlineRound}.`,
            ko: `${who}이(가) ${port}행 복화물 수락 (${evt.job.deadlineRound}라운드 기한).`,
            zh: `${who} 承接前往 ${port} 的回程货（截止第 ${evt.job.deadlineRound} 回合）。`,
          });
        } else if (evt.type === 'BACKHAUL_FULFILLED') {
          logMsg = tr({
            en: `${who} completed backhaul to ${port}.`,
            vi: `${who} hoàn thành chuyến về ${port}.`,
            ko: `${who}이(가) ${port}행 복화물 배송 완료.`,
            zh: `${who} 完成前往 ${port} 的回程货。`,
          });
        } else {
          logMsg = tr({
            en: `${who}'s backhaul to ${port} expired.`,
            vi: `Chuyến về ${port} của ${who} đã hết hiệu lực.`,
            ko: `${who}의 ${port}행 복화물이 만료되었습니다.`,
            zh: `${who} 前往 ${port} 的回程货已过期。`,
          });
        }
        setBoardNotice({ type: 'freight', text: logMsg });
      } else if (evt.type === 'FREIGHT_TENDER_BID' || evt.type === 'FREIGHT_TENDER_BID_WITHDRAWN') {
        const who = playerLabel(evt.playerId);
        logMsg = evt.type === 'FREIGHT_TENDER_BID'
          ? tr({
              en: `${who} submitted a sealed freight bid.`,
              vi: `${who} đã gửi chào giá kín cho chủ hàng.`,
              ko: `${who}이(가) 화주 비공개 입찰을 제출했습니다.`,
              zh: `${who} 提交了一份密封运费报价。`,
            })
          : tr({
              en: `${who} withdrew a sealed bid.`,
              vi: `${who} đã rút báo giá kín.`,
              ko: `${who}이(가) 비공개 입찰을 철회했습니다.`,
              zh: `${who} 撤回了密封报价。`,
            });
      } else if (evt.type === 'FREIGHT_TENDER_AWARDED' || evt.type === 'FREIGHT_CONTRACT_FULFILLED' || evt.type === 'FREIGHT_CONTRACT_EXPIRED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.destinationTileId);
        if (evt.type === 'FREIGHT_TENDER_AWARDED') {
          logMsg = tr({
            en: `${who} won tender to ${port} (due Round ${evt.deliveryRound}, +$${evt.amount}M on-time bonus).`,
            vi: `${who} trúng thầu giao tại ${port} trong vòng ${evt.deliveryRound}, thưởng $${evt.amount}M nếu đúng hạn.`,
            ko: `${who}이(가) ${port}행 입찰 낙찰 (${evt.deliveryRound}라운드 기한, 정시 보너스 +$${evt.amount}M).`,
            zh: `${who} 中标 ${port} 货运合同（第 ${evt.deliveryRound} 回合交付，准时奖励 +$${evt.amount}M）。`,
          });
        } else if (evt.type === 'FREIGHT_CONTRACT_FULFILLED') {
          logMsg = tr({
            en: `${who} delivered on time at ${port} (+$${evt.amount}M contract bonus).`,
            vi: `${who} đã giao đúng hạn tại ${port} và nhận thêm $${evt.amount}M tiền thưởng hợp đồng.`,
            ko: `${who}이(가) ${port} 정시 배송 완료 (계약 보너스 +$${evt.amount}M).`,
            zh: `${who} 准时在 ${port} 交货（合同奖励 +$${evt.amount}M）。`,
          });
        } else {
          logMsg = tr({
            en: `${who}'s contract to ${port} expired.`,
            vi: `Hợp đồng giao tại ${port} của ${who} đã hết hạn.`,
            ko: `${who}의 ${port} 배송 계약이 만료되었습니다.`,
            zh: `${who} 发往 ${port} 的货运合同已过期。`,
          });
        }
        setBoardNotice({ type: 'freight', text: logMsg });
      } else if (evt.type === 'PORT_TRUCK_CALLED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.tileId);
        const stock = state.logistics?.ports[evt.tileId];
        logMsg = evt.operation === 'export'
          ? tr({
              en: `${who} called Round ${evt.scheduledRound} export truck early at ${port}.`,
              vi: `${who} gọi sớm xe xuất của vòng ${evt.scheduledRound} tại ${port}.`,
              ko: `${who}이(가) ${port}에서 ${evt.scheduledRound}라운드 수출 트럭을 조기 호출했습니다.`,
              zh: `${who} 在 ${port} 提前调派了第 ${evt.scheduledRound} 回合的出口卡车。`,
            })
          : tr({
              en: `${who} called Round ${evt.scheduledRound} import truck early at ${port}.`,
              vi: `${who} gọi sớm xe nhận hàng của vòng ${evt.scheduledRound} tại ${port}.`,
              ko: `${who}이(가) ${port}에서 ${evt.scheduledRound}라운드 수입 트럭을 조기 호출했습니다.`,
              zh: `${who} 在 ${port} 提前调派了第 ${evt.scheduledRound} 回合的提货卡车。`,
            });
        if (stock) setBoardNotice({ type: 'truckCall', call: evt, captain: who, stock, revision: state.cargoRevision ?? 0 });
      } else if (evt.type === 'CARGO_LOADED' || evt.type === 'CARGO_UNLOADED' || evt.type === 'CARGO_DESTINATION_CHANGED') {
        const who = playerLabel(evt.playerId);
        const to = tileLabel(evt.destinationTileId);
        const box = evt.reeferDueRound !== undefined
          ? tr({ en: 'reefer container', vi: 'container lạnh', ko: '냉동 컨테이너', zh: '冷箱' })
          : evt.kind === 'empty'
            ? tr({ en: 'empty container', vi: 'container rỗng', ko: '공컨테이너', zh: '空箱' })
            : tr({ en: 'laden container', vi: 'container hàng', ko: '적재 컨테이너', zh: '重箱' });
        if (evt.type === 'CARGO_LOADED') {
          logMsg = tr({
            en: `${who} loaded ${box} bound for ${to}.`,
            vi: `${who} đã xếp ${box} lên tàu đi ${to}.`,
            ko: `${who}이(가) ${to}행 ${box}을(를) 선적했습니다.`,
            zh: `${who} 已装载发往 ${to} 的${box}。`,
          });
        } else if (evt.type === 'CARGO_UNLOADED') {
          logMsg = tr({
            en: `${who} discharged ${box} at ${to} (+$${getVoyagePayment(evt)}M).`,
            vi: `${who} giao ${box} cho xe tại ${to}, nhận $${getVoyagePayment(evt)}M.`,
            ko: `${who}이(가) ${to}에서 ${box} 하역 완료 (+$${getVoyagePayment(evt)}M).`,
            zh: `${who} 在 ${to} 卸下${box}（+$${getVoyagePayment(evt)}M）。`,
          });
          if (evt.streetTurn) {
            logMsg += tr({
              en: ' Street-turn added +1 export lot at berth.',
              vi: ' Vỏ được chuyển thẳng để đóng thêm 1 lô hàng xuất tại bến.',
              ko: ' 스트리트 턴으로 선석에 수출 화물 +1로트 추가.',
              zh: ' 原地回用使泊位新增 +1 批出口货。',
            });
          }
        } else {
          const from = tileLabel(evt.previousDestinationTileId);
          logMsg = tr({
            en: `${who} diverted ${box} from ${from} to ${to}.`,
            vi: `${who} đổi cảng đích của ${box} từ ${from} sang ${to}.`,
            ko: `${who}이(가) ${box} 목적항을 ${from}에서 ${to}(으)로 변경했습니다.`,
            zh: `${who} 将${box}的目的港从 ${from} 改为 ${to}。`,
          });
        }
        setBoardNotice(evt.type === 'CARGO_DESTINATION_CHANGED'
          ? { type: 'diversion', change: evt, captain: who, revision: state.cargoRevision ?? 0 }
          : { type: 'freight', text: logMsg });
      } else if (state.mode === 'logistics' && evt.type === 'SHIP_STEPPED') {
        const who = playerLabel(evt.playerId);
        const port = tileLabel(evt.to);
        logMsg = evt.feeder
          ? tr({
              en: `${who} took a feeder service to ${port}.`,
              vi: `${who} dùng chuyến trung chuyển để cập cảng ${port}.`,
              ko: `${who}이(가) 피더 노선으로 ${port}에 입항했습니다.`,
              zh: `${who} 通过支线驳船抵达 ${port}。`,
            })
          : tr({
              en: `${who} arrived at ${port}.`,
              vi: `${who} cập cảng ${port}.`,
              ko: `${who}이(가) ${port}에 입항했습니다.`,
              zh: `${who} 抵达 ${port}。`,
            });
        setBoardNotice(null);
      } else if (evt.type === 'LOGISTICS_TURN_ENDED') {
        setBoardNotice(null);
      } else if (evt.type === 'DICE_ROLLED') {
        setBoardNotice(null);
        const who = playerLabel(evt.playerId);
        const total = evt.dice[0] + evt.dice[1];
        logMsg = tr({
          en: `🎲 ${who} rolled ${evt.dice[0]} + ${evt.dice[1]} = ${total}`,
          vi: `🎲 ${who} đổ được ${evt.dice[0]} + ${evt.dice[1]} = ${total}`,
          ko: `🎲 ${who}: ${evt.dice[0]} + ${evt.dice[1]} = ${total}`,
          zh: `🎲 ${who} 掷出 ${evt.dice[0]} + ${evt.dice[1]} = ${total}`,
        });
      } else if (evt.type === 'AUCTION_STARTED') {
        const property = tileLabel(evt.tileId);
        logMsg = tr({
          en: `Auction opened for ${property}.`,
          vi: `Mở đấu giá ${property}.`,
          ko: `${property} 공개 경매 시작.`,
          zh: `${property} 公开拍卖开始。`,
        });
      } else if (evt.type === 'AUCTION_ENDED') {
        const property = tileLabel(evt.tileId);
        const winner = state.players.find(player => player.id === evt.winnerId);
        const winnerName = winner ? localizeBotName(winner.name, curLang) : '';
        logMsg = winner
          ? tr({
              en: `${winnerName} won ${property} auction for $${evt.price}M.`,
              vi: `${winnerName} thắng đấu giá ${property} với giá $${evt.price}M.`,
              ko: `${winnerName}이(가) ${property} 경매를 $${evt.price}M에 낙찰받았습니다.`,
              zh: `${winnerName} 以 $${evt.price}M 拍下 ${property}。`,
            })
          : tr({
              en: `${property} went unsold.`,
              vi: `${property} chưa có người mua.`,
              ko: `${property}이(가) 유찰되었습니다.`,
              zh: `${property} 流拍。`,
            });
        setBoardNotice({ type: 'auction', text: logMsg });
      } else if (evt.type === 'TRADE_OFFERED' && evt.offer.sellerId === myPlayerId) {
        const buyer = playerLabel(evt.offer.buyerId);
        const property = tileLabel(evt.offer.tileId);
        logMsg = tr({
          en: `${buyer} offered $${evt.offer.price}M for ${property}.`,
          vi: `${buyer} đề nghị mua ${property} với giá $${evt.offer.price}M.`,
          ko: `${buyer}이(가) ${property}에 $${evt.offer.price}M을 제안했습니다.`,
          zh: `${buyer} 出价 $${evt.offer.price}M 收购 ${property}。`,
        });
        setBoardNotice({ type: 'trade', text: logMsg });
      } else if (evt.type === 'TRADE_CLOSED') {
        const { buyerId, sellerId, price, tileId } = evt.offer;
        const property = tileLabel(tileId);
        if (evt.result === 'ACCEPTED') {
          logMsg = tr({
            en: `${playerLabel(buyerId)} bought ${property} from ${playerLabel(sellerId)} for $${price}M.`,
            vi: `${playerLabel(buyerId)} mua ${property} từ ${playerLabel(sellerId)} với giá $${price}M.`,
            ko: `${playerLabel(buyerId)}이(가) ${playerLabel(sellerId)}로부터 ${property}을(를) $${price}M에 매입했습니다.`,
            zh: `${playerLabel(buyerId)} 以 $${price}M 从 ${playerLabel(sellerId)} 购入 ${property}。`,
          });
        } else if (myPlayerId === buyerId || myPlayerId === sellerId) {
          const status = evt.result === 'DECLINED'
            ? tr({ en: 'was declined', vi: 'đã bị từ chối', ko: '거절됨', zh: '已被拒绝' })
            : evt.result === 'WITHDRAWN'
              ? tr({ en: 'was withdrawn', vi: 'đã được rút lại', ko: '철회됨', zh: '已撤回' })
              : tr({ en: 'expired', vi: 'đã hết hiệu lực', ko: '만료됨', zh: '已过期' });
          logMsg = tr({
            en: `Offer of $${price}M for ${property} ${status}.`,
            vi: `Đề nghị mua ${property} với giá $${price}M ${status}.`,
            ko: `${property} $${price}M 제안이 ${status}.`,
            zh: `${property} $${price}M 报价${status}。`,
          });
        }
        if (logMsg && (evt.result === 'ACCEPTED' || !tradeSettled)) setBoardNotice({ type: 'trade', text: logMsg });
      } else if (evt.type === 'STORM_RESOLVED') {
        logMsg = evt.choice === 'TUG'
          ? tr({
              en: `⚓ Hired tugboat to hold position (-$${STORM_TUG_FEE}M)`,
              vi: `⚓ Thuê tàu kéo giữ vị trí với phí $${STORM_TUG_FEE}M`,
              ko: `⚓ 예인선 호출로 위치 유지 (-$${STORM_TUG_FEE}M)`,
              zh: `⚓ 呼叫拖轮稳住船位 (-$${STORM_TUG_FEE}M)`,
            })
          : tr({
              en: `🌊 Drifted back ${Math.abs(STORM_DRIFT_STEPS)} tiles in storm`,
              vi: `🌊 Tàu trôi lùi ${Math.abs(STORM_DRIFT_STEPS)} ô trong bão`,
              ko: `🌊 폭풍으로 ${Math.abs(STORM_DRIFT_STEPS)}칸 표류 후퇴`,
              zh: `🌊 风暴中漂流后退 ${Math.abs(STORM_DRIFT_STEPS)} 格`,
            });
      } else if (evt.type === 'PASSED_GO') {
        const who = playerLabel(evt.playerId);
        logMsg = tr({
          en: `🏁 ${who} passed Singapore Hub (+$${evt.reward}M)`,
          vi: `🏁 ${who} đi qua Singapore Hub nhận $${evt.reward}M`,
          ko: `🏁 ${who}이(가) 싱가포르 허브 통과 (+$${evt.reward}M)`,
          zh: `🏁 ${who} 经过新加坡枢纽 (+$${evt.reward}M)`,
        });
      } else if (evt.type === 'TILE_PURCHASED' && sale?.tileId !== evt.tileId) {
        const who = playerLabel(evt.playerId);
        const property = tileLabel(evt.tileId);
        logMsg = tr({
          en: `🏗️ ${who} purchased ${property} for $${evt.price}M`,
          vi: `🏗️ ${who} đã mua ${property} với giá $${evt.price}M`,
          ko: `🏗️ ${who}이(가) ${property}을(를) $${evt.price}M에 매입`,
          zh: `🏗️ ${who} 以 $${evt.price}M 购买了 ${property}`,
        });
      } else if (evt.type === 'DEMURRAGE_PAID') {
        logMsg = tr({
          en: `💸 Paid $${evt.amount}M demurrage fee`,
          vi: `💸 Nộp $${evt.amount}M phí lưu bãi`,
          ko: `💸 체선료 $${evt.amount}M 납부`,
          zh: `💸 缴纳 $${evt.amount}M 滞期费`,
        });
      } else if (evt.type === 'DEBT_SETTLED') {
        const debtor = playerLabel(evt.debtorId);
        logMsg = tr({
          en: `${debtor} settled $${evt.amount}M debt.`,
          vi: `${debtor} đã thanh toán khoản nợ $${evt.amount}M.`,
          ko: `${debtor}이(가) $${evt.amount}M 부채를 정산했습니다.`,
          zh: `${debtor} 结清了 $${evt.amount}M 债务。`,
        });
        setBoardNotice({ type: 'debt', text: logMsg });
      } else if (evt.type === 'TILE_MORTGAGED') {
        const property = tileLabel(evt.tileId);
        logMsg = tr({
          en: `⚓ Mortgaged ${property} (+$${evt.amount}M).`,
          vi: `⚓ Thế chấp ${property}, nhận $${evt.amount}M.`,
          ko: `⚓ ${property} 저당 (+$${evt.amount}M).`,
          zh: `⚓ 抵押 ${property} (+$${evt.amount}M)。`,
        });
      } else if (evt.type === 'SENT_TO_HOLD') {
        const localizedReason = localizeServerReason(evt.reason, curLang);
        logMsg = tr({
          en: `⚓ Detained at Customs Hold: ${localizedReason}`,
          vi: `⚓ Bị giữ tàu kiểm hóa: ${localizedReason}`,
          ko: `⚓ 세관 억류: ${localizedReason}`,
          zh: `⚓ 被海关暂扣：${localizedReason}`,
        });
      } else if (evt.type === 'RELEASED_FROM_HOLD') {
        logMsg = tr({
          en: '🚢 Cleared Customs Hold',
          vi: '🚢 Đã được thông quan hải quan',
          ko: '🚢 세관 통관 완료',
          zh: '🚢 已完成海关放行',
        });
      } else if (evt.type === 'CONTAINER_BUILT') {
        const property = tileLabel(evt.tileId);
        logMsg = tr({
          en: `📦 Upgraded ${property} to Level ${evt.newLevel}`,
          vi: `📦 Nâng cấp ${property} lên cấp ${evt.newLevel}`,
          ko: `📦 ${property} Lv.${evt.newLevel} 업그레이드`,
          zh: `📦 ${property} 升级至 ${evt.newLevel} 级`,
        });
      } else if (evt.type === 'CONTAINER_SOLD') {
        logMsg = tr({
          en: `💰 Sold container (+$${evt.refund}M)`,
          vi: `💰 Bán bớt container thu hồi $${evt.refund}M`,
          ko: `💰 컨테이너 매각 (+$${evt.refund}M)`,
          zh: `💰 出售集装箱 (+$${evt.refund}M)`,
        });
      } else if (evt.type === 'GREEN_FLEET_UPGRADED') {
        logMsg = tr({
          en: '🌱 Upgraded to Green Fuel Fleet',
          vi: '🌱 Nâng cấp Tàu Nhiên Liệu Xanh (Green Fuel Ready)',
          ko: '🌱 친환경 연료 선대 업그레이드',
          zh: '🌱 升级为绿色燃料船队',
        });
      } else if (evt.type === 'SLOT_CHARTER_ACCEPTED') {
        logMsg = tr({
          en: '🤝 "As ONE, We Can": Slot Charter active (-50% port fee)',
          vi: '🤝 Liên minh "As ONE, We Can": Chia sẻ chỗ thành công (giảm 50% cước)',
          ko: '🤝 "As ONE, We Can": 선복 공유 활성화 (통행료 50% 할인)',
          zh: '🤝 “As ONE, We Can”：舱位共享已激活（通行费减半）',
        });
      } else if (evt.type === 'SLOT_CHARTER_RENT_SPLIT') {
        const ownerAmt = evt.ownerAmount ?? evt.splitAmount;
        logMsg = tr({
          en: `⚓ Owner received $${ownerAmt}M, partner received $${evt.splitAmount}M`,
          vi: `⚓ Chủ cảng nhận $${ownerAmt}M, đối tác nhận $${evt.splitAmount}M`,
          ko: `⚓ 소유자 $${ownerAmt}M, 파트너 $${evt.splitAmount}M 수령`,
          zh: `⚓ 港主获得 $${ownerAmt}M，盟友获得 $${evt.splitAmount}M`,
        });
      } else if (evt.type === 'MISSION_COMPLETED') {
        const captain = playerLabel(evt.playerId);
        const missionTitle = localizeMission(evt.mission, curLang).title;
        logMsg = tr({
          en: `🎯 ${captain} completed ${missionTitle} (+$${evt.reward}M)!`,
          vi: `🎯 ${captain} hoàn thành ${missionTitle} (+$${evt.reward}M)!`,
          ko: `🎯 ${captain}이(가) ${missionTitle} 완료 (+$${evt.reward}M)!`,
          zh: `🎯 ${captain} 完成 ${missionTitle} (+$${evt.reward}M)！`,
        });
      } else if (evt.type === 'CARBON_TAX_EXEMPTED') {
        logMsg = tr({
          en: '🌱 100% Carbon Tax exempted via Green Fleet',
          vi: '🌱 Miễn 100% Thuế Carbon nhờ Tàu Nhiên Liệu Xanh',
          ko: '🌱 친환경 선대로 탄소세 100% 면제',
          zh: '🌱 凭借绿色船队免征 100% 碳税',
        });
      } else if (evt.type === 'CANAL_TRANSITED') {
        const name = playerLabel(evt.playerId);
        if (evt.choice === 'TRANSIT') {
          const toName = tileLabel(evt.to);
          logMsg = tr({
            en: `🚢 ${name} cruised via canal to ${toName} (-$${evt.fee}M)`,
            vi: `🚢 ${name} quá cảnh qua kênh đào tới ${toName} (-$${evt.fee}M)`,
            ko: `🚢 ${name}이(가) 운하로 ${toName} 이동 (-$${evt.fee}M)`,
            zh: `🚢 ${name} 经运河过境至 ${toName} (-$${evt.fee}M)`,
          });
        } else if (evt.choice === 'ROLL_AGAIN') {
          logMsg = tr({
            en: `⚡ ${name} paid $${evt.fee}M to roll again immediately`,
            vi: `⚡ ${name} nộp $${evt.fee}M để tăng tốc gieo xúc xắc tiếp`,
            ko: `⚡ ${name}이(가) $${evt.fee}M을 내고 즉시 재굴림`,
            zh: `⚡ ${name} 支付 $${evt.fee}M 立即再掷一次`,
          });
        } else {
          logMsg = tr({
            en: `⚓ ${name} anchored safely in canal harbor`,
            vi: `⚓ ${name} neo đậu an toàn tại khu vực kênh đào`,
            ko: `⚓ ${name}이(가) 운하 항만에 안전 정박`,
            zh: `⚓ ${name} 在运河港区安全停泊`,
          });
        }
      } else if (evt.type === 'PROPERTY_TAKEOVER') {
        const tileName = tileLabel(evt.tileId);
        const buyerName = playerLabel(evt.newOwnerId);
        const prevName = playerLabel(evt.previousOwnerId);
        logMsg = tr({
          en: `🏴‍☠️ ${buyerName} acquired ${tileName} from ${prevName} for $${evt.price}M!`,
          vi: `🏴‍☠️ ${buyerName} thâu tóm ${tileName} từ ${prevName} với giá $${evt.price}M!`,
          ko: `🏴‍☠️ ${buyerName}이(가) ${prevName}로부터 ${tileName}을(를) $${evt.price}M에 인수!`,
          zh: `🏴‍☠️ ${buyerName} 以 $${evt.price}M 从 ${prevName} 手中收购 ${tileName}！`,
        });
      } else if (evt.type === 'PLAYER_BANKRUPT') {
        const who = playerLabel(evt.debtorId);
        logMsg = tr({
          en: `💥 ${who} declared bankruptcy!`,
          vi: `💥 ${who} đã tuyên bố phá sản!`,
          ko: `💥 ${who}이(가) 파산을 선언했습니다!`,
          zh: `💥 ${who} 宣布破产！`,
        });
      } else if (evt.type === 'GAME_OVER' && evt.reason?.type === 'MONOPOLY_LINE') {
        const who = playerLabel(evt.winnerId);
        const sideLabel = localizeSideName(evt.reason.sideIndex, curLang);
        logMsg = tr({
          en: `🏆 ${who} won by Monopoly (owned all of ${sideLabel})!`,
          vi: `🏆 ${who} thắng độc quyền (sở hữu trọn ${sideLabel} của bàn cờ)!`,
          ko: `🏆 ${who} 독점 승리 (${sideLabel} 전체 소유)!`,
          zh: `🏆 ${who} 达成垄断胜利（独占 ${sideLabel} 全部资产）！`,
        });
      } else if (evt.type === 'GAME_OVER' && evt.reason?.type === 'MONOPOLY_TRIPLE_COLOR') {
        const who = playerLabel(evt.winnerId);
        logMsg = tr({
          en: `🏆 ${who} won by Monopoly (completed ${evt.reason.groups.length} color sets)!`,
          vi: `🏆 ${who} thắng độc quyền (hoàn thành ${evt.reason.groups.length} bộ màu)!`,
          ko: `🏆 ${who} 독점 승리 (${evt.reason.groups.length}개 색상 세트 완성)!`,
          zh: `🏆 ${who} 达成垄断胜利（集齐 ${evt.reason.groups.length} 组同色）！`,
        });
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
  const localTurn = !isSpectator && !!activePlayer && activePlayer.id === myPlayerId &&
    !activePlayer.isBankrupt && !room?.players.find(player => player.id === myPlayerId)?.isBot;
  const dockPurchase = localTurn && !freightGame && !gameState?.winnerId &&
    gameState?.phase === 'AWAITING_BUY_DECISION' && !isRolling && !isPawnMoving;
  const activeName = activePlayer ? localizePlayerName(activePlayer.name, lang) : '';
  const sailingCaptain = gameState?.players.find(player => player.id === sailingCaptainId);
  const movementName = sailingCaptain ? localizePlayerName(sailingCaptain.name, lang) : activeName;
  const showingRoll = isRolling && (!sailingCaptainId || sailingCaptainId === activePlayer?.id);
  const classicControls = gameState && !freightGame && !isSpectator ? (
    <ActionControls
      gameState={gameState}
      myPlayerId={myPlayerId}
      onAction={sendAction}
      onOpenTrades={() => openTrades()}
      isRolling={isRolling}
      isPawnMoving={isPawnMoving}
      isAutoEndingTurn={isAutoEndingTurn}
      onHighlightTile={setHighlightedTileId}
    />
  ) : null;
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
    <div className={gameState ? "chart-app monopoly-match" : "chart-app"}>
      <header className="chart-masthead">
        <div className="chart-brand">
          <Compass aria-hidden="true" />
          <div><strong>ONE</strong> <span>Monopoly</span></div>
        </div>
        <nav className="chart-nav" aria-label={pick({ en: 'Room navigation', vi: 'Thông tin phòng', ko: '방 정보', zh: '房间信息' })}>
          {onBackToHub && !room && (
            <button
              type="button"
              className="chart-nav-icon px-2.5 text-xs font-bold gap-1 flex items-center"
              onClick={onBackToHub}
              title={pick({ en: 'Back to Games', vi: 'Chọn game khác', ko: '게임 목록', zh: '返回游戏大厅' })}
            >
              <span>←</span>
              <span className="hidden sm:inline">{pick({ en: 'Games', vi: 'Game khác', ko: '게임', zh: '大厅' })}</span>
            </button>
          )}
          <button
            type="button"
            className="chart-nav-icon"
            onClick={toggleSound}
            aria-pressed={!isMuted}
            title={isMuted ? pick({ en: 'Unmute SFX', vi: 'Bật âm thanh SFX', ko: '효과음 켜기', zh: '开启音效' }) : pick({ en: 'Mute SFX', vi: 'Tắt âm thanh SFX', ko: '효과음 끄기', zh: '关闭音效' })}
            aria-label={isMuted ? pick({ en: 'Unmute sound', vi: 'Bật âm thanh', ko: '소리 켜기', zh: '开启声音' }) : pick({ en: 'Mute sound', vi: 'Tắt âm thanh', ko: '소리 끄기', zh: '关闭声音' })}
          >
            {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <LanguageToggle variant={gameState ? "light" : "dark"} />
          <a
            href={FEEDBACK_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="chart-nav-icon hover:text-[#f5a3c5] transition-colors"
            title={pick({ en: 'Send Game Feedback', vi: 'Gửi góp ý cải thiện game', ko: '게임 피드백 보내기', zh: '提交游戏反馈' })}
            aria-label={pick({ en: 'Send Game Feedback', vi: 'Gửi góp ý cải thiện game', ko: '게임 피드백 보내기', zh: '提交游戏反馈' })}
          >
            <MessageSquarePlus size={17} aria-hidden="true" />
          </a>
          {room && <span className="chart-room">{t('common.room')} <b>{room.id}</b></span>}
          {room && (isSpectator || (room.spectatorCount ?? 0) > 0) && (
            <span
              data-testid="live-spectator-badge"
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-600/25 border border-rose-400/60 text-rose-100"
              title={pick({ en: 'Live spectators watching', vi: 'Khán giả đang xem trực tiếp', ko: '실시간 관전자 수', zh: '正在实时观战人数' })}
            >
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" aria-hidden="true" />
              <span>LIVE</span>
              <Eye size={12} aria-hidden="true" />
              <span>{room.spectatorCount ?? 0}</span>
            </span>
          )}
          {room && (
            <button
              type="button"
              data-testid="header-copy-watch-btn"
              className="chart-nav-icon hover:text-[#f5a3c5] transition-colors"
              onClick={handleCopyWatchLink}
              title={
                copiedWatchLink
                  ? pick({ en: 'Watch link copied!', vi: 'Đã chép link xem trực tiếp!', ko: '관전 링크 복사됨!', zh: '已复制观战链接！' })
                  : pick({ en: 'Copy live spectator link', vi: 'Sao chép link xem trực tiếp', ko: '실시간 관전 링크 복사', zh: '复制实时观战链接' })
              }
              aria-label={pick({ en: 'Copy live spectator link', vi: 'Sao chép link xem trực tiếp', ko: '실시간 관전 링크 복사', zh: '复制实时观战链接' })}
            >
              {copiedWatchLink ? <Check size={16} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          )}
          <span className={`chart-connection ${isConnected ? 'online' : ''}`} title={isConnected ? t('common.online') : t('common.connecting')}>
            <Radio size={16} aria-hidden="true" />
            <span>{isConnected ? t('common.online') : t('common.connecting')}</span>
          </span>
          {gameState && (
            <button
              type="button"
              className="chart-nav-icon"
              onClick={() => setShowRulesModal(true)}
              aria-haspopup="dialog"
              title={pick({ en: 'Guide & Rules', vi: 'Hướng dẫn & Luật chơi', ko: '가이드 및 규칙', zh: '指南与规则' })}
              aria-label={pick({ en: 'Guide & Rules', vi: 'Hướng dẫn & Luật chơi', ko: '가이드 및 규칙', zh: '指南与规则' })}
            >
              <HelpCircle size={17} />
            </button>
          )}
          {gameState && (
            <details ref={logDetailsRef} className="chart-log">
              <summary aria-label={t('common.operationLog')}><BookOpen size={17} /> <span>{t('common.logs')}</span></summary>
              <div className="chart-log-popover">
                <h2>{t('common.operationLog')}</h2>
                {eventLogs.length === 0
                  ? <p>{t('common.emptyLog')}</p>
                  : <ol>{eventLogs.map((log, idx) => <li key={idx}>{log}</li>)}</ol>}
              </div>
            </details>
          )}
          {room && <button className="chart-nav-icon" onClick={leaveRoom} title={t('common.leaveRoom')} aria-label={t('common.leaveRoom')}><LogOut size={17} /></button>}
        </nav>
      </header>

      {errorMsg && (
        <div className="chart-error" role="alert">
          <AlertCircle size={17} />
          <span>{errorMsg}</span>
          <button onClick={clearError} aria-label={t('common.close')}><X size={16} /></button>
        </div>
      )}

      {!room || !gameState || !activePlayer || !sky ? (
        <main className="chart-lobby-main">
          <Lobby
            room={room}
            isStarting={isStarting}
            isSpectator={isSpectator}
            myPlayerId={myPlayerId}
            onCreateRoom={createRoom}
            onJoinRoom={joinRoom}
            onSpectateRoom={spectateRoom}
            onToggleReady={toggleReady}
            onStartGame={startGame}
            onAddBot={addBot}
            onRemoveBot={removeBot}
            onKickPlayer={kickPlayer}
            onLeaveRoom={leaveRoom}
          />
        </main>
      ) : (
        <main className="game-table">
          <section className="chart-sheet" aria-label={t('common.chartHeading')}>
            <header className="chart-sheet-header">
              <div className="chart-sheet-heading">
                <h1>{freightGame
                  ? pick({ en: 'Global Logistics', vi: 'Vận tải toàn cầu', ko: '글로벌 물류', zh: '全球物流' })
                  : pick({ en: 'Classic Monopoly', vi: 'Cờ tỷ phú cổ điển', ko: '클래식 모노폴리', zh: '经典大富翁' })}</h1>
                <div className="chart-voyage-meta">
                  <span>{t('common.round')} {gameState.turnCount}</span>
                  <span className="chart-weather-readout" role="status"><conditions.Icon size={13} aria-hidden="true" />{t(`common.sky_${sky.phase}`)} · {conditions.label[lang]}</span>
                </div>
              </div>
              {freightGame && <div className="freight-chart-tools" role="group" aria-label={pick({ en: 'Logistics Tools', vi: 'Công cụ vận tải', ko: '물류 도구', zh: '物流工具' })}>
                <button type="button" data-freight-tool="market" aria-haspopup="dialog" onClick={() => setFreightTool('market')}>
                  <Store size={15} aria-hidden="true" />{pick({ en: 'Port Market', vi: 'Thị trường cảng', ko: '항만 시장', zh: '港口市场' })}
                </button>
                <button type="button" data-freight-tool="voyages" aria-haspopup="dialog" onClick={() => setFreightTool('voyages')}>
                  <Route size={15} aria-hidden="true" />{pick({ en: 'Voyage Log', vi: 'Sổ chuyến', ko: '항해 일지', zh: '航次日志' })}
                </button>
              </div>}
              {canOpenTrades && (
                <button type="button" className="chart-trade-open" onClick={() => openTrades()} aria-haspopup="dialog"
                  aria-label={pick({ en: 'Trade', vi: 'Giao dịch', ko: '거래', zh: '交易' })} aria-expanded={!!tradeDesk}>
                  <Handshake size={16} aria-hidden="true" /> {pick({ en: 'Trade', vi: 'Giao dịch', ko: '거래', zh: '交易' })}
                  {incoming > 0 && <strong className="chart-trade-count">{incoming}</strong>}
                </button>
              )}
              <div className="chart-view-picker" role="group" aria-label={pick({ en: 'Board View', vi: 'Góc nhìn bàn cờ', ko: '보드 보기', zh: '棋盘视角' })}>
                <button type="button" aria-pressed={!is3D} onClick={() => setIs3D(false)} title={pick({ en: '2D View [2]', vi: 'Chế độ 2D [Phím 2]', ko: '2D 보기 [2]', zh: '2D 视角 [2]' })}><Map size={15} />2D</button>
                <button type="button" aria-pressed={is3D} disabled={!spatialAvailable} onClick={() => setIs3D(true)}
                  title={!spatialAvailable ? pick({ en: '3D is unavailable on this device', vi: 'Thiết bị này không hỗ trợ 3D', ko: '이 기기에서 3D를 사용할 수 없습니다', zh: '此设备不支持 3D' }) : pick({ en: '3D View [3]', vi: 'Chế độ 3D [Phím 3]', ko: '3D 보기 [3]', zh: '3D 视角 [3]' })}><Box size={15} />3D</button>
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
                onSailingCaptainChange={setSailingCaptainId}
                onRentReceiptsChange={updateRent}
                highlightedTileId={highlightedTileId}
                reactions={reactions}
                quickChats={quickChats}
                pingedPlayer={pingedPlayer}
                onLocatePlayer={locatePlayer}
              />
            </div>
            <footer className="chart-docking-footer">
              <div className="chart-position" role="status" data-docking-stage={showingRoll ? 'rolling' : isPawnMoving ? 'underway' : 'settled'}>
                {(isRolling || isPawnMoving) ? (
                  <><Compass size={15} aria-hidden="true" /><strong>{movementName}</strong><span>{showingRoll ? t('actions.rolling') : t('actions.moving')}</span></>
                ) : boardNotice?.type === 'truckCall' ? (
                  <TruckCallReceipt key={boardNotice.revision} call={boardNotice.call} captain={boardNotice.captain} stock={boardNotice.stock} is3D={is3D} />
                ) : boardNotice?.type === 'diversion' ? (
                  <DiversionReceipt key={boardNotice.revision} change={boardNotice.change} captain={boardNotice.captain} />
                ) : boardNotice ? (
                  <><NoticeIcon size={15} aria-hidden="true" /><strong>{boardNotice.text}</strong></>
                ) : (
                  <><MapPin size={15} aria-hidden="true" />
                    <span>{gameState.winnerId ? t('common.shipPosition') : localTurn
                      ? pick({ en: 'Your turn', vi: 'Lượt của bạn', ko: '내 차례', zh: '你的回合' })
                      : pick({ en: `${activeName}’s turn`, vi: `Lượt của ${activeName}`, ko: `${activeName}의 차례`, zh: `${activeName}的回合` })}</span>
                    <strong>{localizeTileName(activePlayer.position, lang)}</strong>
                    {gameState.hasRolled && !freightGame && <span className="chart-docking-dice">{gameState.dice[0]} + {gameState.dice[1]}</span>}
                  </>
                )}
              </div>
              {dockPurchase && <div className="chart-docking-actions">{classicControls}</div>}
              {freightGame && !isSpectator && <div className="chart-docking-actions" ref={setDockCargoTarget} />}
            </footer>
          </section>
          <aside className="table-controls">
            <PlayerSidebar gameState={gameState} myPlayerId={myPlayerId} turnTimer={turnTimer} isPawnMoving={isPawnMoving}
              onOfferForTile={isSpectator ? () => {} : openTrades} rentReceipts={rent.visible} pendingRent={rent.pending} reactions={reactions} onLocatePlayer={locatePlayer} />
            <div className="table-actions flex flex-col gap-3">
              {isSpectator ? (
                <div
                  data-testid="spectator-banner"
                  className="rounded-md border border-[#8ba29a] bg-[#faf8ee] p-3.5 shadow-sm flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#be165e]">
                      <span className="inline-block w-2 h-2 rounded-full bg-[#be165e] animate-pulse" aria-hidden="true" />
                      {pick({
                        en: 'Live Spectator Mode',
                        vi: 'Đang xem trực tiếp',
                        ko: '실시간 관전 모드',
                        zh: '实时观战模式',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#e9ecde] text-[#103c4d]">
                      <Eye size={12} aria-hidden="true" />
                      {room.spectatorCount ?? 1}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#335259]">
                    {pick({
                      en: 'You are watching this match live. Orbit/zoom the 3D board, inspect ports, or cheer with reactions below!',
                      vi: 'Bạn đang xem trực tiếp trận đấu này. Bạn có thể xoay/zoom bàn cờ 3D, bấm xem thông tin cảng và gửi biểu cảm cổ vũ bên dưới!',
                      ko: '이 경기를 실시간으로 관전 중입니다. 3D 보드를 회전/확대하고 항구 정보를 보며 아래에서 응원을 보낼 수 있습니다!',
                      zh: '您正在实时观看本场对局。可自由旋转/缩放 3D 棋盘、查看港口信息，并在下方发送表情加油！',
                    })}
                  </p>
                </div>
              ) : (
                <>
                  <Suspense fallback={null}>
                    {freightGame && <RivalDispatch state={gameState} myPlayerId={myPlayerId} subscribeBoard={subscribeBoard} onInspectPort={setSelectedTileId} />}
                    {freightGame ? <FreightDesk key={`${gameState.roomId}/${myPlayerId}`} gameState={gameState} myPlayerId={myPlayerId} is3D={is3D} onAction={sendAction}
                      remainingSeconds={turnTimer?.playerId === activePlayer.id ? turnTimer.seconds : undefined}
                      isPawnMoving={isPawnMoving} dockCargoTarget={localTurn ? dockCargoTarget : null}
                      onOpenFeederChart={openFeederChart} marketOpen={freightTool === 'market'} onOpenMarket={() => setFreightTool('market')}
                      onCloseMarket={() => setFreightTool(null)} onInspectPort={setSelectedTileId} /> : !dockPurchase && classicControls}
                  </Suspense>
                  {captain && mission && (!captain.isBankrupt || captain.secretMission?.isCompleted) && (
                    <SecretMissionCardView gameState={gameState} player={captain} progress={mission}
                      showTargets={showMissionTargets} onToggleTargets={() => setShowMissionTargets(value => !value)}
                      onInspectTile={setSelectedTileId} />
                  )}
                </>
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
