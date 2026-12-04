import React, { useState } from 'react';
import type { CrewId } from '@one-games/battleship-shared';
import { AlertCircle, Compass, ArrowLeft, Volume2, VolumeX, X } from 'lucide-react';
import type { GameComponentProps } from '../../registry.js';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useBattleshipSocket } from './hooks/useBattleshipSocket.js';
import { useBattleshipText } from './i18n/battleshipTranslations.js';
import { battleshipSound } from './utils/sound.js';
import { BattleshipLobby } from './components/BattleshipLobby.js';
import { FleetPlacementPanel } from './components/FleetPlacementPanel.js';
import { FleetReadyBurst, useFleetReadyBurst } from './components/FleetReadyBurst.js';
import { BattleHud } from './components/BattleHud.js';
import { BattleshipGameOverModal } from './components/BattleshipGameOverModal.js';
import './battleship.css';
import './dock.css';

export const BattleshipApp: React.FC<GameComponentProps> = ({ onBackToHub }) => {
  const { pick } = useBattleshipText();
  const {
    isConnected,
    initialRoomCode,
    room,
    gameState,
    strike,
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

  const [crew, setCrew] = useState<CrewId>(() => {
    try {
      return localStorage.getItem('one.fleet.crew') === 'brine' ? 'brine' : 'kitt';
    } catch {
      return 'kitt';
    }
  });
  const [spatial, setSpatial] = useState(() => {
    try {
      return localStorage.getItem('one.fleet.view') !== 'chart';
    } catch {
      return true;
    }
  });
  const [webglFailed, setWebglFailed] = useState(false);
  const chooseCrew = (next: CrewId) => {
    setCrew(next);
    try {
      localStorage.setItem('one.fleet.crew', next);
    } catch {
      /* Optional preference. */
    }
  };
  const chooseView = (next: boolean) => {
    setSpatial(next);
    try {
      localStorage.setItem('one.fleet.view', next ? 'ocean' : 'chart');
    } catch {
      /* Optional preference. */
    }
  };
  const onUnavailable = React.useCallback(() => {
    setWebglFailed(true);
  }, []);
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
  const dockRef = React.useRef<HTMLDivElement>(null);
  const fleetReady = useFleetReadyBurst(
    room?.id,
    myPlayerId,
    isConnected,
    gameState?.phase,
    Boolean(meInGame?.isPlacementReady)
  );

  return (
    <div className="fleet-dock" ref={dockRef}>
      <header className="dock-header">
        <div className="dock-bar">
          <div className="dock-brand">
            <span>
              <Compass size={24} />
            </span>
            ONE <b>Battleship</b>
          </div>
          <div className="dock-tools">
            {onBackToHub && (
              <button
                className="dock-back"
                type="button"
                onClick={handleBack}
                aria-label={pick({
                  en: 'Game hub',
                  vi: 'Sảnh trò chơi',
                  ko: '게임 허브',
                  zh: '游戏大厅',
                })}
              >
                <ArrowLeft size={16} />
                <span>
                  {pick({ en: 'Game hub', vi: 'Sảnh trò chơi', ko: '게임 허브', zh: '游戏大厅' })}
                </span>
              </button>
            )}
            {gameState && (
              <div
                className="dock-view"
                role="group"
                aria-label={pick({
                  en: 'Board view',
                  vi: 'Góc nhìn',
                  ko: '보드 보기',
                  zh: '棋盘视图',
                })}
              >
                <button
                  type="button"
                  disabled={webglFailed}
                  aria-pressed={spatial && !webglFailed}
                  onClick={() => chooseView(true)}
                >
                  3D
                </button>
                <button
                  type="button"
                  aria-pressed={!spatial || webglFailed}
                  onClick={() => chooseView(false)}
                >
                  2D
                </button>
              </div>
            )}
            <button
              type="button"
              className="dock-icon"
              aria-pressed={!isMuted}
              aria-label={pick({
                en: 'Game sound',
                vi: 'Âm thanh',
                ko: '게임 사운드',
                zh: '游戏声音',
              })}
              onClick={() => setIsMuted(battleshipSound.toggleMute())}
            >
              {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <LanguageToggle />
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
          crew={crew}
          chooseCrew={chooseCrew}
          isConnected={isConnected}
          initialRoomCode={initialRoomCode}
          room={room}
          myPlayerId={myPlayerId}
          onCreateRoom={(name, settings) => createRoom(name, settings, crew)}
          onPlayVsBot={(name, difficulty, settings) => playVsBot(name, difficulty, settings, crew)}
          onJoinRoom={(id, name) => joinRoom(id, name, crew)}
          onUpdateSettings={updateSettings}
          onAddBot={addBot}
          onRemoveBot={removeBot}
          onStartGame={startGame}
          onLeaveRoom={leaveRoom}
        />
      ) : gameState.phase === 'PLACEMENT' ? (
        <FleetPlacementPanel
          spatial={spatial && !webglFailed}
          onUnavailable={onUnavailable}
          crew={room.players.find((p) => p.id === myPlayerId)?.crew ?? crew}
          playerName={meInGame?.name ?? ''}
          shipNames={meInGame?.shipNames}
          confirmedShips={meInGame?.ships}
          gridSize={gameState.gridSize}
          isReady={Boolean(meInGame?.isPlacementReady)}
          opponentReady={Boolean(opponentInGame?.isPlacementReady)}
          remainingSeconds={turnTimer?.phase === 'PLACEMENT' ? turnTimer.remainingSeconds : null}
          onConfirmFleet={(ships) => fleetReady.confirm(() => placeFleet(ships))}
        />
      ) : (
        <>
          {gameState.phase === 'GAME_OVER' && !strike && (
            <BattleshipGameOverModal
              gameState={gameState}
              room={room}
              myPlayerId={myPlayerId}
              onRematch={requestRematch}
              onBackToHub={onBackToHub ? handleBack : undefined}
            />
          )}
          <BattleHud
            strike={strike}
            spatial={spatial && !webglFailed}
            onUnavailable={onUnavailable}
            crew={room.players.find((p) => p.id === myPlayerId)?.crew ?? crew}
            opponentCrew={room.players.find((p) => p.id !== myPlayerId)?.crew}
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
      {fleetReady.visible && <FleetReadyBurst dock={dockRef} phase={gameState?.phase} />}
    </div>
  );
};
