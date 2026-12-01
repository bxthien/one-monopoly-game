import React, { useEffect, useId, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { getLogisticsDeliveryTarget, getLogisticsRoundLimit, getLogisticsStandings, type GameState } from '@one-monopoly/shared';
import { Trophy, RotateCcw, LogOut } from 'lucide-react';
import { BoardDialog } from './BoardDialog.js';
import { VoyageLog } from './VoyageLog.js';
import { TokenBadge } from './TokenBadge.js';
import { useI18n } from '../i18n/I18nContext.js';
import './freight-scoreboard.css';

interface Props {
  gameState: GameState;
  myPlayerId?: string | null;
  isHost?: boolean;
  onRematch?: () => void;
  onRestart: () => void;
}

export const GameOverModal: React.FC<Props> = ({ gameState, myPlayerId = null, isHost = false, onRematch, onRestart }) => {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const [showVoyages, setShowVoyages] = useState(false);
  const titleId = useId();
  const confettiRef = useRef<HTMLCanvasElement>(null);
  const winner = gameState.players.find((player) => player.id === gameState.winnerId);
  const winnerId = winner?.id;

  useEffect(() => {
    if (!winnerId || !confettiRef.current) return;
    const celebrate = confetti.create(confettiRef.current, { resize: true, disableForReducedMotion: true });
    celebrate({
      particleCount: 100,
      spread: 80,
      origin: { y: 0.65 },
      colors: ['#c4006a', '#183950', '#cca167', '#66a9ac'],
    });
    return () => celebrate.reset();
  }, [winnerId]);

  if (!winner) return null;
  const standings = gameState.mode === 'logistics' && gameState.logistics ? getLogisticsStandings(gameState) : null;
  const deliveryTarget = getLogisticsDeliveryTarget(gameState);
  const roundLimit = getLogisticsRoundLimit(gameState);
  const reachedTarget = standings?.some(row => row.deliveries >= deliveryTarget);
  const tiedForLead = standings && standings.length > 1 && standings[0].deliveries === standings[1].deliveries;
  const tiedOnEarnings = tiedForLead && standings[0].earnings === standings[1].earnings;

  return (
    <BoardDialog labelledBy={`${titleId}-result ${titleId}`}>
      <div className="chart-dialog-sheet chart-winner-sheet">
        <canvas ref={confettiRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
        <span className="chart-event-icon" aria-hidden="true"><Trophy size={28} /></span>
        <p id={`${titleId}-result`} className="chart-dialog-kicker">{standings ? (isVi ? 'Kết quả vận tải ONE' : 'ONE Logistics Results') : (isVi ? 'Vô địch hải trình ONE' : 'ONE Voyage Champion')}</p>
        <h2 id={titleId} className="chart-dialog-title">{winner.name}</h2>
        {standings ? (
          <>
            <p className="chart-dialog-copy">
              {reachedTarget
                ? (isVi ? `Đã khép lại vòng ${gameState.turnCount} sau khi có đội giao đủ ${deliveryTarget} chuyến.` : `Concluded at Round ${gameState.turnCount} after reaching ${deliveryTarget} deliveries.`)
                : (isVi ? `Đã hoàn thành ${roundLimit} vòng vận tải.` : `Completed all ${roundLimit} logistics rounds.`)}
              {' '}{tiedOnEarnings ? (isVi ? 'Bằng số chuyến và tiền cước, các đội xếp theo thứ tự ghế ban đầu.' : 'Tied on deliveries and earnings; ranked by seat order.')
                : tiedForLead ? (isVi ? 'Cùng số chuyến đã giao, đội thu được nhiều tiền cước hơn xếp trên.' : 'Tied on deliveries; highest freight earnings wins.')
                  : (isVi ? 'Đội giao được nhiều chuyến nhất đứng đầu.' : 'Captain with the most deliveries leads.')}
            </p>
            <table className="freight-standings">
              <caption>{isVi ? 'Bảng xếp hạng' : 'Standings'}</caption>
              <thead><tr><th scope="col">{isVi ? 'Đội tàu' : 'Fleet'}</th><th scope="col">{isVi ? 'Đã giao' : 'Delivered'}</th><th scope="col">{isVi ? 'Tiền cước' : 'Earnings'}</th></tr></thead>
              <tbody>
                {standings.map((row, index) => {
                  const captain = gameState.players.find(player => player.id === row.playerId)!;
                  const bonus = gameState.logistics?.market?.bonusEarnings[row.playerId] ?? 0;
                  return (
                    <tr key={row.playerId}>
                      <th scope="row"><span className="freight-place">{index + 1}.</span> {captain.name}</th>
                      <td><strong>{row.deliveries}</strong><small>{row.deliveries - row.emptyDeliveries} {isVi ? 'hàng' : 'laden'} · {row.emptyDeliveries} {isVi ? 'rỗng' : 'empty'}</small></td>
                      <td>${row.earnings.toLocaleString('en-US')}M{bonus > 0 && <small>{isVi ? `gồm $${bonus}M thưởng thầu` : `incl. $${bonus}M tender bonus`}</small>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        ) : (
          <div className="chart-winner-balance">
            <TokenBadge token={winner.token} size="md" />
            <div>
              <span className="chart-dialog-kicker">{isVi ? 'Số dư cuối ván' : 'Final Balance'}</span>
              <strong className="block">${winner.balance.toLocaleString('en-US')}M</strong>
            </div>
          </div>
        )}
        {!!gameState.logistics?.voyageLog?.length && <button type="button" className="chart-button chart-button-wide"
          data-freight-tool="voyages-result" aria-haspopup="dialog" onClick={() => setShowVoyages(true)}>{isVi ? 'Xem sổ chuyến' : 'View Voyage Log'}</button>}
        {showVoyages && <VoyageLog gameState={gameState} myPlayerId={myPlayerId} onClose={() => setShowVoyages(false)} />}
        {isHost && onRematch ? (
          <div className="flex flex-col gap-2 w-full">
            <button type="button" onClick={onRematch} className="chart-button chart-button-primary chart-button-wide">
              <RotateCcw size={18} aria-hidden="true" /> {isVi ? 'CHƠI VÁN MỚI (CÙNG PHÒNG)' : 'PLAY AGAIN (SAME ROOM)'}
            </button>
            <button type="button" onClick={onRestart} className="chart-button chart-button-wide">
              <LogOut size={16} aria-hidden="true" /> {isVi ? 'Rời phòng' : 'Leave Room'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 w-full">
            {onRematch && (
              <p className="text-xs text-center text-slate-500 font-medium">
                {isVi ? 'Đang chờ chủ phòng tạo ván mới...' : 'Waiting for host to start a rematch...'}
              </p>
            )}
            <button type="button" onClick={onRestart} className="chart-button chart-button-primary chart-button-wide">
              <LogOut size={16} aria-hidden="true" /> {isVi ? 'RỜI PHÒNG' : 'LEAVE ROOM'}
            </button>
          </div>
        )}
      </div>
    </BoardDialog>
  );
};
