import React from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { ProjectedBattleshipState } from '@one-games/battleship-shared';
import type { BattleshipRoomView } from '../hooks/useBattleshipSocket.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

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
  const isWinner = gameState.winnerId === myPlayerId;
  const winner = gameState.players.find((p) => p.id === gameState.winnerId);
  const hasBot = room.players.some((p) => p.isBot);
  const myVoted = room.rematchVotes.includes(myPlayerId);
  const humanCount = room.players.filter((p) => !p.isBot).length;

  return (
    <div className="max-w-4xl mx-auto px-4 pt-5">
      <div className="rounded-2xl bg-white border-2 border-[#E1007A]/40 p-5 shadow-lg flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              isWinner ? 'bg-[#E1007A] text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            <Trophy size={24} />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">
              {isWinner
                ? pick({ en: 'Victory! Fleet Command Secured', vi: 'Chiến thắng! Làm chủ đại dương', ko: '승리! 해상 제압 완료', zh: '胜利！掌控海域' })
                : pick({ en: `${winner?.name ?? 'Opponent'} Wins`, vi: `${winner?.name ?? 'Đối thủ'} chiến thắng`, ko: `${winner?.name ?? '상대'} 승리`, zh: `${winner?.name ?? '对手'} 获胜` })}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {gameState.winReason === 'SURRENDER'
                ? pick({ en: 'Victory by surrender — enemy fleet revealed below.', vi: 'Thắng do đối thủ đầu hàng — vị trí tàu đã mở khóa bên dưới.', ko: '상대 항복으로 승리 — 아래에서 적 함대 확인 가능.', zh: '对手投降获胜 — 下方已揭示敌方舰队。' })
                : pick({ en: 'All 5 enemy vessels sunk — full chart revealed below.', vi: 'Toàn bộ 5 tàu địch đã bị đánh chìm.', ko: '적 함대 5척 모두 격침.', zh: '敌方 5 艘战舰全部击沉。' })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {gameState.players.map((p) => {
            const acc =
              p.stats.shotsFired > 0
                ? Math.round((p.stats.shotsHit / p.stats.shotsFired) * 100)
                : 0;
            return (
              <div
                key={p.id}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              >
                <span className="font-bold text-slate-900">{p.name}:</span>{' '}
                <span className="text-slate-600">
                  {p.stats.shotsHit}/{p.stats.shotsFired} ({acc}%)
                </span>
              </div>
            );
          })}

          <button
            type="button"
            disabled={!hasBot && myVoted}
            data-testid="bs-rematch-btn"
            onClick={onRematch}
            className="px-4 py-2 rounded-xl bg-[#E1007A] hover:bg-[#c5006b] disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={14} />
            {hasBot
              ? pick({ en: 'Rematch', vi: 'Tái đấu', ko: '재대결', zh: '再来一局' })
              : myVoted
                ? pick({
                    en: `Waiting (${room.rematchVotes.length}/${humanCount})`,
                    vi: `Đang chờ (${room.rematchVotes.length}/${humanCount})`,
                    ko: `대기 중 (${room.rematchVotes.length}/${humanCount})`,
                    zh: `等待中 (${room.rematchVotes.length}/${humanCount})`,
                  })
                : pick({ en: 'Rematch', vi: 'Tái đấu', ko: '재대결', zh: '再来一局' })}
          </button>

          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              {pick({ en: 'Games', vi: 'Chọn game', ko: '게임 목록', zh: '游戏大厅' })}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
