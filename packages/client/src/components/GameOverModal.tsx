import React, { useEffect, useId, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  LOOP_GROUPS_CONFIG,
  getLogisticsDeliveryTarget,
  getLogisticsRoundLimit,
  getLogisticsStandings,
  type GameState,
} from '@one-monopoly/shared';
import { Trophy, RotateCcw, LogOut } from 'lucide-react';
import { BoardDialog } from './BoardDialog.js';
import { VoyageLog } from './VoyageLog.js';
import { TokenBadge } from './TokenBadge.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeGroupName, localizeSideName } from '../i18n/helpers.js';
import './freight-scoreboard.css';

interface Props {
  gameState: GameState;
  myPlayerId?: string | null;
  isHost?: boolean;
  onRematch?: () => void;
  onRestart: () => void;
}

export const GameOverModal: React.FC<Props> = ({ gameState, myPlayerId = null, isHost = false, onRematch, onRestart }) => {
  const { lang, pick } = useI18n();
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
        <p id={`${titleId}-result`} className="chart-dialog-kicker">
          {standings
            ? pick({ en: 'ONE Logistics Results', vi: 'Kết quả vận tải ONE', ko: 'ONE 물류 결과', zh: 'ONE 物流结算' })
            : gameState.winReason?.type === 'MONOPOLY_LINE'
              ? pick({ en: 'Monopoly Victory · Full Side', vi: 'Thắng Độc Quyền · Trọn 1 Dãy', ko: '독점 승리 · 보드 1면 완주', zh: '垄断胜利 · 整边独占' })
              : gameState.winReason?.type === 'MONOPOLY_TRIPLE_COLOR'
                ? pick({ en: 'Monopoly Victory · 3 Color Sets', vi: 'Thắng Độc Quyền · 3 Bộ Màu', ko: '독점 승리 · 3개 색상 세트', zh: '垄断胜利 · 3 组同色' })
                : pick({ en: 'ONE Voyage Champion', vi: 'Vô địch hải trình ONE', ko: 'ONE 항해 챔피언', zh: 'ONE 航程冠军' })}
        </p>
        <h2 id={titleId} className="chart-dialog-title">{localizeBotName(winner.name, lang)}</h2>
        {!standings && gameState.winReason?.type === 'MONOPOLY_LINE' && (() => {
          const lineReason = gameState.winReason;
          const sideLabel = localizeSideName(lineReason.sideIndex, lang);
          return (
            <p className="chart-dialog-copy text-center font-semibold text-[#960a4e]">
              {pick({
                en: `Owned every property along ${sideLabel} of the board!`,
                vi: `Sở hữu toàn bộ tài sản trên ${sideLabel} của bàn cờ!`,
                ko: `보드 ${sideLabel}의 모든 자산을 독점했습니다!`,
                zh: `拥有棋盘 ${sideLabel} 的全部资产！`,
              })}
            </p>
          );
        })()}
        {!standings && gameState.winReason?.type === 'MONOPOLY_TRIPLE_COLOR' && (
          <div className="flex flex-col items-center gap-1.5 my-1">
            <p className="chart-dialog-copy text-center font-semibold text-[#960a4e] !mb-0">
              {pick({
                en: `Completed ${gameState.winReason.groups.length} full color route sets!`,
                vi: `Sở hữu trọn ${gameState.winReason.groups.length} bộ màu tuyến hàng hải!`,
                ko: `${gameState.winReason.groups.length}개의 색상 항로 세트를 완성했습니다!`,
                zh: `集齐了 ${gameState.winReason.groups.length} 组完整同色航线！`,
              })}
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {gameState.winReason.groups.map((g) => {
                const cfg = LOOP_GROUPS_CONFIG[g];
                return (
                  <span
                    key={g}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold text-white shadow-xs"
                    style={{ backgroundColor: cfg.color }}
                  >
                    {localizeGroupName(g, lang)}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {standings ? (
          <>
            <p className="chart-dialog-copy">
              {reachedTarget
                ? pick({
                    en: `Concluded at Round ${gameState.turnCount} after reaching ${deliveryTarget} deliveries.`,
                    vi: `Đã khép lại vòng ${gameState.turnCount} sau khi có đội giao đủ ${deliveryTarget} chuyến.`,
                    ko: `${deliveryTarget}건 배송 달성으로 ${gameState.turnCount}라운드에 종료되었습니다.`,
                    zh: `有船队达成 ${deliveryTarget} 次交付，于第 ${gameState.turnCount} 回合结束。`,
                  })
                : pick({
                    en: `Completed all ${roundLimit} logistics rounds.`,
                    vi: `Đã hoàn thành ${roundLimit} vòng vận tải.`,
                    ko: `총 ${roundLimit} 물류 라운드를 완료했습니다.`,
                    zh: `已完成全部 ${roundLimit} 个物流回合。`,
                  })}
              {' '}
              {tiedOnEarnings
                ? pick({
                    en: 'Tied on deliveries and earnings; ranked by seat order.',
                    vi: 'Bằng số chuyến và tiền cước, các đội xếp theo thứ tự ghế ban đầu.',
                    ko: '배송 수와 수익이 동일하여 초기 좌석 순으로 정렬됩니다.',
                    zh: '交付数与运费相同，按初始席位排序。',
                  })
                : tiedForLead
                  ? pick({
                      en: 'Tied on deliveries; highest freight earnings wins.',
                      vi: 'Cùng số chuyến đã giao, đội thu được nhiều tiền cước hơn xếp trên.',
                      ko: '배송 수가 동일하여 운임 수익이 높은 팀이 상위입니다.',
                      zh: '交付数相同，运费收入更高者排名靠前。',
                    })
                  : pick({
                      en: 'Captain with the most deliveries leads.',
                      vi: 'Đội giao được nhiều chuyến nhất đứng đầu.',
                      ko: '가장 많은 배송을 완료한 선대가 우승합니다.',
                      zh: '完成交付次数最多的船队获胜。',
                    })}
            </p>
            <table className="freight-standings">
              <caption>{pick({ en: 'Standings', vi: 'Bảng xếp hạng', ko: '순위표', zh: '排行榜' })}</caption>
              <thead>
                <tr>
                  <th scope="col">{pick({ en: 'Fleet', vi: 'Đội tàu', ko: '선대', zh: '船队' })}</th>
                  <th scope="col">{pick({ en: 'Delivered', vi: 'Đã giao', ko: '배송 완료', zh: '已交付' })}</th>
                  <th scope="col">{pick({ en: 'Earnings', vi: 'Tiền cước', ko: '운임 수익', zh: '运费收入' })}</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, index) => {
                  const captain = gameState.players.find(player => player.id === row.playerId)!;
                  const bonus = gameState.logistics?.market?.bonusEarnings[row.playerId] ?? 0;
                  return (
                    <tr key={row.playerId}>
                      <th scope="row"><span className="freight-place">{index + 1}.</span> {localizeBotName(captain.name, lang)}</th>
                      <td>
                        <strong>{row.deliveries}</strong>
                        <small>
                          {row.deliveries - row.emptyDeliveries} {pick({ en: 'laden', vi: 'hàng', ko: '적재', zh: '重箱' })} · {row.emptyDeliveries} {pick({ en: 'empty', vi: 'rỗng', ko: '공컨', zh: '空箱' })}
                        </small>
                      </td>
                      <td>
                        ${row.earnings.toLocaleString('en-US')}M
                        {bonus > 0 && (
                          <small>
                            {pick({
                              en: `incl. $${bonus}M tender bonus`,
                              vi: `gồm $${bonus}M thưởng thầu`,
                              ko: `입찰 보너스 $${bonus}M 포함`,
                              zh: `含 $${bonus}M 投标奖金`,
                            })}
                          </small>
                        )}
                      </td>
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
              <span className="chart-dialog-kicker">{pick({ en: 'Final Balance', vi: 'Số dư cuối ván', ko: '최종 잔액', zh: '最终余额' })}</span>
              <strong className="block">${winner.balance.toLocaleString('en-US')}M</strong>
            </div>
          </div>
        )}
        {!!gameState.logistics?.voyageLog?.length && (
          <button type="button" className="chart-button chart-button-wide"
            data-freight-tool="voyages-result" aria-haspopup="dialog" onClick={() => setShowVoyages(true)}>
            {pick({ en: 'View Voyage Log', vi: 'Xem sổ chuyến', ko: '항해 기록 보기', zh: '查看航行日志' })}
          </button>
        )}
        {showVoyages && <VoyageLog gameState={gameState} myPlayerId={myPlayerId} onClose={() => setShowVoyages(false)} />}
        {isHost && onRematch ? (
          <div className="flex flex-col gap-2 w-full">
            <button type="button" onClick={onRematch} className="chart-button chart-button-primary chart-button-wide">
              <RotateCcw size={18} aria-hidden="true" /> {pick({ en: 'PLAY AGAIN (SAME ROOM)', vi: 'CHƠI VÁN MỚI (CÙNG PHÒNG)', ko: '다시 플레이 (같은 방)', zh: '再来一局（同房间）' })}
            </button>
            <button type="button" onClick={onRestart} className="chart-button chart-button-wide">
              <LogOut size={16} aria-hidden="true" /> {pick({ en: 'Leave Room', vi: 'Rời phòng', ko: '방 나가기', zh: '离开房间' })}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 w-full">
            {onRematch && (
              <p className="text-xs text-center text-slate-500 font-medium">
                {pick({ en: 'Waiting for host to start a rematch...', vi: 'Đang chờ chủ phòng tạo ván mới...', ko: '방장이 새 게임을 시작할 때까지 대기 중...', zh: '正在等待房主开启新一局...' })}
              </p>
            )}
            <button type="button" onClick={onRestart} className="chart-button chart-button-primary chart-button-wide">
              <LogOut size={16} aria-hidden="true" /> {pick({ en: 'LEAVE ROOM', vi: 'RỜI PHÒNG', ko: '방 나가기', zh: '离开房间' })}
            </button>
          </div>
        )}
      </div>
    </BoardDialog>
  );
};
