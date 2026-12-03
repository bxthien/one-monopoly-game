import { useId } from 'react';
import { Handshake, X } from 'lucide-react';
import { BOARD_TILES, getTradeRestriction, INFRA_TILES, LOOP_GROUPS_CONFIG, OneMonopolyEngine, SERVICE_LINES, type LoopGroup } from '@one-monopoly/shared';
import type { GameState, Player } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeGroupName, localizeTileName } from '../i18n/helpers.js';
import './fleet-portfolio.css';

interface Props {
  gameState: GameState;
  captain: Player;
  myPlayerId: string | null;
  onClose: () => void;
  onOfferForTile: (tileId: number) => void;
}

export function FleetPortfolio({ gameState, captain, myPlayerId, onClose, onOfferForTile }: Props) {
  const { lang, pick } = useI18n();
  const titleId = useId();
  const groups = [
    ...(Object.entries(LOOP_GROUPS_CONFIG) as [LoopGroup, (typeof LOOP_GROUPS_CONFIG)[LoopGroup]][]).map(([key, g]) => ({
      ...g,
      label: localizeGroupName(key, lang),
    })),
    {
      name: 'SERVICE_LINES',
      label: pick({ en: 'Service Lines', vi: 'Tuyến dịch vụ', ko: '서비스 노선', zh: '服务航线' }),
      color: '#346765',
      tileIds: SERVICE_LINES,
    },
    {
      name: 'INFRA_TILES',
      label: pick({ en: 'Digital Infrastructure', vi: 'Hạ tầng số', ko: '디지털 인프라', zh: '数字基础设施' }),
      color: '#6f7888',
      tileIds: INFRA_TILES,
    },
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
        <button type="button" className="chart-dialog-close" aria-label={pick({ en: 'Close fleet assets', vi: 'Đóng danh mục tài sản', ko: '자산 목록 닫기', zh: '关闭资产列表' })} onClick={onClose}>
          <X aria-hidden="true" />
        </button>
        <header className="chart-manifest-heading">
          <p className="chart-dialog-kicker">{pick({ en: 'Fleet Portfolio', vi: 'Danh mục tài sản', ko: '선대 자산 목록', zh: '船队资产组合' })}</p>
          <h2 className="chart-dialog-title" id={titleId}>{localizeBotName(captain.name, lang)}</h2>
        </header>
        <dl className="fleet-portfolio-summary">
          <div><dt>{pick({ en: 'Balance', vi: 'Số dư', ko: '잔액', zh: '余额' })}</dt><dd>${captain.balance.toLocaleString('en-US')}M</dd></div>
          <div><dt>{pick({ en: 'Assets', vi: 'Tài sản', ko: '자산', zh: '资产' })}</dt><dd>{count}</dd></div>
        </dl>
        {count === 0 && (
          <p className="chart-dialog-copy">
            {pick({
              en: 'No ports, service lines, or infrastructure owned yet.',
              vi: 'Chưa sở hữu cảng, tuyến dịch vụ hoặc hạ tầng.',
              ko: '보유 중인 항만, 서비스 노선 또는 인프라가 없습니다.',
              zh: '尚未拥有港口、服务航线或基础设施。',
            })}
          </p>
        )}
        {holdings.map(group => (
          <section key={group.name} className="fleet-portfolio-group">
            <div className="fleet-group-heading">
              <h3><i aria-hidden="true" style={{ backgroundColor: group.color }} />{group.label}</h3>
              <span aria-label={pick({
                en: `Owns ${group.owned.length} of ${group.tileIds.length}`,
                vi: `Sở hữu ${group.owned.length} trên ${group.tileIds.length}`,
                ko: `${group.tileIds.length}개 중 ${group.owned.length}개 보유`,
                zh: `拥有 ${group.owned.length}/${group.tileIds.length}`,
              })}>
                {group.owned.length === group.tileIds.length && BOARD_TILES[group.owned[0]].type === 'PORT'
                  ? pick({ en: 'Full loop · ', vi: 'Trọn tuyến · ', ko: '풀 세트 · ', zh: '整套航线 · ' })
                  : ''}
                {group.owned.length}/{group.tileIds.length}
              </span>
            </div>
            <ul>
              {group.owned.map(id => {
                const tile = BOARD_TILES[id];
                const tileName = localizeTileName(id, lang);
                const mortgaged = gameState.properties[id].isMortgaged;
                const rent = OneMonopolyEngine.calculateRent(gameState, id, gameState.dice);
                const [d1, d2] = gameState.dice;
                const awaitingDice = tile.type === 'INFRA' && !mortgaged && !gameState.hasRolled;
                return (
                  <li key={id} className="fleet-property" data-tile-id={id}>
                    <span>{tileName}{mortgaged && <small>{pick({ en: 'Mortgaged', vi: 'Đã thế chấp', ko: '저당됨', zh: '已抵押' })}</small>}</span>
                    <span className="fleet-rent">
                      <span>{pick({ en: 'Rent ', vi: 'Cước ', ko: '통행료 ', zh: '通行费 ' })}</span>
                      {awaitingDice ? `${rent / (d1 + d2)} × ${pick({ en: 'dice sum', vi: 'tổng xúc xắc', ko: '주사위 합', zh: '骰子点数之和' })}` : `$${rent}M`}
                    </span>
                    {myPlayerId && !hasOutgoingOffer && !getTradeRestriction(gameState, myPlayerId, id) && (
                      <button type="button" className="fleet-offer-button" aria-haspopup="dialog"
                        aria-label={pick({
                          en: `Make offer for ${tileName}`,
                          vi: `Đề nghị mua ${tileName}`,
                          ko: `${tileName} 매입 제안`,
                          zh: `向 ${tileName} 报价`,
                        })} onClick={() => {
                          onClose();
                          onOfferForTile(id);
                        }}>
                        <Handshake size={15} aria-hidden="true" /> {pick({ en: 'Make Offer', vi: 'Đề nghị mua', ko: '매입 제안', zh: '出价收购' })}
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
