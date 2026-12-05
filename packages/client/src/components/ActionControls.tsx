import React from 'react';
import { BOARD_TILES, GREEN_FLEET_COST, LOOP_GROUPS_CONFIG, getTradeRestriction, type GameAction, type GameState } from '@one-monopoly/shared';
import { Building2, Check, Dices, DollarSign, Flag, Gavel, Handshake, Leaf, Ship, Ticket, X } from 'lucide-react';
import { DebtRescuePanel } from './DebtRescuePanel.js';
import { StormDecision } from './StormDecision.js';
import { CanalDecision } from './CanalDecision.js';
import { PropertyAuctionPanel } from './PropertyAuctionPanel.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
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
  const { t, lang, pick } = useI18n();
  const activePlayer = gameState.players[gameState.activePlayerIndex];
  const activePlayerName = localizeBotName(activePlayer.name, lang);
  const isMyTurn = activePlayer.id === myPlayerId;
  const purchasePending = React.useRef(false);
  const [isSubmittingPurchase, setIsSubmittingPurchase] = React.useState(false);
  const submitPurchase = (action: { type: 'BUY_PROPERTY' } | { type: 'SKIP_BUY' }) => {
    if (purchasePending.current) return;
    purchasePending.current = true;
    setIsSubmittingPurchase(true);
    const done = () => {
      purchasePending.current = false;
      setIsSubmittingPurchase(false);
    };
    onAction(action, done, done);
  };
  const currentTile = BOARD_TILES[activePlayer.position];
  const currentTileName = localizeTileName(currentTile.id, lang);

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
    const requesterName = requester ? localizeBotName(requester.name, lang) : '';
    const ownerName = owner ? localizeBotName(owner.name, lang) : '';
    const tileName = localizeTileName(charter.tileId, lang);

    if (isOwner) {
      return (
        <section className="chart-action-panel">
          <h3 className="chart-action-title">
            <Handshake size={18} aria-hidden="true" />
            <span>
              {pick({
                en: 'SLOT CHARTERING PROPOSAL: "AS ONE, WE CAN"',
                vi: 'ĐỀ NGHỊ CHIA SẺ CHỖ: "AS ONE, WE CAN"',
                ko: '선복 공유 제안: "AS ONE, WE CAN"',
                zh: '舱位共享提议：“AS ONE, WE CAN”',
              })}
            </span>
          </h3>
          <p className="chart-action-copy">
            {pick({
              en: <><strong>{requesterName}</strong> owns a Service Line and proposes Slot Chartering at <strong>{tileName}</strong>:<br />• Discounted toll: <strong>${charter.discountedRent}M</strong> (50% off).<br />• Next time another player lands here, you and {requesterName} split the toll 50/50.</>,
              vi: <><strong>{requesterName}</strong> sở hữu Tuyến Dịch Vụ và đề nghị kích hoạt Slot Chartering tại <strong>{tileName}</strong>:<br />• Cước sau khi giảm còn <strong>${charter.discountedRent}M</strong> (50% cước).<br />• Khi một người chơi khác ngoài hai bên ghé cảng lần tới, bạn và {requesterName} sẽ chia đôi tiền cước.</>,
              ko: <><strong>{requesterName}</strong>이(가) 서비스 노선을 보유 중이며 <strong>{tileName}</strong>에서 선복 공유를 제안했습니다:<br />• 할인 통행료: <strong>${charter.discountedRent}M</strong> (50% 할인).<br />• 다음으로 다른 플레이어가 입항할 때 수익을 {requesterName}와(과) 50:50 분배합니다.</>,
              zh: <><strong>{requesterName}</strong> 拥有服务航线，提议在 <strong>{tileName}</strong> 启动舱位共享：<br />• 折扣后通行费：<strong>${charter.discountedRent}M</strong>（5 折）。<br />• 下次其他玩家抵达该港时，你与 {requesterName} 平分通行费。</>,
            })}
          </p>
          <div className="chart-action-row">
            <button
              onClick={() => onAction({ type: 'RESPOND_SLOT_CHARTER', accept: true })}
              className="chart-button chart-button-primary"
            >
              <Check size={18} aria-hidden="true" />{' '}
              {pick({
                en: 'ACCEPT ALLIANCE (50/50)',
                vi: 'ĐỒNG Ý LIÊN MINH (50/50)',
                ko: '동맹 수락 (50/50)',
                zh: '同意联盟（50/50）',
              })}
            </button>
            <button
              onClick={() => onAction({ type: 'RESPOND_SLOT_CHARTER', accept: false })}
              className="chart-button"
            >
              {pick({
                en: 'DECLINE (CHARGE 100%)',
                vi: 'TỪ CHỐI (THU 100%)',
                ko: '거절 (100% 징수)',
                zh: '拒绝（收取 100%）',
              })}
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
            <span>
              {pick({
                en: '"AS ONE, WE CAN" PROPOSAL SENT',
                vi: 'ĐÃ GỬI ĐỀ NGHỊ "AS ONE, WE CAN"',
                ko: '"AS ONE, WE CAN" 제안 전송됨',
                zh: '已发送“AS ONE, WE CAN”提议',
              })}
            </span>
          </h3>
          <p className="chart-action-copy">
            {pick({
              en: <>Waiting for port owner <strong>{ownerName}</strong> to respond. If time expires, you pay the full ${charter.originalRent}M.</>,
              vi: <>Đang chờ chủ cảng <strong>{ownerName}</strong> phản hồi đề nghị chia sẻ chỗ. Nếu hết giờ, bạn trả đủ ${charter.originalRent}M.</>,
              ko: <>항만 소유자 <strong>{ownerName}</strong>의 응답을 기다리는 중입니다. 시간 초과 시 전액 ${charter.originalRent}M을 지불합니다.</>,
              zh: <>正在等待港主 <strong>{ownerName}</strong> 回复舱位共享提议。若超时将支付全额 ${charter.originalRent}M。</>,
            })}
          </p>
        </section>
      );
    }

    return (
      <div role="status" className="chart-action-panel chart-action-status">
        <Handshake size={18} aria-hidden="true" />
        <span>
          {pick({
            en: `Negotiating Slot Chartering between ${requesterName} and ${ownerName}...`,
            vi: `Đang thương lượng thỏa thuận Slot Chartering giữa ${requesterName} và ${ownerName}...`,
            ko: `${requesterName}와(과) ${ownerName} 간 선복 공유 협상 중...`,
            zh: `${requesterName} 与 ${ownerName} 正在协商舱位共享协议...`,
          })}
        </span>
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
          <span>{activePlayerName} {t('actions.decidingTakeover')}</span>
        </div>
      );
    }

    const offers = gameState.tradeOffers ?? [];
    const hasOffers = offers.some(offer => offer.sellerId === myPlayerId || offer.buyerId === myPlayerId);
    const canShop = myPlayerId && BOARD_TILES.some(tile => !getTradeRestriction(gameState, myPlayerId, tile.id));
    const shopButton = (hasOffers || canShop) && (
      <button className="chart-button chart-button-navy" type="button" onClick={onOpenTrades}>
        <Handshake aria-hidden="true" />
        {hasOffers
          ? pick({ en: 'View Trade Offers', vi: 'Xem đề nghị giao dịch', ko: '거래 제안 보기', zh: '查看交易报价' })
          : pick({ en: 'Browse Properties', vi: 'Tìm tài sản để mua', ko: '자산 둘러보기', zh: '浏览可购资产' })}
      </button>
    );
    if (debtPanel) return <>{debtPanel}{shopButton}</>;
    return (
      <div className="chart-action-panel">
        <p role="status" className="chart-waiting-turn"><Flag size={18} aria-hidden="true" />
          <span>
            {pick({
              en: <>Waiting for <strong>{activePlayerName}</strong> to take their turn...</>,
              vi: <>Đang chờ <strong>{activePlayerName}</strong> thực hiện lượt...</>,
              ko: <><strong>{activePlayerName}</strong>의 턴을 기다리는 중...</>,
              zh: <>正在等待 <strong>{activePlayerName}</strong> 进行回合...</>,
            })}
          </span>
        </p>
        {shopButton}
      </div>
    );
  }

  if (gameState.phase === 'AWAITING_TAKEOVER_DECISION' && gameState.pendingTakeover) {
    const takeover = gameState.pendingTakeover;
    const tile = BOARD_TILES[takeover.tileId];
    const tileName = localizeTileName(takeover.tileId, lang);
    const previousOwner = gameState.players.find((p) => p.id === takeover.ownerId);
    const previousOwnerName = previousOwner ? localizeBotName(previousOwner.name, lang) : pick({ en: 'Rival', vi: 'Đối thủ', ko: '상대', zh: '对手' });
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
              {t('property.owner')}: <strong>{previousOwnerName}</strong>
            </p>
          </div>
          <div className="chart-action-price text-[#E1007A]">${takeover.price}M</div>
        </div>

        <p className="text-xs text-gray-600 bg-pink-50 p-2 rounded-lg border border-pink-100 my-2">
          {t('actions.takeoverPrompt', { name: tileName, owner: previousOwnerName })}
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
      <section className="chart-action-panel chart-port-purchase" aria-busy={isSubmittingPurchase}>
        <div className="chart-action-offer">
          <div>
            <p className="chart-action-copy">
              {currentTile.type === 'PORT'
                ? pick({ en: 'Unowned port', vi: 'Cảng chưa có chủ', ko: '미소유 항만', zh: '无主港口' })
                : pick({ en: 'Unowned property', vi: 'Tài sản chưa có chủ', ko: '미소유 자산', zh: '无主资产' })}
            </p>
            <h3 className="chart-action-title">
              {currentTileName} ({currentTile.code})
            </h3>
          </div>
          <div className="chart-action-price">${price}M</div>
        </div>

        <p className="chart-action-copy">
          {gameState.settings?.auctionOnSkip === false
            ? pick({
                en: 'Click Skip to leave this port unowned.',
                vi: 'Bấm Bỏ qua để giữ cảng trống và tiếp tục lượt.',
                ko: '건너뛰기를 누르면 항만이 미소유 상태로 남습니다.',
                zh: '点击跳过以保持该港口无主并继续回合。',
              })
            : pick({
                en: 'If you skip, the property will go to public auction.',
                vi: 'Nếu bạn bỏ qua, tài sản sẽ được đưa ra đấu giá công khai.',
                ko: '건너뛰면 해당 자산이 공개 경매에 부쳐집니다.',
                zh: '若跳过，该资产将进入公开拍卖。',
              })}
        </p>
        <div className="chart-action-row">
          <button
            type="button"
            onClick={() => submitPurchase({ type: 'BUY_PROPERTY' })}
            disabled={!canAfford || isSubmittingPurchase}
            className="chart-button chart-button-primary"
          >
            <Check size={18} aria-hidden="true" /> {pick({ en: 'Buy Now', vi: 'Mua ngay', ko: '즉시 매입', zh: '立即购买' })}
          </button>
          <button
            type="button"
            onClick={() => submitPurchase({ type: 'SKIP_BUY' })}
            disabled={isSubmittingPurchase}
            className="chart-button"
          >
            {gameState.settings?.auctionOnSkip === false ? <X size={18} aria-hidden="true" /> : <Gavel size={18} aria-hidden="true" />}
            {' '}{pick({ en: 'Skip', vi: 'Bỏ qua', ko: '건너뛰기', zh: '跳过' })}
          </button>
        </div>
      </section>
    );
  }

  if (activePlayer.inHold && gameState.phase === 'WAIT_FOR_ROLL') {
    return (
      <section className="chart-action-panel">
        <h3 className="chart-action-title">
          {t('actions.inCustomsHold')} ({activePlayer.holdTurns}/3 {pick({ en: 'TURNS', vi: 'LƯỢT', ko: '턴', zh: '回合' })})
        </h3>

        <div className="chart-action-options">
          <button
            onClick={() => onAction({ type: 'ROLL_DICE' })}
            disabled={isRolling}
            className="chart-button chart-button-primary"
          >
            <Dices size={18} aria-hidden="true" />{' '}
            {pick({ en: 'ROLL DOUBLES TO ESCAPE', vi: 'TUNG ĐÔI ĐỂ THOÁT', ko: '더블 굴려 탈출', zh: '掷出双子脱困' })}
          </button>

          <button
            onClick={() => onAction({ type: 'PAY_HOLD_FINE' })}
            disabled={activePlayer.balance < 50}
            className="chart-button"
          >
            <DollarSign size={18} aria-hidden="true" />{' '}
            {pick({ en: 'PAY $50M FINE', vi: 'NỘP $50M PHÍ', ko: '벌금 $50M 납부', zh: '缴纳 $50M 罚款' })}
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
          <p className="chart-action-copy">
            {pick({ en: 'DOCKED PORT UPGRADE', vi: 'NÂNG CẤP TẠI CẢNG ĐANG ĐẬU', ko: '정박 항만 업그레이드', zh: '停靠港口升级' })}
          </p>
          <h3 className="chart-action-title">
            {currentTileName} ({pick({
              en: `Lv.${currentProp.containerLevel}/5`,
              vi: `Cấp ${currentProp.containerLevel}/5`,
              ko: `Lv.${currentProp.containerLevel}/5`,
              zh: `等级 ${currentProp.containerLevel}/5`,
            })})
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
            ? pick({
                en: `UPGRADE TO ONE INNOVATION (+$${buildCost}M)`,
                vi: `LÊN SIÊU TÀU ONE INNOVATION (+$${buildCost}M)`,
                ko: `ONE INNOVATION 초대형선 업그레이드 (+$${buildCost}M)`,
                zh: `升级为 ONE INNOVATION 巨轮 (+$${buildCost}M)`,
              })
            : pick({
                en: `BUILD CONTAINER LV.${currentProp.containerLevel + 1} (+$${buildCost}M)`,
                vi: `ĐẶT LÔ CONTAINER CẤP ${currentProp.containerLevel + 1} (+$${buildCost}M)`,
                ko: `컨테이너 Lv.${currentProp.containerLevel + 1} 증설 (+$${buildCost}M)`,
                zh: `加装 ${currentProp.containerLevel + 1} 级集装箱 (+$${buildCost}M)`,
              })}
        </button>
      ) : (
        !currentProp.hasGreenFleet && (
          <button
            onClick={() => onAction({ type: 'UPGRADE_GREEN_FLEET', tileId: activePlayer.position })}
            disabled={!canUpgradeDockedGreen}
            className="chart-button chart-button-primary chart-button-wide"
          >
            <Leaf size={18} aria-hidden="true" />{' '}
            {pick({
              en: `EQUIP GREEN FLEET BADGE (+$${GREEN_FLEET_COST}M)`,
              vi: `GẮN HUY HIỆU TÀU XANH (+$${GREEN_FLEET_COST}M)`,
              ko: `친환경 선대 배지 장착 (+$${GREEN_FLEET_COST}M)`,
              zh: `装备绿色船队徽章 (+$${GREEN_FLEET_COST}M)`,
            })}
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
          title={pick({ en: 'Roll Dice [Space]', vi: 'Lắc xúc xắc [Phím Space]', ko: '주사위 굴리기 [Space]', zh: '掷骰子 [Space]' })}
          className="chart-button chart-button-primary chart-button-wide"
        >
          <Dices size={18} aria-hidden="true" />
          <span>{isRolling ? t('actions.rolling') : t('actions.rollDice')}</span>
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
        title={pick({ en: 'End Turn [Space]', vi: 'Kết thúc lượt [Phím Space]', ko: '턴 종료 [Space]', zh: '结束回合 [Space]' })}
        className="chart-button chart-button-navy chart-button-wide"
      >
        <Flag size={18} aria-hidden="true" />
        <span>
          {isAutoEndingTurn
            ? pick({ en: 'ENDING TURN...', vi: 'TỰ CHUYỂN LƯỢT...', ko: '턴 자동 종료 중...', zh: '自动结束回合...' })
            : t('actions.endTurn')}
        </span>
        {!isAutoEndingTurn && <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-white/15 border border-white/25 leading-none">Space</kbd>}
      </button>
    </>
  );
};
