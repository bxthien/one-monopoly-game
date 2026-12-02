import React, { useState } from 'react';
import { BOARD_TILES, getLogisticsDeliveryTarget, isFinalLogisticsRound, type GameState } from '@one-monopoly/shared';
import { Anchor, BriefcaseBusiness, ChevronRight, Gavel, LocateFixed, Timer } from 'lucide-react';
import { cabinReactions, type ReactionEvent } from '../hooks/useSocket.js';
import './fleet-reactions.css';
import { FleetPortfolio } from './FleetPortfolio.js';
import { portGuide } from './ports/portGuide.js';
import './freight-scoreboard.css';
import type { RentReceipt } from './useBoardPlayback.js';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { useI18n } from '../i18n/I18nContext.js';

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

function harborName(tileId: number, isVi: boolean) {
  const tile = BOARD_TILES[tileId];
  const guide = portGuide[tile.code];
  if (guide) return isVi ? guide.name : guide.nameEn;
  return (isVi && tile.nameVi) ? tile.nameVi : tile.name;
}

export function localizePlayerName(name: string, isVi: boolean): string {
  if (isVi) return name;
  return name
    .replace('AI Thuyền Phó', 'AI First Mate')
    .replace('AI Hải Trình', 'AI Navigator')
    .replace('AI Đại Dương', 'AI Commodore');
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
  const { t, lang } = useI18n();
  const active = gameState.players[gameState.activePlayerIndex];
  const [portfolioId, setPortfolioId] = useState<string | null>(null);
  const captain = gameState.players.find(player => player.id === portfolioId);
  const freight = gameState.mode === 'logistics' ? gameState.logistics : undefined;
  const finalRound = freight && isFinalLogisticsRound(gameState);
  const properties = Object.values(gameState.properties);
  const bidder = gameState.auction && gameState.players.find(player => player.id === gameState.auction?.bidderId);
  const acting = bidder ?? active;
  const isMyTurn = myPlayerId === acting.id;
  const isVi = lang === 'vi';
  return (
    <section className="table-scoreboard" aria-label={isVi ? 'Đội tàu' : 'Fleet Scoreboard'}>
      <div className="chart-turn">
        <div className="chart-turn-line">
          <span>{bidder ? <Gavel size={14} /> : <Anchor size={14} />}{bidder ? (isVi ? 'Lượt trả giá' : 'Auction Turn') : finalRound ? (isVi ? 'Vòng cuối' : 'Final Round') : (isVi ? 'Đang đến lượt' : 'Active Turn')}</span>
          {turnTimer && turnTimer.playerId === acting.id && turnTimer.seconds > 0 && !isPawnMoving && (
            <time aria-label={isVi ? `Còn ${turnTimer.seconds} giây` : `${turnTimer.seconds}s remaining`}><Timer size={14} />{turnTimer.seconds}s</time>
          )}
        </div>
        <h2>{isMyTurn ? (isVi ? 'Lượt của bạn' : 'Your Turn') : localizePlayerName(acting.name, isVi)}</h2>
      </div>
      <div className="chart-fleet">
        <div className="chart-fleet-title">
          <h2>{isVi ? 'Đội tàu' : 'Fleet'}</h2>
          <span>{freight ? (isVi ? 'Chuyến giao · Tiền cước' : 'Deliveries · Earnings') : (isVi ? 'Số dư · Tài sản' : 'Balance · Assets')}</span>
        </div>
        <ul className="table-players">
          {gameState.players.map(player => {
            const token = TOKEN_CONFIG[player.token];
            const reaction = [...reactions].reverse().find(item => item.playerId === player.id);
            const captainLabel = (
              <span className="chart-player-name fleet-captain">
                <span className="fleet-captain-label">
                  {localizePlayerName(player.name, isVi)}
                  {player.id === myPlayerId && <small>{isVi ? 'Bạn' : 'You'}</small>}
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
                      <strong className="freight-progress"><span className="sr-only">{isVi ? 'Đã giao ' : 'Delivered '}</span>{delivered}/{getLogisticsDeliveryTarget(gameState)}<span className="sr-only">{isVi ? ' chuyến' : ' voyages'}</span></strong>
                      <span className="freight-location">
                        <Anchor size={12} aria-hidden="true" />
                        {isPawnMoving && player.id === active.id
                          ? (isVi ? 'Đang hành trình…' : 'Underway…')
                          : harborName(player.position, isVi)}
                      </span>
                      <span className="freight-earnings"><span className="sr-only">{isVi ? 'Tiền cước ' : 'Earnings '}</span>${earnings.toLocaleString('en-US')}M</span>
                      <ChevronRight className="freight-disclose" aria-hidden="true" />
                    </summary>
                    <div className="freight-manifest">
                      {cargo ? (
                        <>
                          <strong>{cargo.reeferDueRound !== undefined ? (isVi ? '❄ Container lạnh' : '❄ Reefer Container') : cargo.kind === 'laden' ? (isVi ? 'Container hàng' : 'Laden Cargo') : (isVi ? 'Điều chuyển vỏ rỗng' : 'Empty Repositioning')}</strong>
                          <p>{harborName(cargo.originTileId, isVi)} <span aria-hidden="true">→</span><span className="sr-only">{isVi ? 'đến ' : 'to '}</span> {harborName(cargo.destinationTileId, isVi)}</p>
                          <small>{isVi ? 'Mã đặt chỗ' : 'Booking ID'} {cargo.bookingId}</small>
                        </>
                      ) : <p>{isVi ? 'Chưa nhận chuyến hàng.' : 'No cargo booked yet.'}</p>}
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
                    aria-haspopup="dialog" aria-label={isVi ? `Xem tài sản của ${player.name}, ${count} tài sản, ${player.isBankrupt ? 'phá sản' : `số dư $${balance}M`}` : `View assets of ${player.name}, ${count} properties, ${player.isBankrupt ? 'bankrupt' : `balance $${balance}M`}`}>
                    <span className="chart-token" style={{ borderColor: token.color }} title={token.label} aria-hidden="true">{token.emoji}</span>
                    {captainLabel}
                    <span className="fleet-balance">
                      <strong className="chart-balance">{player.isBankrupt ? (isVi ? 'Phá sản' : 'Bankrupt') : `$${balance.toLocaleString('en-US')}M`}</strong>
                      {delta !== 0 && <span key={delta} className={`chart-delta-tag ${delta > 0 ? 'chart-delta-positive' : 'chart-delta-negative'}`}>
                        {delta > 0 ? '+' : '−'}${Math.abs(delta)}M
                      </span>}
                    </span>
                    <span className="fleet-asset-count" title={`${count} ${isVi ? 'tài sản' : 'properties'}`}><BriefcaseBusiness aria-hidden="true" />{count}</span>
                    <ChevronRight className="fleet-open-arrow" aria-hidden="true" />
                  </button>
                  {!player.isBankrupt && onLocatePlayer && (
                    <button
                      type="button"
                      data-testid={`locate-player-${player.id}`}
                      className="fleet-locate-btn"
                      onClick={() => onLocatePlayer(player.id)}
                      title={isVi ? `Định vị tàu của ${player.name} trên bàn cờ` : `Locate ${player.name}'s vessel on board`}
                      aria-label={isVi ? `Định vị tàu của ${player.name}` : `Locate ${player.name}'s vessel`}
                    >
                      <LocateFixed size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="sr-only" role="log" aria-label={isVi ? 'Biểu cảm của đội tàu' : 'Fleet reactions'} aria-relevant="additions">
          {reactions.map(reaction => {
            const sender = gameState.players.find(player => player.id === reaction.playerId);
            return sender && <p key={reaction.id}>{sender.name} {isVi ? 'gửi' : 'sent'} {cabinReactions.get(reaction.emoji)}.</p>;
          })}
        </div>
      </div>
      {!freight && captain && <FleetPortfolio gameState={gameState} captain={captain} myPlayerId={myPlayerId}
        onClose={() => setPortfolioId(null)} onOfferForTile={onOfferForTile} />}
    </section>
  );
};
