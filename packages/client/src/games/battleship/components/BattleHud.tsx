import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Clock3, Crosshair, Flag, Radio, Ship, WifiOff } from 'lucide-react';
import { getShipCells } from '@one-games/battleship-shared';
import type { AircraftChoice, Coord, CrewId, ProjectedBattleshipState, ShotStyleChoice } from '@one-games/battleship-shared';
import type {
  BattleshipReaction,
  BattleshipRoomView,
  BattleshipTimerView,
} from '../hooks/useBattleshipSocket.js';
import type { BattleStrike } from '../hooks/shotPlayback.js';
import { BattleReactions } from './BattleReactions.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { BattleshipBoard2D } from './BattleshipBoard2D.js';
import { OceanTable } from './OceanTable.js';
import { CrewBadge } from './CrewBadge.js';
import { FleetStatusBar } from './FleetStatusBar.js';
import { FleetOverview } from './FleetOverview.js';
import { aircraftNames } from './aircraftArt.js';
import { AircraftPicker, ShotStylePicker, shotStyleLabel, useAircraftChoice, useShotStyle } from './ShotStylePicker.js';
import './navalMatch.css';

interface BattleHudProps {
  strike: BattleStrike | null;
  spatial: boolean;
  crew: CrewId;
  opponentCrew?: CrewId;
  onUnavailable?: () => void;
  gameState: ProjectedBattleshipState;
  room: BattleshipRoomView;
  myPlayerId: string;
  turnTimer: BattleshipTimerView | null;
  reactions: BattleshipReaction[];
  onFireShot: (row: number, col: number, style: ShotStyleChoice, aircraft?: AircraftChoice) => Promise<unknown>;
  onSurrender: () => Promise<void>;
  onSendReaction: (emoji: string) => Promise<void>;
}

export const BattleHud: React.FC<BattleHudProps> = ({
  strike,
  spatial,
  crew,
  opponentCrew,
  onUnavailable,
  gameState,
  room,
  myPlayerId,
  turnTimer,
  reactions,
  onFireShot,
  onSurrender,
  onSendReaction,
}) => {
  const { pick, shipName } = useBattleshipText();
  const me = gameState.players.find((p) => p.id === myPlayerId) ?? gameState.players[0];
  const opponent = gameState.players.find((p) => p.id !== me.id)!;
  const opponentRoomPlayer = room.players.find((p) => p.id === opponent.id);
  const inBattle = gameState.phase === 'BATTLE' || Boolean(strike);
  const isMyTurn = inBattle && gameState.players[gameState.activePlayerIndex].id === me.id;
  const [view, setView] = useState<'enemy' | 'own'>(isMyTurn || !inBattle ? 'enemy' : 'own');
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [showTurnToast, setShowTurnToast] = useState(false);
  const [turnToastKey, setTurnToastKey] = useState(0);
  const prevTurnRef = useRef(false);

  const [shotStyle, chooseShotStyle] = useShotStyle();
  const [aircraft, chooseAircraft] = useAircraftChoice();
  const boardRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false);

  useEffect(() => {
    const activeTurn = inBattle && isMyTurn && !strike;
    if (activeTurn && !prevTurnRef.current) {
      setTurnToastKey((k) => k + 1);
      setShowTurnToast(true);
      const t = window.setTimeout(() => setShowTurnToast(false), 1900);
      prevTurnRef.current = true;
      return () => window.clearTimeout(t);
    }
    if (!activeTurn) {
      prevTurnRef.current = false;
      setShowTurnToast(false);
    }
  }, [inBattle, isMyTurn, strike]);

  const nextView = strike
    ? strike.targetId === myPlayerId
      ? 'own'
      : 'enemy'
    : isMyTurn
      ? 'enemy'
      : 'own';
  const shotId = strike?.id;
  useLayoutEffect(() => {
    if (shotId || inBattle) setView(nextView);
  }, [shotId, inBattle, nextView]);

  const ownView = view === 'own';
  const subject = ownView ? me : opponent;
  const lastShot = gameState.lastShot;
  const reportCell = strike ?? lastShot;
  // The preceding shot stays in gameState while the next approach is animated.
  const reportResult =
    !strike ||
    (lastShot?.targetId === strike.targetId && lastShot.row === strike.row && lastShot.col === strike.col)
      ? lastShot
      : null;
  const reportTarget = reportResult?.targetId === me.id ? me : opponent;
  // A hit can identify a vessel only when its projected hull is already visible.
  const reportShipId = reportResult?.sunkShipId ?? (reportResult?.outcome === 'hit'
    ? reportTarget.ships.find((ship) => getShipCells(ship.origin, ship.length, ship.orientation)
        .some((cell) => cell.row === reportResult.row && cell.col === reportResult.col))?.id
    : undefined);
  const activeFleet = ownView ? me.ships : (opponent.enemyFleetSummary ?? opponent.ships);
  const targetLabel = pick({
    en: 'Target waters',
    vi: 'Hải phận địch',
    ko: '표적 해역',
    zh: '目标海域',
  });
  const homeLabel = pick({ en: 'Your fleet', vi: 'Hạm đội của bạn', ko: '내 함대', zh: '我的舰队' });
  const outcome =
    lastShot?.outcome === 'sunk'
      ? pick({ en: 'Sunk', vi: 'Đánh chìm', ko: '격침', zh: '击沉' })
      : lastShot?.outcome === 'hit'
        ? pick({ en: 'Hit', vi: 'Trúng', ko: '명중', zh: '命中' })
        : pick({ en: 'Miss', vi: 'Trượt', ko: '빗나감', zh: '未命中' });
  const chartProps = {
    gridSize: gameState.gridSize,
    mode: view,
    ships: subject.ships,
    shipNames: subject.shipNames,
    shots: subject.incomingShots,
    interactive: !ownView && isMyTurn && !strike,
    strike: strike?.targetId === subject.id ? strike : undefined,
    lastShot: lastShot?.targetId === subject.id ? lastShot : null,
    onCellClick: async ({ row, col }: Coord) => {
      if (ownView || !isMyTurn || strike || sending.current) return;
      if (subject.incomingShots.some((s) => s.row === row && s.col === col)) return;
      sending.current = true;
      try {
        await onFireShot(row, col, shotStyle, shotStyle === 'plane' ? aircraft : undefined);
      } finally {
        sending.current = false;
      }
    },
  };

  return (
    <main className="naval-match">
      <div className="naval-match-layout naval-battle-layout">
        <FleetOverview
          gridSize={gameState.gridSize}
          ownFleet={!ownView}
          shipNames={ownView ? opponent.shipNames : me.shipNames}
          ships={ownView ? opponent.ships : me.ships}
          shots={ownView ? opponent.incomingShots : me.incomingShots}
          onSwap={() => setView(ownView ? 'enemy' : 'own')}
        />
        <section
          id="bs-primary-chart"
          className="naval-chart-card"
          aria-label={ownView ? homeLabel : targetLabel}
        >
          <header className="naval-chart-header naval-chart-switcher">
            <div
              className="naval-view-options"
              role="group"
              aria-label={pick({
                en: 'Displayed chart',
                vi: 'Hải đồ hiển thị',
                ko: '표시 해도',
                zh: '显示海图',
              })}
            >
              <button type="button" aria-pressed={!ownView} onClick={() => setView('enemy')}>
                <Crosshair size={15} aria-hidden />
                {targetLabel}
              </button>
              <button type="button" aria-pressed={ownView} onClick={() => setView('own')}>
                <Ship size={15} aria-hidden />
                {homeLabel}
              </button>
            </div>
            <div className="naval-header-tools">
              <span className="naval-chart-dims">
                {gameState.gridSize} × {gameState.gridSize}
              </span>
              {inBattle && turnTimer?.phase === 'BATTLE' && (
                <span
                  className={`naval-clock ${turnTimer.remainingSeconds <= 5 ? 'naval-urgent' : ''}`}
                  role="timer"
                >
                  <Clock3 size={14} aria-hidden />
                  {turnTimer.remainingSeconds}s
                </span>
              )}
              {inBattle &&
                (confirmSurrender ? (
                  <>
                    <button
                      type="button"
                      className="naval-tool naval-urgent"
                      onClick={() => {
                        setConfirmSurrender(false);
                        void onSurrender();
                      }}
                    >
                      {pick({
                        en: 'Confirm surrender',
                        vi: 'Xác nhận đầu hàng',
                        ko: '항복 확인',
                        zh: '确认投降',
                      })}
                    </button>
                    <button type="button" className="naval-tool" onClick={() => setConfirmSurrender(false)}>
                      {pick({ en: 'Cancel', vi: 'Hủy', ko: '취소', zh: '取消' })}
                    </button>
                  </>
                ) : (
                  <button type="button" className="naval-tool" onClick={() => setConfirmSurrender(true)}>
                    <Flag size={14} aria-hidden />
                    {pick({ en: 'Surrender', vi: 'Đầu hàng', ko: '항복', zh: '投降' })}
                  </button>
                ))}
            </div>
          </header>
          {inBattle && <ShotStylePicker value={shotStyle} onChange={chooseShotStyle} />}
          {inBattle && shotStyle === 'plane' && <AircraftPicker value={aircraft} onChange={chooseAircraft} />}
          <div
            ref={boardRef}
            className={`naval-chart-stage ${spatial ? '' : 'naval-chart-stage--flat'}`}
          >
            {showTurnToast && (
              <div key={turnToastKey} className="naval-turn-toast" role="status">
                <span className="naval-signal-dot is-hot" />
                {pick({
                  en: 'Your turn — Fire!',
                  vi: 'Tới lượt bạn — Bắn!',
                  ko: '내 차례 — 발사!',
                  zh: '轮到你了 — 开火！',
                })}
              </div>
            )}
            {spatial ? (
              <OceanTable {...chartProps} onUnavailable={onUnavailable} />
            ) : (
              <BattleshipBoard2D {...chartProps} />
            )}
          </div>
          <div className="naval-chart-foot">
            <span className="naval-shot-report" role="status">
              <Radio size={16} aria-hidden />
              {reportCell ? (
                <>
                  {strike && <>{pick(shotStyleLabel(strike.style))} · </>}
                  <strong>
                    {String.fromCharCode(65 + reportCell.col)}
                    {reportCell.row + 1}
                  </strong>
                  {strike?.style === 'plane' && strike.aircraft && <span>· {aircraftNames[strike.aircraft]}</span>}
                  {reportResult && (
                    <>
                      {outcome}
                      {reportShipId ? ` · ${shipName(reportShipId, reportTarget.shipNames)}` : ''}
                      <span>·</span>
                      {reportResult.shooterId === me.id
                        ? pick({ en: 'Your shot', vi: 'Phát bắn của bạn', ko: '내 사격', zh: '我方射击' })
                        : opponent.name}
                    </>
                  )}
                </>
              ) : (
                pick({
                  en: 'Waiting for the first shot',
                  vi: 'Đang chờ phát bắn đầu tiên',
                  ko: '첫 사격 대기 중',
                  zh: '等待首次射击',
                })
              )}
            </span>
            <span className="naval-turn-count">
              {pick({
                en: `Turn ${gameState.turnNumber}`,
                vi: `Lượt ${gameState.turnNumber}`,
                ko: `${gameState.turnNumber}턴`,
                zh: `第 ${gameState.turnNumber} 回合`,
              })}
            </span>
          </div>
        </section>

        <aside className="naval-rail">
          <section className="naval-panel">
            <header className="naval-panel-head">
              <h3>
                {pick({ en: 'Fleet status', vi: 'Tình trạng hạm đội', ko: '함대 상태', zh: '舰队状态' })}
              </h3>
              <span className="naval-count">
                {activeFleet.filter((s) => !s.isSunk).length} / {activeFleet.length}
              </span>
            </header>
            <div className="naval-crew-row">
              <span>
                {ownView
                  ? pick({ en: 'Your command', vi: 'Chỉ huy của bạn', ko: '내 지휘부', zh: '我方指挥' })
                  : pick({ en: 'Opponent', vi: 'Đối thủ', ko: '상대', zh: '对手' })}
              </span>
              {ownView ? (
                <CrewBadge crew={crew} name={me.name} />
              ) : opponentCrew ? (
                <CrewBadge crew={opponentCrew} name={opponent.name} />
              ) : (
                <strong>{opponent.name}</strong>
              )}
            </div>
            <FleetStatusBar items={activeFleet} shipNames={subject.shipNames} />
            {opponentRoomPlayer && !opponentRoomPlayer.isOnline && (
              <p className="naval-link-status" role="status">
                <WifiOff size={14} aria-hidden />
                {pick({
                  en: 'Opponent disconnected',
                  vi: 'Đối thủ mất kết nối',
                  ko: '상대 연결 끊김',
                  zh: '对手已断线',
                })}
              </p>
            )}
          </section>
        </aside>
      </div>
      {inBattle && (
        <BattleReactions
          reactions={reactions}
          myPlayerId={myPlayerId}
          myName={me.name}
          opponentName={opponent.name}
          onSendReaction={onSendReaction}
          boardRef={boardRef}
        />
      )}
    </main>
  );
};
