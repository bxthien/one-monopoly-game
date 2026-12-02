import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, X } from 'lucide-react';
import {
  BOARD_TILES, INFRA_TILES, LOOP_GROUPS_CONFIG, SERVICE_LINES, canSettleTrade, getBotAskingPrice, getTradeRestriction,
  type GameAction, type GameState, type TradeOffer,
} from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizePlayerName } from './PlayerSidebar.js';
import './trade-desk.css';

interface Props {
  gameState: GameState;
  myPlayerId: string;
  initialTileId: number | null;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
  onClose: () => void;
}

type TradeAction = Extract<GameAction, { type: 'OFFER_TRADE' | 'RESPOND_TRADE' | 'CANCEL_TRADE' }>;
const noOffers: TradeOffer[] = [];
const serviceGroup = { name: 'Tuyến dịch vụ', color: '#346765', tileIds: SERVICE_LINES };
const infrastructureGroup = { name: 'Hạ tầng số', color: '#6f7888', tileIds: INFRA_TILES };
const money = (amount: number) => `$${amount.toLocaleString('en-US')}M`;

const boardPrompts: Record<GameState['phase'], string> = {
  AWAITING_SAIL: 'Đến lượt bạn điều tàu.',
  WAIT_FOR_ROLL: 'Đến lượt bạn gieo xúc xắc.',
  AWAITING_BUY_DECISION: 'Đến lượt bạn quyết định mua tài sản.',
  AWAITING_AUCTION: 'Đến lượt bạn trả giá.',
  AWAITING_STORM_DECISION: 'Đến lượt bạn chọn cách vượt bão.',
  AWAITING_SLOT_CHARTER_RESPONSE: 'Bạn có đề nghị chia sẻ chỗ cần trả lời.',
  AWAITING_DEBT_RESOLUTION: 'Đến lượt bạn xử lý khoản nợ.',
  AWAITING_CANAL_CHOICE: 'Đến lượt bạn chọn cách qua kênh đào.',
  AWAITING_TAKEOVER_DECISION: 'Đến lượt bạn quyết định thâu tóm cảng.',
  END_OF_TURN: 'Bạn có thể kết thúc lượt trên bàn cờ.',
};

function myBoardDecision(state: GameState, playerId: string) {
  if (!state.gameStarted || state.winnerId) return null;
  let actorId: string | undefined = state.players[state.activePlayerIndex]?.id;
  if (state.phase === 'AWAITING_AUCTION') actorId = state.auction?.bidderId;
  if (state.phase === 'AWAITING_SLOT_CHARTER_RESPONSE') actorId = state.pendingSlotCharter?.ownerId;
  return actorId === playerId ? state.phase : null;
}

function rivalProperties(state: GameState, buyerId: string) {
  return BOARD_TILES.flatMap((tile) => {
    const owner = state.properties[tile.id]?.ownerId;
    if (!owner || owner === buyerId || tile.price === undefined) return [];
    const seller = state.players.find((player) => player.id === owner && !player.isBankrupt);
    if (!seller) return [];
    const group = tile.group ? LOOP_GROUPS_CONFIG[tile.group] : tile.type === 'SERVICE_LINE' ? serviceGroup : infrastructureGroup;
    const owned = group.tileIds.filter((id) => state.properties[id]?.ownerId === buyerId).length;
    return [{
      tile, price: tile.price, seller, group, owned, completes: owned + 1 === group.tileIds.length,
      restriction: getTradeRestriction(state, buyerId, tile.id),
    }];
  }).sort((a, b) => Number(!!a.restriction) - Number(!!b.restriction)
    || Number(b.completes && !!b.tile.group) - Number(a.completes && !!a.tile.group)
    || b.owned / b.group.tileIds.length - a.owned / a.group.tileIds.length || a.tile.id - b.tile.id);
}

function CashOffer({ balance, listPrice, askingPrice, disabled, isVi, send }: {
  balance: number; listPrice: number; askingPrice: number | null; disabled: boolean; isVi: boolean; send: (price: number) => void;
}) {
  const id = useId();
  const [amount, setAmount] = useState(String(Math.min(listPrice, balance) || ''));
  const price = Number(amount);
  const valid = Number.isSafeInteger(price) && price > 0 && price <= balance;
  return (
    <form className="trade-price-form" onSubmit={(event) => {
      event.preventDefault();
      if (valid && !disabled) send(price);
    }}>
      <div className="trade-price-label">
        <label htmlFor={id}>{isVi ? 'Giá đề nghị (triệu USD)' : 'Offer Price ($M)'}</label>
        {askingPrice !== null && (
          <button type="button" className="trade-fill-quote" disabled={disabled}
            onClick={() => setAmount(String(askingPrice))}>{isVi ? 'Điền giá AI' : 'Match AI Price'}</button>
        )}
      </div>
      <div className="trade-price-entry">
        <input id={id} type="number" inputMode="numeric" min="1" step="1" max={balance} required
          value={amount} onChange={event => setAmount(event.target.value)} disabled={disabled}
          aria-describedby={`${id}-balance`} />
        <button type="submit" className="chart-button chart-button-primary" disabled={!valid || disabled}>{isVi ? 'Gửi đề nghị' : 'Send Offer'}</button>
      </div>
      <small id={`${id}-balance`}>{isVi ? 'Số dư của bạn ' : 'Your balance '}<strong>{money(balance)}</strong>
        {price > balance && Number.isSafeInteger(price) && <>{isVi ? ` · Cần thêm ${money(price - balance)} để gửi.` : ` · Need ${money(price - balance)} more.`}</>}
      </small>
    </form>
  );
}

export function TradeDesk({ gameState, myPlayerId, initialTileId, onAction, onClose }: Props) {
  const titleId = useId();
  const selectId = useId();
  const offers = gameState.tradeOffers ?? noOffers;
  const incoming = offers.filter(offer => offer.sellerId === myPlayerId);
  const outgoing = offers.find(offer => offer.buyerId === myPlayerId);
  const offerCount = incoming.length + Number(!!outgoing);
  const buyer = gameState.players.find(player => player.id === myPlayerId);
  const options = rivalProperties(gameState, myPlayerId);
  const [mode, setMode] = useState<'browse' | 'offers'>(initialTileId === null && offerCount ? 'offers' : 'browse');
  const [choice, setChoice] = useState<number | null>(initialTileId ?? options[0]?.tile.id ?? null);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selected = options.find(option => option.tile.id === (choice ?? options[0]?.tile.id));

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuOpen]);
  const askingPrice = selected?.seller.id.startsWith('ai-')
    ? getBotAskingPrice(gameState, selected.seller.id, selected.tile.id) : null;
  const [notice, setNotice] = useState('');
  const previousOffers = useRef(offers);
  const inFlight = useRef<TradeAction | null>(null);
  const [pending, setPending] = useState(false);
  const decision = myBoardDecision(gameState, myPlayerId);
  const openingDecision = useRef(decision);
  const [decisionChanged, setDecisionChanged] = useState(false);
  useEffect(() => {
    if (decision !== openingDecision.current) setDecisionChanged(true);
  }, [decision]);

  useEffect(() => {
    const previous = previousOffers.current;
    previousOffers.current = offers;
    const added = offers.filter(offer => !previous.some(old => old.id === offer.id));
    const sent = added.find(offer => offer.buyerId === myPlayerId);
    const received = added.find(offer => offer.sellerId === myPlayerId);
    const removed = previous.filter(offer => (offer.buyerId === myPlayerId || offer.sellerId === myPlayerId)
      && !offers.some(current => current.id === offer.id));
    const closed = removed.find(offer => gameState.properties[offer.tileId]?.ownerId === offer.buyerId) ?? removed[0];
    if (sent) {
      setNotice(`Đã gửi đề nghị mua ${BOARD_TILES[sent.tileId].name}.`);
      setMode('offers');
    } else if (closed) {
      const name = BOARD_TILES[closed.tileId].name;
      const settled = gameState.properties[closed.tileId]?.ownerId === closed.buyerId;
      if (settled) {
        setNotice(`Bạn đã ${closed.buyerId === myPlayerId ? 'mua' : 'bán'} ${name} với giá ${money(closed.price)}.`);
      } else {
        const currentAsk = closed.buyerId === myPlayerId && closed.sellerId.startsWith('ai-')
          && !getTradeRestriction(gameState, myPlayerId, closed.tileId)
          ? getBotAskingPrice(gameState, closed.sellerId, closed.tileId) : null;
        setNotice(currentAsk !== null && closed.price < currentAsk
          ? `Đề nghị ${money(closed.price)} mua ${name} đã đóng. Giá AI hiện tại là ${money(currentAsk)}.`
          : `Đề nghị mua ${name} đã đóng.`);
      }
    } else if (received) {
      setNotice(`Bạn có đề nghị mới cho ${BOARD_TILES[received.tileId].name}.`);
    }
  }, [offers, myPlayerId, gameState]);

  function send(action: TradeAction) {
    if (inFlight.current) return;
    inFlight.current = action;
    setPending(true);
    const finish = () => {
      if (inFlight.current !== action) return;
      inFlight.current = null;
      setPending(false);
    };
    onAction(action, () => {
      finish();
      setNotice('Giao dịch chưa được xác nhận. Kiểm tra lại đề nghị và thử lại.');
    }, finish);
  }

  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const settlementOpen = canSettleTrade(gameState);
  const playerName = (id: string) => gameState.players.find(player => player.id === id)?.name;
  return (
    <BoardDialog labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet trade-desk">
        <button type="button" className="chart-dialog-close" aria-label={isVi ? 'Đóng giao dịch tài sản' : 'Close Asset Trading'} onClick={onClose}><X aria-hidden="true" /></button>
        <header className="trade-desk-heading">
          <ArrowLeftRight size={22} aria-hidden="true" />
          <h2 id={titleId} className="chart-dialog-title">{isVi ? 'Giao dịch tài sản' : 'Asset Trading'}</h2>
        </header>
        <div className="trade-desk-nav" role="group" aria-label={isVi ? 'Nội dung giao dịch' : 'Trading tabs'}>
          <button type="button" aria-pressed={mode === 'browse'} onClick={() => setMode('browse')}>{isVi ? 'Tìm mua' : 'Browse Assets'}</button>
          <button type="button" aria-pressed={mode === 'offers'} onClick={() => setMode('offers')}>{isVi ? 'Đề nghị' : 'Offers'} <span>{offerCount}</span></button>
        </div>
        {decisionChanged && decision && (
          <div className="trade-board-prompt">
            <p role="status">{boardPrompts[decision]}</p>
            <button type="button" className="chart-button chart-button-navy" onClick={onClose}>{isVi ? 'Về bàn cờ' : 'Back to Board'}</button>
          </div>
        )}
        <div className="trade-desk-notice" role="status">{notice}</div>
        {!settlementOpen && (mode === 'browse' || incoming.length > 0) && (
          <p className="trade-desk-guidance">{isVi ? 'Đề nghị có thể được chấp nhận sau khi đấu giá hoặc quyết định đang chờ trên bàn cờ kết thúc.' : 'Offers can be accepted once the pending auction or board decision completes.'}</p>
        )}
        <section className="trade-desk-browse" hidden={mode !== 'browse'}>
          {options.length === 0 ? (
            <p className="chart-dialog-copy">{isVi ? 'Chưa có tài sản nào của người chơi khác để hỏi mua.' : 'No rival properties available to bid on yet.'}</p>
          ) : (
            <>
              <div ref={dropdownRef} className="relative flex flex-col gap-1.5 mb-2">
                <span id={selectId} className="text-xs font-bold text-[#385862]">
                  {isVi ? 'Tài sản muốn mua' : 'Select Asset to Buy'}
                </span>
                <button
                  type="button"
                  data-testid="trade-asset-trigger"
                  aria-labelledby={selectId}
                  aria-haspopup="listbox"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white border-2 border-[#103c4d]/25 hover:border-[#e1007a] focus-visible:border-[#e1007a] transition-colors text-left shadow-xs"
                >
                  {selected ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-1.5 py-0.5 rounded font-mono text-[11px] font-extrabold text-white shrink-0"
                        style={{ backgroundColor: selected.group.color }}
                      >
                        #{selected.tile.id + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#103c4d] truncate">
                          {(isVi && selected.tile.nameVi) ? selected.tile.nameVi : selected.tile.name}
                        </div>
                        <div className="text-[10.5px] font-semibold text-[#557078] flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#103c4d]">{selected.tile.code}</span>
                          <span>·</span>
                          <span>{localizePlayerName(selected.seller.name, isVi)}</span>
                          {selected.restriction ? (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                              {isVi ? 'Tạm khóa' : 'Locked'}
                            </span>
                          ) : selected.completes && selected.tile.group ? (
                            <span className="px-1.5 py-0.2 rounded bg-pink-100 text-[#be165e] text-[9.5px] font-bold">
                              ★ {isVi ? 'Hoàn thành tuyến' : 'Completes set'}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500">
                      {isVi ? 'Chọn tài sản khác' : 'Choose another asset'}
                    </span>
                  )}
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`text-[#103c4d] shrink-0 transition-transform duration-150 ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {menuOpen && (
                  <div
                    role="listbox"
                    data-testid="trade-asset-menu"
                    className="absolute left-0 right-0 top-full mt-1 z-50 rounded-lg bg-white border border-[#b5bda9] shadow-xl max-h-56 overflow-y-auto p-1 space-y-0.5"
                  >
                    {options.map((option) => {
                      const active = option.tile.id === selected?.tile.id;
                      const displayName = (isVi && option.tile.nameVi) ? option.tile.nameVi : option.tile.name;
                      return (
                        <button
                          key={option.tile.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setChoice(option.tile.id);
                            setMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left transition-colors ${
                            active
                              ? 'bg-[#103c4d] text-white'
                              : 'hover:bg-[#f0f2e9] text-[#103c4d]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="px-1.5 py-0.5 rounded font-mono text-[10px] font-extrabold text-white shrink-0"
                              style={{ backgroundColor: active ? '#e1007a' : option.group.color }}
                            >
                              #{option.tile.id + 1}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-bold truncate">{displayName}</span>
                              <span className={`block text-[10px] truncate ${active ? 'text-[#bae6fd]' : 'text-[#557078]'}`}>
                                {localizePlayerName(option.seller.name, isVi)}
                                {option.restriction
                                  ? (isVi ? ' · Tạm khóa' : ' · Locked')
                                  : option.completes && option.tile.group
                                  ? (isVi ? ' · ★ Hoàn thành tuyến' : ' · ★ Completes set')
                                  : ''}
                              </span>
                            </span>
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold shrink-0 ${
                              active ? 'text-[#fde047]' : 'text-[#557078]'
                            }`}
                          >
                            {option.tile.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {selected ? (
                <>
                  <div className="trade-asset-card">
                    <div className="trade-route">
                      <i aria-hidden="true" style={{ background: selected.group.color }} />
                      <strong>{selected.group.name}</strong>
                      <span>{isVi ? `Bạn có ${selected.owned}/${selected.group.tileIds.length}` : `You own ${selected.owned}/${selected.group.tileIds.length}`}</span>
                    </div>
                    {selected.completes && (
                      <p>
                        {selected.tile.group
                          ? (isVi ? 'Mua tài sản này để hoàn thành tuyến.' : 'Buying this asset completes the route set.')
                          : (isVi ? 'Mua tài sản này để sở hữu trọn bộ.' : 'Buying this asset completes the full set.')}
                      </p>
                    )}
                    <dl className="trade-facts">
                      <div><dt>{isVi ? 'Chủ sở hữu' : 'Owner'}</dt><dd>{localizePlayerName(selected.seller.name, isVi)}</dd></div>
                      <div><dt>{isVi ? 'Giá niêm yết' : 'List Price'}</dt><dd>{money(selected.price)}</dd></div>
                    </dl>
                    {askingPrice !== null && (
                      <div className="trade-bot-quote">
                        <p>{isVi ? 'Giá AI yêu cầu ' : 'AI Asking Price '}<strong>{money(askingPrice)}</strong></p>
                        <small>{isVi ? 'AI chỉ bán từ mức này. Giá tăng khi AI có nhiều tài sản cùng nhóm.' : 'AI will only accept offers at or above this price.'}</small>
                      </div>
                    )}
                  </div>
                  {outgoing ? (
                    <div className="trade-desk-guidance">
                      <p>{isVi ? 'Bạn đang chờ phản hồi. Rút đề nghị hiện tại để hỏi mua tài sản khác.' : 'You have a pending offer. Withdraw it before making a new offer.'}</p>
                      <button type="button" className="chart-button" onClick={() => setMode('offers')}>{isVi ? 'Xem đề nghị đã gửi' : 'View Sent Offer'}</button>
                    </div>
                  ) : selected.restriction ? (
                    <p className="trade-desk-guidance">{selected.restriction}</p>
                  ) : buyer && (
                    <CashOffer key={`${selected.tile.id}-${selected.seller.id}`} balance={buyer.balance} listPrice={selected.price} askingPrice={askingPrice}
                      disabled={pending} isVi={isVi} send={price => send({ type: 'OFFER_TRADE', tileId: selected.tile.id, sellerId: selected.seller.id, price })} />
                  )}
                </>
              ) : <p className="chart-dialog-copy">{isVi ? 'Tài sản vừa đổi chủ. Chọn tài sản khác để tiếp tục.' : 'This asset changed hands. Select another asset to continue.'}</p>}
            </>
          )}
        </section>
        <div className="trade-desk-offers" hidden={mode !== 'offers'}>
          {incoming.length > 0 && (
            <section className="trade-desk-incoming">
              <h3>{isVi ? 'Đề nghị nhận được' : 'Incoming Offers'}</h3>
              {incoming.map(offer => {
                const bidder = gameState.players.find(player => player.id === offer.buyerId);
                const canAccept = settlementOpen && !!bidder && bidder.balance >= offer.price
                  && !getTradeRestriction(gameState, offer.buyerId, offer.tileId);
                return (
                  <article key={offer.id} className="trade-offer-card">
                    <div><strong>#{offer.tileId + 1} · {BOARD_TILES[offer.tileId].code} · {BOARD_TILES[offer.tileId].name}</strong><b>{money(offer.price)}</b></div>
                    <p>{localizePlayerName(bidder?.name ?? '', isVi)} {isVi ? 'hỏi mua · Giá niêm yết ' : 'offered · List price '}{money(BOARD_TILES[offer.tileId].price!)}</p>
                    <div className="chart-action-row">
                      <button type="button" className="chart-button chart-button-primary" disabled={pending || !canAccept}
                        onClick={() => send({ type: 'RESPOND_TRADE', offerId: offer.id, accept: true })}>{isVi ? 'Chấp nhận' : 'Accept'}</button>
                      <button type="button" className="chart-button" disabled={pending}
                        onClick={() => send({ type: 'RESPOND_TRADE', offerId: offer.id, accept: false })}>{isVi ? 'Từ chối' : 'Decline'}</button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
          {outgoing && (
            <section className="trade-desk-outgoing">
              <h3>{isVi ? 'Đề nghị đã gửi' : 'Sent Offer'}</h3>
              <article className="trade-offer-card">
                <div><strong>#{outgoing.tileId + 1} · {BOARD_TILES[outgoing.tileId].code} · {BOARD_TILES[outgoing.tileId].name}</strong><b>{money(outgoing.price)}</b></div>
                <p>{isVi ? `Đang chờ ${playerName(outgoing.sellerId)} phản hồi.` : `Awaiting response from ${localizePlayerName(playerName(outgoing.sellerId) ?? '', isVi)}.`}</p>
                <button type="button" className="chart-button" disabled={pending}
                  onClick={() => send({ type: 'CANCEL_TRADE', offerId: outgoing.id })}>{isVi ? 'Rút đề nghị' : 'Withdraw Offer'}</button>
              </article>
            </section>
          )}
          {!offerCount && (
            <div className="trade-desk-empty">
              <p className="chart-dialog-copy">{isVi ? 'Bạn chưa có đề nghị nào đang chờ.' : 'You have no pending trade offers.'}</p>
              <button type="button" className="chart-button" onClick={() => setMode('browse')}>{isVi ? 'Tìm tài sản để mua' : 'Browse Assets'}</button>
            </div>
          )}
        </div>
      </div>
    </BoardDialog>
  );
}
