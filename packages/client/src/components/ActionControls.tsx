import React from 'react';
import { BOARD_TILES, GREEN_FLEET_COST, LOOP_GROUPS_CONFIG, getTradeRestriction, type GameAction, type GameState } from '@one-monopoly/shared';
import { Building2, Check, Dices, DollarSign, Flag, Gavel, Handshake, Leaf, Ship, Ticket, X } from 'lucide-react';
import { DebtRescuePanel } from './DebtRescuePanel.js';
import { StormDecision } from './StormDecision.js';
import { CanalDecision } from './CanalDecision.js';
import { PropertyAuctionPanel } from './PropertyAuctionPanel.js';
import { useI18n } from '../i18n/I18nContext.js';
import './chart-actions.css';

interface Props {
  gameState: GameState;
  myPlayerId: string | null;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
  onOpenTrades: () => void;
  isRolling: boolean;
  isPawnMoving?: boolean;
  isAutoEndingTurn?: boolean;
  onHighlightTile?: (tileId: number | null) => void;
}

export const ActionControls: React.FC<Props> = ({
  gameState,
  myPlayerId,
  onAction,
  onOpenTrades,
  isRolling,
  isPawnMoving = false,
  isAutoEndingTurn = false,
  onHighlightTile,
}) => {
  const { t, lang } = useI18n();
  const isVi = lang === 'vi';
  const activePlayer = gameState.players[gameState.activePlayerIndex];
  const isMyTurn = activePlayer.id === myPlayerId;
  const currentTile = BOARD_TILES[activePlayer.position];
  const currentTileName = (lang === 'vi' && currentTile.nameVi) ? currentTile.nameVi : currentTile.name;

  // Another captain's bid clock can already be running while the landing ship is moving.
  if (gameState.phase === 'AWAITING_AUCTION' && gameState.auction) {
    const auction = gameState.auction;
    return <PropertyAuctionPanel key={`${auction.id}-${auction.revision}`} auction={auction}
      players={gameState.players} myPlayerId={myPlayerId} onAction={onAction} />;
  }

  if (isRolling) {
    return (
      <div role="status" className="chart-action-panel chart-action-status">
        <Dices size={18} aria-hidden="true" />
        <span>{t('actions.rolling')}</span>
      </div>
    );
  }

  if (isPawnMoving) {
    return (
      <div role="status" className="chart-action-panel chart-action-status">
        <Ship size={18} aria-hidden="true" />
        <span>{t('actions.moving')}</span>
      </div>
    );
  }

  if (gameState.phase === 'AWAITING_STORM_DECISION') {
    return <StormDecision gameState={gameState} isMyTurn={isMyTurn} onAction={onAction} />;
  }

  if (gameState.phase === 'AWAITING_CANAL_CHOICE') {
    return (
      <CanalDecision
        gameState={gameState}
        isMyTurn={isMyTurn}
        onAction={onAction}
        onHighlightTile={onHighlightTile}
      />
    );
  }

  if (gameState.phase === 'AWAITING_SLOT_CHARTER_RESPONSE' && gameState.pendingSlotCharter) {
    const charter = gameState.pendingSlotCharter;
    const isOwner = myPlayerId === charter.ownerId;
    const isRequester = myPlayerId === charter.requesterId;
    const requester = gameState.players.find((p) => p.id === charter.requesterId);
    const owner = gameState.players.find((p) => p.id === charter.ownerId);
    const tile = BOARD_TILES[charter.tileId];

    if (isOwner) {
      return (
        <section className="chart-action-panel">
          <h3 className="chart-action-title">
            <Handshake size={18} aria-hidden="true" />
            <span>ĐỀ NGHỊ CHIA SẺ CHỖ: "AS ONE, WE CAN"</span>
          </h3>
          <p className="chart-action-copy">
            <strong>{requester?.name}</strong> sở hữu Tuyến Dịch Vụ và đề nghị kích hoạt Slot Chartering tại <strong>{tile.name}</strong>:
            <br />
            • Cước sau khi giảm còn <strong>${charter.discountedRent}M</strong> (50% cước).
            <br />
            • Khi một người chơi khác ngoài hai bên ghé cảng lần tới, bạn và {requester?.name} sẽ chia đôi tiền cước.
          </p>
          <div className="chart-action-row">
            <button
              onClick={() => onAction({ type: 'RESPOND_SLOT_CHARTER', accept: true })}
              className="chart-button chart-button-primary"
            >
              <Check size={18} aria-hidden="true" /> ĐỒNG Ý LIÊN MINH (50/50)
            </button>
            <button
              onClick={() => onAction({ type: 'RESPOND_SLOT_CHARTER', accept: false })}
              className="chart-button"
            >
              TỪ CHỐI (THU 100%)
            </button>
          </div>
        </section>
      );
    }

    if (isRequester) {
      return (
        <section role="status" className="chart-action-panel">
          <h3 className="chart-action-title">
            <Handshake size={18} aria-hidden="true" />
            <span>ĐÃ GỬI ĐỀ NGHỊ "AS ONE, WE CAN"</span>
          </h3>
          <p className="chart-action-copy">
            Đang chờ chủ cảng <strong>{owner?.name}</strong> phản hồi đề nghị chia sẻ chỗ. Nếu hết giờ, bạn trả đủ ${charter.originalRent}M.
          </p>
        </section>
      );
    }

    return (
      <div role="status" className="chart-action-panel chart-action-status">
        <Handshake size={18} aria-hidden="true" />
        <span>Đang thương lượng thỏa thuận Slot Chartering giữa {requester?.name} và {owner?.name}...</span>
      </div>
    );
  }

  const debt = gameState.phase === 'AWAITING_DEBT_RESOLUTION' && gameState.pendingDebt;
  const debtPanel = debt && (
    <DebtRescuePanel key={JSON.stringify([activePlayer.id, debt.creditorId, debt.tileId, debt.amount, debt.reason])}
      gameState={gameState} debt={debt} canAct={isMyTurn} onAction={onAction} />
  );
  if (isMyTurn && debtPanel) return debtPanel;

  if (!isMyTurn) {
    if (gameState.phase === 'AWAITING_TAKEOVER_DECISION') {
      return (
        <div role="status" className="chart-action-panel chart-action-status">
          <Building2 size={18} aria-hidden="true" />
          <span>{activePlayer.name} {t('actions.decidingTakeover')}</span>
        </div>
      );
    }

    const offers = gameState.tradeOffers ?? [];
    const hasOffers = offers.some(offer => offer.sellerId === myPlayerId || offer.buyerId === myPlayerId);
    const canShop = myPlayerId && BOARD_TILES.some(tile => !getTradeRestriction(gameState, myPlayerId, tile.id));
    const shopButton = (hasOffers || canShop) && (
      <button className="chart-button chart-button-navy" type="button" onClick={onOpenTrades}>
        <Handshake aria-hidden="true" />{hasOffers ? (isVi ? 'Xem đề nghị giao dịch' : 'View Trade Offers') : (isVi ? 'Tìm tài sản để mua' : 'Browse Properties')}
      </button>
    );
    if (debtPanel) return <>{debtPanel}{shopButton}</>;
    return (
      <div className="chart-action-panel">
        <p role="status" className="chart-waiting-turn"><Flag size={18} aria-hidden="true" />
          <span>{isVi ? <>Đang chờ <strong>{activePlayer.name}</strong> thực hiện lượt...</> : <>Waiting for <strong>{activePlayer.name}</strong> to take their turn...</>}</span></p>
        {shopButton}
      </div>
    );
  }

  if (gameState.phase === 'AWAITING_TAKEOVER_DECISION' && gameState.pendingTakeover) {
    const takeover = gameState.pendingTakeover;
    const tile = BOARD_TILES[takeover.tileId];
    const tileName = (lang === 'vi' && tile.nameVi) ? tile.nameVi : tile.name;
    const previousOwner = gameState.players.find((p) => p.id === takeover.ownerId);
    const canAfford = activePlayer.balance >= takeover.price;

    return (
      <section className="chart-action-panel">
        <div className="chart-action-offer">
          <div>
            <p className="chart-action-copy text-[#E1007A] font-bold">{t('actions.takeoverTitle')}</p>
            <h3 className="chart-action-title">
              {tileName} ({tile?.code})
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {t('property.owner')}: <strong>{previousOwner?.name || 'Rival'}</strong>
            </p>
          </div>
          <div className="chart-action-price text-[#E1007A]">${takeover.price}M</div>
        </div>

        <p className="text-xs text-gray-600 bg-pink-50 p-2 rounded-lg border border-pink-100 my-2">
          {t('actions.takeoverPrompt', { name: tileName, owner: previousOwner?.name || 'Rival' })}
        </p>

        <div className="chart-action-row">
          <button
            onClick={() => onAction({ type: 'TAKEOVER_PROPERTY', tileId: takeover.tileId })}
            disabled={!canAfford}
            className="chart-button chart-button-primary"
            style={{ backgroundColor: '#E1007A' }}
          >
            <Check size={18} aria-hidden="true" /> {t('actions.takeoverButton', { price: takeover.price })}
          </button>
          <button
            onClick={() => onAction({ type: 'SKIP_TAKEOVER' })}
            className="chart-button"
          >
            <X size={18} aria-hidden="true" /> {t('actions.skipTakeoverButton')}
          </button>
        </div>
      </section>
    );
  }

  if (gameState.phase === 'AWAITING_BUY_DECISION') {
    const price = currentTile.price || 0;
    const canAfford = activePlayer.balance >= price;

    return (
      <section className="chart-action-panel">
        <div className="chart-action-offer">
          <div>
            <p className="chart-action-copy">{isVi ? 'CƠ HỘI ĐẦU TƯ' : 'INVESTMENT OPPORTUNITY'}</p>
            <h3 className="chart-action-title">
              {currentTile.name} ({currentTile.code})
            </h3>
          </div>
          <div className="chart-action-price">${price}M</div>
        </div>

        <p className="chart-action-copy">
          {gameState.settings?.auctionOnSkip === false
            ? (isVi ? 'Bấm Bỏ qua để giữ cảng trống và tiếp tục lượt.' : 'Click Skip to leave this port unowned.')
            : (isVi ? 'Nếu bạn bỏ qua, tài sản sẽ được đưa ra đấu giá công khai.' : 'If you skip, the property will go to public auction.')}
        </p>
        <div className="chart-action-row">
          <button
            type="button"
            onClick={() => onAction({ type: 'BUY_PROPERTY' })}
            disabled={!canAfford}
            className="chart-button chart-button-primary"
          >
            <Check size={18} aria-hidden="true" /> {isVi ? 'Mua ngay' : 'Buy Now'}
          </button>
          <button
            type="button"
            onClick={() => onAction({ type: 'SKIP_BUY' })}
            className="chart-button"
          >
            {gameState.settings?.auctionOnSkip === false ? <X size={18} aria-hidden="true" /> : <Gavel size={18} aria-hidden="true" />}
            {' '}{isVi ? 'Bỏ qua' : 'Skip'}
          </button>
        </div>
      </section>
    );
  }

  if (activePlayer.inHold && gameState.phase === 'WAIT_FOR_ROLL') {
    return (
      <section className="chart-action-panel">
        <h3 className="chart-action-title">
          {t('actions.inCustomsHold')} ({activePlayer.holdTurns}/3 {lang === 'vi' ? 'LƯỢT' : 'TURNS'})
        </h3>

        <div className="chart-action-options">
          <button
            onClick={() => onAction({ type: 'ROLL_DICE' })}
            disabled={isRolling}
            className="chart-button chart-button-primary"
          >
            <Dices size={18} aria-hidden="true" /> {lang === 'vi' ? 'TUNG ĐÔI ĐỂ THOÁT' : 'ROLL DOUBLES TO ESCAPE'}
          </button>

          <button
            onClick={() => onAction({ type: 'PAY_HOLD_FINE' })}
            disabled={activePlayer.balance < 50}
            className="chart-button"
          >
            <DollarSign size={18} aria-hidden="true" /> {lang === 'vi' ? 'NỘP $50M PHÍ' : 'PAY $50M FINE'}
          </button>

          <button
            onClick={() => onAction({ type: 'USE_CLEARANCE_PASS' })}
            disabled={activePlayer.customsClearancePasses <= 0}
            className="chart-button"
          >
            <Ticket size={18} aria-hidden="true" /> {t('actions.useCustomsPass')}
          </button>
        </div>
      </section>
    );
  }

  const currentProp = gameState.properties[activePlayer.position];
  const isDockedAtMyPort =
    Boolean(gameState.canUpgradeCurrentPort) &&
    currentTile.type === 'PORT' &&
    currentProp?.ownerId === myPlayerId &&
    !currentProp.isMortgaged;
  const buildCost =
    currentTile.buildCost ||
    (currentTile.group ? LOOP_GROUPS_CONFIG[currentTile.group]?.buildCost : undefined) ||
    50;
  const canBuildDockedContainer =
    isDockedAtMyPort &&
    currentProp.containerLevel < 5 &&
    activePlayer.balance >= buildCost;
  const canUpgradeDockedGreen =
    isDockedAtMyPort &&
    currentProp.containerLevel === 5 &&
    !currentProp.hasGreenFleet &&
    activePlayer.balance >= GREEN_FLEET_COST;
  const showDockedUpgradePanel =
    isDockedAtMyPort &&
    (currentProp.containerLevel < 5 || !currentProp.hasGreenFleet);

  const dockedUpgradeControls = showDockedUpgradePanel ? (
    <section className="chart-action-panel">
      <div className="chart-action-offer">
        <div>
          <p className="chart-action-copy">NÂNG CẤP TẠI CẢNG ĐANG ĐẬU</p>
          <h3 className="chart-action-title">
            {currentTile.name} (Cấp {currentProp.containerLevel}/5)
          </h3>
        </div>
        <div className="chart-action-price">
          ${currentProp.containerLevel < 5 ? buildCost : GREEN_FLEET_COST}M
        </div>
      </div>

      {currentProp.containerLevel < 5 ? (
        <button
          onClick={() => onAction({ type: 'BUILD_CONTAINER', tileId: activePlayer.position })}
          disabled={!canBuildDockedContainer}
          className="chart-button chart-button-primary chart-button-wide"
        >
          <Building2 size={18} aria-hidden="true" />{' '}
          {currentProp.containerLevel === 4
            ? `LÊN SIÊU TÀU ONE INNOVATION (+$${buildCost}M)`
            : `ĐẶT LÔ CONTAINER CẤP ${currentProp.containerLevel + 1} (+$${buildCost}M)`}
        </button>
      ) : (
        !currentProp.hasGreenFleet && (
          <button
            onClick={() => onAction({ type: 'UPGRADE_GREEN_FLEET', tileId: activePlayer.position })}
            disabled={!canUpgradeDockedGreen}
            className="chart-button chart-button-primary chart-button-wide"
          >
            <Leaf size={18} aria-hidden="true" /> GẮN HUY HIỆU TÀU XANH (+${GREEN_FLEET_COST}M)
          </button>
        )
      )}
    </section>
  ) : null;

  if (gameState.phase === 'WAIT_FOR_ROLL') {
    return (
      <>
        {dockedUpgradeControls}
        <button
          onClick={() => onAction({ type: 'ROLL_DICE' })}
          disabled={isRolling}
          title={isVi ? 'Lắc xúc xắc [Phím Space]' : 'Roll Dice [Space]'}
          className="chart-button chart-button-primary chart-button-wide"
        >
          <Dices size={18} aria-hidden="true" />
          <span>{isRolling ? (isVi ? 'ĐANG LẮC XÚC XẮC...' : 'ROLLING DICE...') : (isVi ? 'LẮC XÚC XẮC!' : 'ROLL DICE!')}</span>
          {!isRolling && <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-white/20 border border-white/30 leading-none">Space</kbd>}
        </button>
      </>
    );
  }

  return (
    <>
      {dockedUpgradeControls}
      <button
        onClick={() => onAction({ type: 'END_TURN' })}
        title={isVi ? 'Kết thúc lượt [Phím Space]' : 'End Turn [Space]'}
        className="chart-button chart-button-navy chart-button-wide"
      >
        <Flag size={18} aria-hidden="true" />
        <span>
          {isAutoEndingTurn
            ? (isVi ? 'TỰ CHUYỂN LƯỢT...' : 'ENDING TURN...')
            : (isVi ? 'KẾT THÚC LƯỢT' : 'END TURN')}
        </span>
        {!isAutoEndingTurn && <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-white/15 border border-white/25 leading-none">Space</kbd>}
      </button>
    </>
  );
};
