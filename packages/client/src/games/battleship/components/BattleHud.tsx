import React, { useEffect, useState } from 'react';
import { Clock, Flag, WifiOff } from 'lucide-react';
import type { Coord, ProjectedBattleshipState } from '@one-games/battleship-shared';
import type { BattleshipReaction, BattleshipRoomView, BattleshipTimerView } from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { BattleshipBoard2D } from './BattleshipBoard2D.js';
import { BattleshipBoard3D } from './BattleshipBoard3D.js';
import { CaptainBadge } from './CaptainBadge.js';
import { FleetStatusBar } from './FleetStatusBar.js';

const REACTION_EMOJIS = ['⚓', '🚢', '💥', '👏', '😂', '🔥'] as const;

interface BattleHudProps {
  is3D: boolean;
  gameState: ProjectedBattleshipState;
  room: BattleshipRoomView;
  myPlayerId: string;
  turnTimer: BattleshipTimerView | null;
  reactions: BattleshipReaction[];
  onFireShot: (row: number, col: number) => Promise<any>;
  onSurrender: () => Promise<void>;
  onSendReaction: (emoji: string) => Promise<void>;
}

export const BattleHud: React.FC<BattleHudProps> = ({
  gameState,
  is3D,
  room,
  myPlayerId,
  turnTimer,
  reactions,
  onFireShot,
  onSurrender,
  onSendReaction,
}) => {
  const { pick } = useBattleshipText();
  const Board = is3D ? BattleshipBoard3D : BattleshipBoard2D;
  const [mobileTab, setMobileTab] = useState<'enemy' | 'own'>('enemy');
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  const me = gameState.players.find((p) => p.id === myPlayerId) ?? gameState.players[0];
  const opponent = gameState.players.find((p) => p.id !== me.id) ?? gameState.players[1];
  const firstFleetId = gameState.players[0].id;
  const opponentRoomPlayer = room.players.find((p) => p.id === opponent.id);
  const isMyTurn =
    gameState.phase === 'BATTLE' &&
    gameState.players[gameState.activePlayerIndex].id === me.id;

  // Mobile auto-tab switching
  useEffect(() => {
    if (gameState.phase !== 'BATTLE') return;
    if (isMyTurn) {
      const t = setTimeout(() => setMobileTab('enemy'), 350);
      return () => clearTimeout(t);
    } else if (gameState.lastShot?.targetId === me.id) {
      setMobileTab('own');
    }
  }, [isMyTurn, gameState.lastShot, gameState.phase, me.id]);

  const lastShotOnOwn: Coord | null =
    gameState.lastShot?.targetId === me.id
      ? { row: gameState.lastShot.row, col: gameState.lastShot.col }
      : null;

  const lastShotOnEnemy: Coord | null =
    gameState.lastShot?.targetId === opponent.id
      ? { row: gameState.lastShot.row, col: gameState.lastShot.col }
      : null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 space-y-4">
      {/* Turn & Timer Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`px-3 py-1 rounded-full text-xs font-black tracking-wide ${
              isMyTurn
                ? 'bg-[#E1007A] text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {isMyTurn
              ? pick({ en: 'YOUR TURN — FIRE!', vi: 'LƯỢT CỦA BẠN — BẮN!', ko: '내 턴 — 발사!', zh: '你的回合 — 开火！' })
              : pick({ en: `${opponent.name}'s Turn`, vi: `Lượt của ${opponent.name}`, ko: `${opponent.name}의 턴`, zh: `${opponent.name} 的回合` })}
          </span>

          {opponentRoomPlayer && !opponentRoomPlayer.isOnline && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              <WifiOff size={13} />
              {pick({ en: 'Opponent disconnected', vi: 'Đối thủ mất kết nối', ko: '상대 연결 끊김', zh: '对手已断线' })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {turnTimer && turnTimer.phase === 'BATTLE' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-mono font-bold">
              <Clock size={14} className={turnTimer.remainingSeconds <= 5 ? 'text-rose-600' : 'text-slate-500'} />
              {turnTimer.remainingSeconds}s
            </span>
          )}

          {gameState.phase === 'BATTLE' && (
            confirmSurrender ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmSurrender(false);
                    onSurrender();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold"
                >
                  {pick({ en: 'Confirm Surrender', vi: 'Xác nhận đầu hàng', ko: '항복 확인', zh: '确认投降' })}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSurrender(false)}
                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold"
                >
                  {pick({ en: 'Cancel', vi: 'Hủy', ko: '취소', zh: '取消' })}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSurrender(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-xs font-bold text-slate-600 transition-colors"
              >
                <Flag size={13} />
                {pick({ en: 'Surrender', vi: 'Đầu hàng', ko: '항복', zh: '投降' })}
              </button>
            )
          )}
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('enemy')}
          className={`py-2 rounded-xl text-xs font-extrabold border transition-colors ${
            mobileTab === 'enemy'
              ? 'bg-[#E1007A] text-white border-[#E1007A]'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          {pick({ en: 'Enemy Chart', vi: 'Hải đồ địch', ko: '적 해역', zh: '敌方海域' })}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('own')}
          className={`py-2 rounded-xl text-xs font-extrabold border transition-colors ${
            mobileTab === 'own'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          {pick({ en: 'Your Fleet', vi: 'Hạm đội của bạn', ko: '내 함대', zh: '我方舰队' })}
        </button>
      </div>

      {/* Boards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Own Fleet */}
        <div
          className={`lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm ${
            mobileTab === 'own' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-black text-slate-900">
              {pick({ en: 'Your Fleet', vi: 'Hạm đội của bạn', ko: '내 함대', zh: '我方舰队' })}
            </h3>
            <CaptainBadge kind={me.id === firstFleetId ? 'mira' : 'rook'} player={me.name} />
          </div>
          <Board
            gridSize={gameState.gridSize}
            mode="own"
            ships={me.ships}
            shots={me.incomingShots}
            interactive={false}
            lastShot={lastShotOnOwn}
          />
          <FleetStatusBar items={me.ships} />
        </div>

        {/* Enemy Chart */}
        <div
          className={`lg:col-span-7 bg-white rounded-2xl border-2 p-4 sm:p-5 shadow-sm transition-colors ${
            isMyTurn ? 'border-[#E1007A]/60' : 'border-slate-200'
          } ${mobileTab === 'enemy' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-black text-slate-900">
              {pick({ en: 'Enemy Waters', vi: 'Hải đồ đối thủ', ko: '적 해역', zh: '敌方海域' })}
            </h3>
            <CaptainBadge kind={opponent.id === firstFleetId ? 'mira' : 'rook'} player={opponent.name} />
          </div>
          <Board
            gridSize={gameState.gridSize}
            mode="enemy"
            ships={opponent.ships}
            shots={opponent.incomingShots}
            interactive={isMyTurn}
            lastShot={lastShotOnEnemy}
            onCellClick={(coord) => {
              if (isMyTurn) {
                onFireShot(coord.row, coord.col);
              }
            }}
          />
          <FleetStatusBar items={opponent.enemyFleetSummary ?? opponent.ships} />
        </div>
      </div>

      {/* Reactions bar */}
      <div className="flex items-center justify-between flex-wrap gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-1.5">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              className="w-9 h-9 rounded-xl hover:bg-slate-100 text-lg flex items-center justify-center transition-transform active:scale-90"
            >
              {emoji}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 min-h-[28px]">
          {reactions.slice(-4).map((r) => (
            <span key={r.id} className="text-xl bs-reaction-float">
              {r.emoji}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
