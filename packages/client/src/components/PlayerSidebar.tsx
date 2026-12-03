import React, { useState } from 'react';
import { BOARD_TILES, getLogisticsDeliveryTarget, isFinalLogisticsRound, type GameState } from '@one-monopoly/shared';
import { Anchor, BriefcaseBusiness, ChevronRight, Gavel, LocateFixed, Timer } from 'lucide-react';
import { getReactionItem } from '@one-monopoly/shared';
import { type ReactionEvent } from '../hooks/useSocket.js';
import './fleet-reactions.css';
import { FleetPortfolio } from './FleetPortfolio.js';
import { portGuide } from './ports/portGuide.js';
import './freight-scoreboard.css';
import type { RentReceipt } from './useBoardPlayback.js';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
import type { Language } from '../i18n/translations.js';

interface Props {
  gameState: GameState;
  myPlayerId: string | null;
  turnTimer: { seconds: number; playerId: string } | null;
  isPawnMoving?: boolean;
  reactions: ReactionEvent[];
  rentReceipts: Record<number, RentReceipt>;
  pendingRent: Record<number, RentReceipt>;
  onOfferForTile: (tileId: number) => void;
  onLocatePlayer?: (playerId: string) => void;
}

function harborName(tileId: number, lang: Language) {
  return localizeTileName(tileId, lang);
}

export function localizePlayerName(name: string, lang: Language | boolean): string {
  return localizeBotName(name, lang);
}

function playerRent(receipts: Record<number, RentReceipt>, playerId: string): number {
  let total = 0;
  for (const receipt of Object.values(receipts)) {
    for (const line of receipt.lines) {
      if (line.playerId === playerId) total += line.type === 'deduct' ? -line.amount : line.amount;
    }
  }
  return total;
}

export const PlayerSidebar: React.FC<Props> = ({ gameState, myPlayerId, turnTimer, isPawnMoving = false, onOfferForTile, rentReceipts, pendingRent, reactions, onLocatePlayer }) => {
  const { t, lang, pick } = useI18n();
  const active = gameState.players[gameState.activePlayerIndex];
  const [portfolioId, setPortfolioId] = useState<string | null>(null);
  const captain = gameState.players.find(player => player.id === portfolioId);
  const freight = gameState.mode === 'logistics' ? gameState.logistics : undefined;
  const finalRound = freight && isFinalLogisticsRound(gameState);
  const properties = Object.values(gameState.properties);
  const bidder = gameState.auction && gameState.players.find(player => player.id === gameState.auction?.bidderId);
  const acting = bidder ?? active;
  const isMyTurn = myPlayerId === acting.id;
  return (
    <section className="table-scoreboard" aria-label={t('common.fleet')}>
      <div className="chart-turn">
        <div className="chart-turn-line">
          <span>
            {bidder ? <Gavel size={14} /> : <Anchor size={14} />}
            {bidder
              ? pick({ en: 'Auction Turn', vi: 'Lượt trả giá', ko: '경매 차례', zh: '竞拍回合' })
              : finalRound
                ? pick({ en: 'Final Round', vi: 'Vòng cuối', ko: '최종 라운드', zh: '最终回合' })
                : pick({ en: 'Active Turn', vi: 'Đang đến lượt', ko: '현재 차례', zh: '当前回合' })}
          </span>
          {turnTimer && turnTimer.playerId === acting.id && turnTimer.seconds > 0 && !isPawnMoving && (
            <time aria-label={pick({ en: `${turnTimer.seconds}s remaining`, vi: `Còn ${turnTimer.seconds} giây`, ko: `${turnTimer.seconds}초 남음`, zh: `剩余 ${turnTimer.seconds} 秒` })}><Timer size={14} />{turnTimer.seconds}s</time>
          )}
        </div>
        <h2>{isMyTurn ? t('common.yourTurn') : localizePlayerName(acting.name, lang)}</h2>
      </div>
      <div className="chart-fleet">
        <div className="chart-fleet-title">
          <h2>{t('common.fleet')}</h2>
          <span>
            {freight
              ? pick({ en: 'Deliveries · Earnings', vi: 'Chuyến giao · Tiền cước', ko: '운송 · 운임 수익', zh: '已交付 · 运费收入' })
              : pick({ en: 'Balance · Assets', vi: 'Số dư · Tài sản', ko: '잔액 · 자산', zh: '资金 · 资产' })}
          </span>
        </div>
        <ul className="table-players">
          {gameState.players.map(player => {
            const token = TOKEN_CONFIG[player.token];
            const reaction = [...reactions].reverse().find(item => item.playerId === player.id);
            const displayName = localizePlayerName(player.name, lang);
            const captainLabel = (
              <span className="chart-player-name fleet-captain">
                <span className="fleet-captain-label">
                  {displayName}
                  {player.id === myPlayerId && <small>{t('common.you')}</small>}
                  {player.customsClearancePasses > 0 && (
                    <span
                      className="inline-flex items-center gap-0.5 px-1 py-0.2 ml-1 rounded text-[10px] font-extrabold bg-amber-400 text-slate-950 shadow-xs border border-amber-500/50"
                      title={`${t('common.customsPass')}: ${player.customsClearancePasses}`}
                    >
                      🎫 x{player.customsClearancePasses}
                    </span>
                  )}
                </span>
                {reaction && <span key={reaction.id} className="fleet-reaction-badge" data-player-id={player.id}
                  aria-hidden="true">{reaction.emoji}</span>}
              </span>
            );
            if (freight) {
              const delivered = freight.deliveries[player.id] ?? 0;
              const earnings = freight.earnings[player.id] ?? 0;
              const cargo = player.cargo;
              return (
                <li key={player.id} className="table-player freight-captain" aria-current={player.id === acting.id ? 'step' : undefined}>
                  <details>
                    <summary onClick={() => !player.isBankrupt && onLocatePlayer?.(player.id)}>
                      <span className="chart-token" style={{ borderColor: token.color }} aria-hidden="true">{token.emoji}</span>
                      {captainLabel}
                      <strong className="freight-progress">{delivered}/{getLogisticsDeliveryTarget(gameState)}</strong>
                      <span className="freight-location">
                        <Anchor size={12} aria-hidden="true" />
                        {isPawnMoving && player.id === active.id
                          ? pick({ en: 'Underway…', vi: 'Đang hành trình…', ko: '항해 중…', zh: '航行中…' })
                          : harborName(player.position, lang)}
                      </span>
                      <span className="freight-earnings">${earnings.toLocaleString('en-US')}M</span>
                      <ChevronRight className="freight-disclose" aria-hidden="true" />
                    </summary>
                    <div className="freight-manifest">
                      {cargo ? (
                        <>
                          <strong>
                            {cargo.reeferDueRound !== undefined
                              ? pick({ en: '❄ Reefer Container', vi: '❄ Container lạnh', ko: '❄ 냉동 컨테이너', zh: '❄ 冷藏集装箱' })
                              : cargo.kind === 'laden'
                                ? pick({ en: 'Laden Cargo', vi: 'Container hàng', ko: '적재 화물', zh: '重箱货物' })
                                : pick({ en: 'Empty Repositioning', vi: 'Điều chuyển vỏ rỗng', ko: '공컨테이너 회송', zh: '空箱调运' })}
                          </strong>
                          <p>{harborName(cargo.originTileId, lang)} <span aria-hidden="true">→</span> {harborName(cargo.destinationTileId, lang)}</p>
                          <small>{pick({ en: 'Booking ID', vi: 'Mã đặt chỗ', ko: '부킹 번호', zh: '订舱号' })} {cargo.bookingId}</small>
                        </>
                      ) : <p>{pick({ en: 'No cargo booked yet.', vi: 'Chưa nhận chuyến hàng.', ko: '예약된 화물이 없습니다.', zh: '尚未订舱装货。' })}</p>}
                    </div>
                  </details>
                </li>
              );
            }
            const count = properties.filter(property => property.ownerId === player.id).length;
            const delta = playerRent(rentReceipts, player.id);
            const balance = player.balance - playerRent(pendingRent, player.id);
            const rentClass = delta > 0 ? ' table-player-credit' : delta < 0 ? ' table-player-deduct' : '';
            return (
              <li key={player.id} className={`table-player${rentClass}`} aria-current={player.id === acting.id ? 'step' : undefined}>
                <div className="table-player-row">
                  <button type="button" className="fleet-portfolio-open" onClick={() => { if (!player.isBankrupt) onLocatePlayer?.(player.id); setPortfolioId(player.id); }}
                    aria-haspopup="dialog" aria-label={`${displayName} · ${count} · ${player.isBankrupt ? t('common.bankrupt') : `$${balance}M`}`}>
                    <span className="chart-token" style={{ borderColor: token.color }} title={token.label} aria-hidden="true">{token.emoji}</span>
                    {captainLabel}
                    <span className="fleet-balance">
                      <strong className="chart-balance">{player.isBankrupt ? t('common.bankrupt') : `$${balance.toLocaleString('en-US')}M`}</strong>
                      {delta !== 0 && <span key={delta} className={`chart-delta-tag ${delta > 0 ? 'chart-delta-positive' : 'chart-delta-negative'}`}>
                        {delta > 0 ? '+' : '−'}${Math.abs(delta)}M
                      </span>}
                    </span>
                    <span className="fleet-asset-count" title={`${count} ${pick({ en: 'properties', vi: 'tài sản', ko: '자산', zh: '资产' })}`}><BriefcaseBusiness aria-hidden="true" />{count}</span>
                    <ChevronRight className="fleet-open-arrow" aria-hidden="true" />
                  </button>
                  {!player.isBankrupt && onLocatePlayer && (
                    <button
                      type="button"
                      data-testid={`locate-player-${player.id}`}
                      className="fleet-locate-btn"
                      onClick={() => onLocatePlayer(player.id)}
                      title={pick({ en: `Locate ${displayName}'s vessel`, vi: `Định vị tàu của ${displayName}`, ko: `${displayName} 선박 위치 찾기`, zh: `定位 ${displayName} 的船只` })}
                      aria-label={pick({ en: `Locate ${displayName}'s vessel`, vi: `Định vị tàu của ${displayName}`, ko: `${displayName} 선박 위치 찾기`, zh: `定位 ${displayName} 的船只` })}
                    >
                      <LocateFixed size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="sr-only" role="log" aria-label={pick({ en: 'Fleet reactions', vi: 'Biểu cảm của đội tàu', ko: '선단 반응', zh: '船队互动' })} aria-relevant="additions">
          {reactions.map(reaction => {
            const sender = gameState.players.find(player => player.id === reaction.playerId);
            const item = getReactionItem(reaction.emoji);
            const name = reaction.isSpectator
              ? (reaction.senderName || 'Spectator')
              : sender
                ? localizePlayerName(sender.name, lang)
                : null;
            return name && <p key={reaction.id}>{name} {item?.label[lang] ?? reaction.emoji}.</p>;
          })}
        </div>
      </div>
      {!freight && captain && <FleetPortfolio gameState={gameState} captain={captain} myPlayerId={myPlayerId}
        onClose={() => setPortfolioId(null)} onOfferForTile={onOfferForTile} />}
    </section>
  );
};
