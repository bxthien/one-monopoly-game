import React, { useEffect, useState } from 'react';
import { Clock3, Crosshair, Flag, Radio, Ship, WifiOff } from 'lucide-react';
import type { Coord, CrewId, ProjectedBattleshipState } from '@one-games/battleship-shared';
import type {
  BattleshipReaction,
  BattleshipRoomView,
  BattleshipTimerView,
} from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { BattleshipBoard2D } from './BattleshipBoard2D.js';
import { OceanTable } from './OceanTable.js';
import { CrewBadge } from './CrewBadge.js';
import { FleetStatusBar } from './FleetStatusBar.js';
import './navalMatch.css';

const signals = [
  ['⚓', { en: 'Anchor', vi: 'Mỏ neo', ko: '닻', zh: '船锚' }],
  ['🚢', { en: 'Ship', vi: 'Tàu', ko: '함선', zh: '轮船' }],
  ['💥', { en: 'Explosion', vi: 'Vụ nổ', ko: '폭발', zh: '爆炸' }],
  ['👏', { en: 'Applause', vi: 'Vỗ tay', ko: '박수', zh: '鼓掌' }],
  ['😂', { en: 'Laugh', vi: 'Cười', ko: '웃음', zh: '大笑' }],
  ['🔥', { en: 'Fire', vi: 'Lửa', ko: '불꽃', zh: '火焰' }],
] as const;

interface BattleHudProps {
  spatial: boolean;
  crew: CrewId;
  opponentCrew?: CrewId;
  onUnavailable?: () => void;
  gameState: ProjectedBattleshipState;
  room: BattleshipRoomView;
  myPlayerId: string;
  turnTimer: BattleshipTimerView | null;
  reactions: BattleshipReaction[];
  onFireShot: (row: number, col: number) => Promise<unknown>;
  onSurrender: () => Promise<void>;
  onSendReaction: (emoji: string) => Promise<void>;
}

export const BattleHud: React.FC<BattleHudProps> = ({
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
  const inBattle = gameState.phase === 'BATTLE';
  const isMyTurn = inBattle && gameState.players[gameState.activePlayerIndex].id === me.id;
  const [view, setView] = useState<'enemy' | 'own'>(isMyTurn || !inBattle ? 'enemy' : 'own');
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  // Follow a turn change after the shot marker has had time to appear.
  useEffect(() => {
    if (!inBattle) return;
    const timer = window.setTimeout(() => setView(isMyTurn ? 'enemy' : 'own'), 650);
    return () => window.clearTimeout(timer);
  }, [inBattle, isMyTurn]);

  const ownView = view === 'own';
  const subject = ownView ? me : opponent;
  const lastShot = gameState.lastShot;
  const activeFleet = ownView ? me.ships : (opponent.enemyFleetSummary ?? opponent.ships);
  const targetLabel = pick({ en: 'Target waters', vi: 'Hải phận địch', ko: '표적 해역', zh: '目标海域' });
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
    shots: subject.incomingShots,
    interactive: !ownView && isMyTurn,
    lastShot: lastShot?.targetId === subject.id ? lastShot : null,
    onCellClick: ({ row, col }: Coord) => {
      if (!ownView && isMyTurn && !subject.incomingShots.some((s) => s.row === row && s.col === col))
        void onFireShot(row, col);
    },
  };

  return (
    <main className="naval-match">
      <div className="naval-match-heading">
        <div>
          <h2>
            {inBattle
              ? pick({ en: 'Battle stations', vi: 'Vị trí chiến đấu', ko: '전투 배치', zh: '战斗指挥' })
              : pick({ en: 'Final charts', vi: 'Hải đồ cuối trận', ko: '최종 해도', zh: '终局海图' })}
          </h2>
          <p className={isMyTurn ? 'naval-turn-active' : ''} role="status">
            {inBattle && <span className={`naval-signal-dot ${isMyTurn ? 'is-hot' : 'is-pending'}`} />}
            {!inBattle
              ? pick({
                  en: 'Both fleets are now visible.',
                  vi: 'Vị trí cả hai hạm đội đã được mở.',
                  ko: '양측 함대 배치가 공개되었습니다.',
                  zh: '双方舰队位置现已公开。',
                })
              : isMyTurn
                ? pick({
                    en: 'Your turn. Select a target to fire.',
                    vi: 'Lượt của bạn. Chọn mục tiêu để bắn.',
                    ko: '내 차례입니다. 발사할 표적을 선택하세요.',
                    zh: '轮到你了。选择目标开火。',
                  })
                : pick({
                    en: `${opponent.name} is taking aim.`,
                    vi: `${opponent.name} đang ngắm bắn.`,
                    ko: `${opponent.name}님이 조준 중입니다.`,
                    zh: `${opponent.name} 正在瞄准。`,
                  })}
          </p>
        </div>
        <div className="naval-header-tools">
          {inBattle && turnTimer?.phase === 'BATTLE' && (
            <span
              className={`naval-clock ${turnTimer.remainingSeconds <= 5 ? 'naval-urgent' : ''}`}
              role="timer"
            >
              <Clock3 size={15} aria-hidden />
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
      </div>

      <div className="naval-match-layout">
        <section className="naval-chart-card" aria-label={ownView ? homeLabel : targetLabel}>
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
            <span className="naval-chart-dims">
              {gameState.gridSize} × {gameState.gridSize}
            </span>
          </header>
          <div className={`naval-chart-stage ${spatial ? '' : 'naval-chart-stage--flat'}`}>
            {spatial ? (
              <OceanTable {...chartProps} onUnavailable={onUnavailable} />
            ) : (
              <BattleshipBoard2D {...chartProps} />
            )}
          </div>
          <div className="naval-chart-foot">
            <span className="naval-shot-report" role="status">
              <Radio size={16} aria-hidden />
              {lastShot ? (
                <>
                  <strong>
                    {String.fromCharCode(65 + lastShot.col)}
                    {lastShot.row + 1}
                  </strong>
                  {outcome}
                  {lastShot.sunkShipId ? ` · ${shipName(lastShot.sunkShipId)}` : ''}
                  <span>·</span>
                  {lastShot.shooterId === me.id
                    ? pick({ en: 'Your shot', vi: 'Phát bắn của bạn', ko: '내 사격', zh: '我方射击' })
                    : opponent.name}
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
            <FleetStatusBar items={activeFleet} />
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

          <section className="naval-panel naval-reactions">
            <header className="naval-panel-head">
              <h3>{pick({ en: 'Send a signal', vi: 'Gửi tín hiệu', ko: '신호 보내기', zh: '发送信号' })}</h3>
              <Radio size={16} aria-hidden />
            </header>
            <div className="naval-emoji-actions">
              {signals.map(([emoji, name]) => (
                <button
                  key={emoji}
                  type="button"
                  title={pick(name)}
                  aria-label={pick(name)}
                  onClick={() => void onSendReaction(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="naval-incoming-signals" aria-live="polite">
              {reactions.slice(-3).map((r) => (
                <span key={r.id}>
                  {r.playerId === me.id ? me.name : opponent.name} {r.emoji}
                </span>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
};
