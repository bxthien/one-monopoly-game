import React, { useState } from 'react';
import { AlertCircle, Anchor, ArrowLeft, Box, Grid2X2, Volume2, VolumeX, X } from 'lucide-react';
import type { GameComponentProps } from '../../registry.js';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useBattleshipSocket } from './hooks/useBattleshipSocket.js';
import { useBattleshipText } from './i18n/battleshipTranslations.js';
import { battleshipSound } from './utils/sound.js';
import { BattleshipLobby } from './components/BattleshipLobby.js';
import { FleetPlacementPanel } from './components/FleetPlacementPanel.js';
import { BattleHud } from './components/BattleHud.js';
import { BattleshipGameOverModal } from './components/BattleshipGameOverModal.js';
import './battleship.css';

export const BattleshipApp: React.FC<GameComponentProps> = ({ onBackToHub }) => {
  const { pick } = useBattleshipText();
  const {
    isConnected,
    initialRoomCode,
    room,
    gameState,
    myPlayerId,
    turnTimer,
    reactions,
    errorMsg,
    clearError,
    createRoom,
    playVsBot,
    joinRoom,
    leaveRoom,
    updateSettings,
    addBot,
    removeBot,
    startGame,
    placeFleet,
    fireShot,
    surrender,
    requestRematch,
    sendReaction,
  } = useBattleshipSocket();

  const [isMuted, setIsMuted] = useState(() => battleshipSound.isMuted());
  const [is3D, setIs3D] = useState(() => {
    try {
      return localStorage.getItem('one-battleship-board-view') !== '2d';
    } catch {
      return true;
    }
  });
  const viewLabel = pick({ en: '3D chart', vi: 'Hải đồ 3D', ko: '3D 해도', zh: '3D 海图' });

  const toggleBoardView = () => {
    const next = !is3D;
    setIs3D(next);
    try {
      localStorage.setItem('one-battleship-board-view', next ? '3d' : '2d');
    } catch {
      // The view still changes when storage is unavailable.
    }
  };

  const handleBack = async () => {
    if (gameState && gameState.phase !== 'GAME_OVER') {
      const ok = window.confirm(
        pick({
          en: 'Leave the active match? You will forfeit this round.',
          vi: 'Thoát trận đấu đang diễn ra? Bạn sẽ bị xử thua ván này.',
          ko: '진행 중인 경기를 나가시겠습니까? 기권 처리됩니다.',
          zh: '离开正在进行的对局？本局将判负。',
        })
      );
      if (!ok) return;
    }
    if (room) {
      await leaveRoom();
    }
    onBackToHub?.();
  };

  const meInGame = gameState?.players.find((p) => p.id === myPlayerId);
  const opponentInGame = gameState?.players.find((p) => p.id !== myPlayerId);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-cyan-50/40 to-pink-50/30 text-slate-900">
      <header className="w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {onBackToHub && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={pick({ en: 'Games', vi: 'Game khác', ko: '게임 목록', zh: '大厅' })}
                className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                <ArrowLeft size={14} />
                <span className="hidden sm:inline">
                  {pick({ en: 'Games', vi: 'Game khác', ko: '게임 목록', zh: '大厅' })}
                </span>
              </button>
            )}
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-[#E1007A] text-white flex items-center justify-center shadow-sm">
              <Anchor size={18} />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black tracking-tight text-slate-900 whitespace-nowrap">
                ONE Battleship
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {pick({
                  en: '10×10 Maritime Fleet Duel',
                  vi: 'Hải Chiến Đội Tàu ONE 10×10',
                  ko: '10×10 해상 함대 대전',
                  zh: '10×10 海上舰队对决',
                })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 sm:gap-2 ml-auto">
            {room && (
              <span className="px-1.5 sm:px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-mono font-bold text-slate-700">
                {room.id}
              </span>
            )}
            {gameState && (
              <button
                type="button"
                onClick={toggleBoardView}
                aria-label={viewLabel}
                aria-pressed={is3D}
                className={`bs-view-toggle ${is3D ? 'bs-view-toggle-active' : ''}`}
                data-testid="bs-view-toggle"
              >
                {is3D ? <Box size={15} /> : <Grid2X2 size={15} />}
                {is3D ? '3D' : '2D'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMuted(battleshipSound.toggleMute())}
              className="p-1.5 sm:p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              aria-label="Toggle sound"
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <div className="bs-language-control">
              <LanguageToggle variant="light" />
            </div>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div className="max-w-4xl mx-auto px-4 pt-4">
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
            <button type="button" onClick={clearError} aria-label="Close">
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {!room || !gameState || !myPlayerId ? (
        <BattleshipLobby
          isConnected={isConnected}
          initialRoomCode={initialRoomCode}
          room={room}
          myPlayerId={myPlayerId}
          onCreateRoom={createRoom}
          onPlayVsBot={playVsBot}
          onJoinRoom={joinRoom}
          onUpdateSettings={updateSettings}
          onAddBot={addBot}
          onRemoveBot={removeBot}
          onStartGame={startGame}
          onLeaveRoom={leaveRoom}
        />
      ) : gameState.phase === 'PLACEMENT' ? (
        <FleetPlacementPanel
          is3D={is3D}
          gridSize={gameState.gridSize}
          isReady={Boolean(meInGame?.isPlacementReady)}
          opponentReady={Boolean(opponentInGame?.isPlacementReady)}
          remainingSeconds={
            turnTimer?.phase === 'PLACEMENT' ? turnTimer.remainingSeconds : null
          }
          onConfirmFleet={placeFleet}
        />
      ) : (
        <>
          {gameState.phase === 'GAME_OVER' && (
            <BattleshipGameOverModal
              gameState={gameState}
              room={room}
              myPlayerId={myPlayerId}
              onRematch={requestRematch}
              onBackToHub={onBackToHub ? handleBack : undefined}
            />
          )}
          <BattleHud
            is3D={is3D}
            gameState={gameState}
            room={room}
            myPlayerId={myPlayerId}
            turnTimer={turnTimer}
            reactions={reactions}
            onFireShot={fireShot}
            onSurrender={surrender}
            onSendReaction={sendReaction}
          />
        </>
      )}
    </div>
  );
};
