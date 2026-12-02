import { useId } from 'react';
import { Handshake, X } from 'lucide-react';
import { BOARD_TILES, getTradeRestriction, INFRA_TILES, LOOP_GROUPS_CONFIG, OneMonopolyEngine, SERVICE_LINES } from '@one-monopoly/shared';
import type { GameState, Player } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizePlayerName } from './PlayerSidebar.js';
import './fleet-portfolio.css';

interface Props {
  gameState: GameState;
  captain: Player;
  myPlayerId: string | null;
  onClose: () => void;
  onOfferForTile: (tileId: number) => void;
}

export function FleetPortfolio({ gameState, captain, myPlayerId, onClose, onOfferForTile }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const titleId = useId();
  const groups = [
    ...Object.values(LOOP_GROUPS_CONFIG).map(g => ({ ...g, label: isVi ? g.name : g.name })),
    { name: 'SERVICE_LINES', label: isVi ? 'Tuyến dịch vụ' : 'Service Lines', color: '#346765', tileIds: SERVICE_LINES },
    { name: 'INFRA_TILES', label: isVi ? 'Hạ tầng số' : 'Digital Infrastructure', color: '#6f7888', tileIds: INFRA_TILES },
  ];
  const holdings = groups.map(group => ({
    ...group,
    owned: group.tileIds.filter(id => gameState.properties[id]?.ownerId === captain.id),
  })).filter(group => group.owned.length > 0);
  const count = holdings.reduce((total, group) => total + group.owned.length, 0);
  const hasOutgoingOffer = gameState.tradeOffers?.some(offer => offer.buyerId === myPlayerId);

  return (
    <BoardDialog labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet fleet-portfolio">
        <button type="button" className="chart-dialog-close" aria-label={isVi ? 'Đóng danh mục tài sản' : 'Close fleet assets'} onClick={onClose}>
          <X aria-hidden="true" />
        </button>
        <header className="chart-manifest-heading">
          <p className="chart-dialog-kicker">{isVi ? 'Danh mục tài sản' : 'Fleet Portfolio'}</p>
          <h2 className="chart-dialog-title" id={titleId}>{localizePlayerName(captain.name, isVi)}</h2>
        </header>
        <dl className="fleet-portfolio-summary">
          <div><dt>{isVi ? 'Số dư' : 'Balance'}</dt><dd>${captain.balance.toLocaleString('en-US')}M</dd></div>
          <div><dt>{isVi ? 'Tài sản' : 'Assets'}</dt><dd>{count}</dd></div>
        </dl>
        {count === 0 && <p className="chart-dialog-copy">{isVi ? 'Chưa sở hữu cảng, tuyến dịch vụ hoặc hạ tầng.' : 'No ports, service lines, or infrastructure owned yet.'}</p>}
        {holdings.map(group => (
          <section key={group.name} className="fleet-portfolio-group">
            <div className="fleet-group-heading">
              <h3><i aria-hidden="true" style={{ backgroundColor: group.color }} />{group.label}</h3>
              <span aria-label={isVi ? `Sở hữu ${group.owned.length} trên ${group.tileIds.length}` : `Owns ${group.owned.length} of ${group.tileIds.length}`}>
                {group.owned.length === group.tileIds.length && BOARD_TILES[group.owned[0]].type === 'PORT' ? (isVi ? 'Trọn tuyến · ' : 'Full loop · ') : ''}
                {group.owned.length}/{group.tileIds.length}
              </span>
            </div>
            <ul>
              {group.owned.map(id => {
                const tile = BOARD_TILES[id];
                const mortgaged = gameState.properties[id].isMortgaged;
                const rent = OneMonopolyEngine.calculateRent(gameState, id, gameState.dice);
                const [d1, d2] = gameState.dice;
                const awaitingDice = tile.type === 'INFRA' && !mortgaged && !gameState.hasRolled;
                return (
                  <li key={id} className="fleet-property" data-tile-id={id}>
                    <span>{tile.name}{mortgaged && <small>{isVi ? 'Đã thế chấp' : 'Mortgaged'}</small>}</span>
                    <span className="fleet-rent">
                      <span>{isVi ? 'Cước ' : 'Rent '}</span>
                      {awaitingDice ? `${rent / (d1 + d2)} × ${isVi ? 'tổng xúc xắc' : 'dice sum'}` : `$${rent}M`}
                    </span>
                    {myPlayerId && !hasOutgoingOffer && !getTradeRestriction(gameState, myPlayerId, id) && (
                      <button type="button" className="fleet-offer-button" aria-haspopup="dialog"
                        aria-label={isVi ? `Đề nghị mua ${tile.name}` : `Make offer for ${tile.name}`} onClick={() => {
                          onClose();
                          onOfferForTile(id);
                        }}>
                        <Handshake size={15} aria-hidden="true" /> {isVi ? 'Đề nghị mua' : 'Make Offer'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </BoardDialog>
  );
}
