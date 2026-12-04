import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flag, RotateCcw, Trophy, X } from 'lucide-react';
import type { ProjectedBattleshipState } from '@one-games/battleship-shared';
import type { BattleshipRoomView } from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import './navalMatch.css';

interface BattleshipGameOverModalProps {
  gameState: ProjectedBattleshipState;
  room: BattleshipRoomView;
  myPlayerId: string;
  onRematch: () => Promise<void>;
  onBackToHub?: () => void;
}

export const BattleshipGameOverModal: React.FC<BattleshipGameOverModalProps> = ({
  gameState,
  room,
  myPlayerId,
  onRematch,
  onBackToHub,
}) => {
  const { pick } = useBattleshipText();
  const winner = gameState.players.find((p) => p.id === gameState.winnerId);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [gameState.winnerId, gameState.winReason]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dismissed && !dialog.open) {
      dialog.showModal();
      title.current?.focus();
    } else if (dismissed && dialog.open) {
      dialog.close();
    }
  }, [dismissed]);

  const isWinner = winner?.id === myPlayerId;
  const loser = gameState.players.find((p) => p.id !== gameState.winnerId);
  const hasBot = room.players.some((p) => p.isBot);
  const waiting = !hasBot && room.rematchVotes.includes(myPlayerId);
  const humanCount = room.players.filter((p) => !p.isBot).length;
  const loserName = loser?.name ?? pick({ en: 'Opponent', vi: 'Đối thủ', ko: '상대', zh: '对手' });

  if (dismissed) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      className="naval-report-dialog"
      aria-labelledby="naval-result"
      onCancel={(e) => {
        e.preventDefault();
        setDismissed(true);
      }}
    >
      <div className="naval-report-modal-card">
        <button
          type="button"
          className="naval-report-close"
          onClick={() => setDismissed(true)}
          aria-label={pick({ en: 'Close', vi: 'Đóng', ko: '닫기', zh: '关闭' })}
        >
          <X size={16} />
        </button>

        <div className="naval-report-overview">
          <span className={`naval-result-emblem ${isWinner ? 'is-victory' : ''}`} aria-hidden>
            {isWinner ? <Trophy size={29} strokeWidth={1.5} /> : <Flag size={29} strokeWidth={1.5} />}
          </span>
          <div>
            <h2 id="naval-result" ref={title} tabIndex={-1}>
              {isWinner
                ? pick({ en: 'Victory at sea', vi: 'Chiến thắng trên biển', ko: '해전 승리', zh: '海战胜利' })
                : pick({
                    en: `${winner?.name ?? 'Opponent'} wins`,
                    vi: `${winner?.name ?? 'Đối thủ'} chiến thắng`,
                    ko: `${winner?.name ?? '상대'} 승리`,
                    zh: `${winner?.name ?? '对手'} 获胜`,
                  })}
            </h2>
            <p>
              {gameState.winReason === 'SURRENDER'
                ? pick({
                    en: `${loserName} surrendered.`,
                    vi: `${loserName} đã đầu hàng.`,
                    ko: `${loserName}님이 항복했습니다.`,
                    zh: `${loserName} 已投降。`,
                  })
                : pick({
                    en: `All five ships in ${loserName}’s fleet were sunk.`,
                    vi: `Cả năm tàu của ${loserName} đã bị đánh chìm.`,
                    ko: `${loserName} 함대의 함선 5척이 모두 격침되었습니다.`,
                    zh: `${loserName} 的五艘舰船已全部沉没。`,
                  })}
            </p>
          </div>
        </div>

        <div className="naval-report-stats">
          <table>
            <caption className="sr-only">
              {pick({
                en: 'Final firing statistics',
                vi: 'Thống kê bắn cuối trận',
                ko: '최종 사격 통계',
                zh: '最终射击统计',
              })}
            </caption>
            <thead>
              <tr>
                <th scope="col">{pick({ en: 'Commander', vi: 'Chỉ huy', ko: '지휘관', zh: '指挥官' })}</th>
                <th scope="col">
                  {pick({ en: 'Hits / Shots', vi: 'Trúng / Bắn', ko: '명중 / 사격', zh: '命中 / 射击' })}
                </th>
                <th scope="col">
                  {pick({ en: 'Accuracy', vi: 'Độ chính xác', ko: '명중률', zh: '命中率' })}
                </th>
              </tr>
            </thead>
            <tbody>
              {gameState.players.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.name}</th>
                  <td>
                    {p.stats.shotsHit} / {p.stats.shotsFired}
                  </td>
                  <td>
                    {p.stats.shotsFired
                      ? `${Math.round((100 * p.stats.shotsHit) / p.stats.shotsFired)}%`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="naval-report-actions">
          <button
            type="button"
            className="naval-primary"
            data-testid="bs-rematch-btn"
            onClick={onRematch}
            disabled={waiting}
          >
            <RotateCcw size={15} aria-hidden />
            {waiting
              ? pick({
                  en: `Waiting (${room.rematchVotes.length}/${humanCount})`,
                  vi: `Đang chờ (${room.rematchVotes.length}/${humanCount})`,
                  ko: `대기 중 (${room.rematchVotes.length}/${humanCount})`,
                  zh: `等待中（${room.rematchVotes.length}/${humanCount}）`,
                })
              : pick({ en: 'Rematch', vi: 'Chơi lại', ko: '재대결', zh: '再来一局' })}
          </button>
          {onBackToHub && (
            <button type="button" onClick={onBackToHub} className="naval-tool">
              <ArrowLeft size={14} aria-hidden />
              {pick({ en: 'Exit', vi: 'Thoát', ko: '나가기', zh: '退出' })}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
};
