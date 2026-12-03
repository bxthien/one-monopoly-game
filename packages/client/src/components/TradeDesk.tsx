import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, X } from 'lucide-react';
import {
  BOARD_TILES, INFRA_TILES, LOOP_GROUPS_CONFIG, SERVICE_LINES, canSettleTrade, getBotAskingPrice, getTradeRestriction,
  type GameAction, type GameState, type TradeOffer,
} from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName, localizeGroupName, localizeTileName, localizeTradeRestriction } from '../i18n/helpers.js';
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
const money = (amount: number) => `$${amount.toLocaleString('en-US')}M`;

function boardPromptText(phase: GameState['phase'], lang: Language): string {
  const map: Record<GameState['phase'], Record<Language, string>> = {
    AWAITING_SAIL: { en: 'Your turn to sail.', vi: 'Đến lượt bạn điều tàu.', ko: '출항 차례입니다.', zh: '轮到你调度船只。' },
    WAIT_FOR_ROLL: { en: 'Your turn to roll dice.', vi: 'Đến lượt bạn gieo xúc xắc.', ko: '주사위를 굴릴 차례입니다.', zh: '轮到你掷骰子。' },
    AWAITING_BUY_DECISION: { en: 'Your turn to decide on buying a property.', vi: 'Đến lượt bạn quyết định mua tài sản.', ko: '자산 매입을 결정할 차례입니다.', zh: '轮到你决定是否购置资产。' },
    AWAITING_AUCTION: { en: 'Your turn to bid.', vi: 'Đến lượt bạn trả giá.', ko: '입찰 차례입니다.', zh: '轮到你竞价。' },
    AWAITING_STORM_DECISION: { en: 'Your turn to weather the storm.', vi: 'Đến lượt bạn chọn cách vượt bão.', ko: '폭풍 대응을 선택할 차례입니다.', zh: '轮到你选择应对风暴。' },
    AWAITING_SLOT_CHARTER_RESPONSE: { en: 'You have a Slot Chartering proposal to answer.', vi: 'Bạn có đề nghị chia sẻ chỗ cần trả lời.', ko: '응답해야 할 선복 공유 제안이 있습니다.', zh: '你有一项舱位共享提议待回复。' },
    AWAITING_DEBT_RESOLUTION: { en: 'Your turn to settle a debt.', vi: 'Đến lượt bạn xử lý khoản nợ.', ko: '부채를 정산할 차례입니다.', zh: '轮到你处理债务。' },
    AWAITING_CANAL_CHOICE: { en: 'Your turn to choose canal transit.', vi: 'Đến lượt bạn chọn cách qua kênh đào.', ko: '운하 통항을 선택할 차례입니다.', zh: '轮到你选择运河过境方式。' },
    AWAITING_TAKEOVER_DECISION: { en: 'Your turn to decide on port takeover.', vi: 'Đến lượt bạn quyết định thâu tóm cảng.', ko: '항만 인수를 결정할 차례입니다.', zh: '轮到你决定是否收购港口。' },
    END_OF_TURN: { en: 'You can end your turn on the board.', vi: 'Bạn có thể kết thúc lượt trên bàn cờ.', ko: '보드에서 턴을 종료할 수 있습니다.', zh: '你可以在棋盘上结束回合。' },
  };
  return pickText(lang, map[phase]);
}

function myBoardDecision(state: GameState, playerId: string) {
  if (!state.gameStarted || state.winnerId) return null;
  let actorId: string | undefined = state.players[state.activePlayerIndex]?.id;
  if (state.phase === 'AWAITING_AUCTION') actorId = state.auction?.bidderId;
  if (state.phase === 'AWAITING_SLOT_CHARTER_RESPONSE') actorId = state.pendingSlotCharter?.ownerId;
  return actorId === playerId ? state.phase : null;
}

function rivalProperties(state: GameState, buyerId: string, lang: Language) {
  const serviceGroup = {
    name: pickText(lang, { en: 'Service Lines', vi: 'Tuyến dịch vụ', ko: '서비스 노선', zh: '服务航线' }),
    color: '#346765',
    tileIds: SERVICE_LINES,
  };
  const infrastructureGroup = {
    name: pickText(lang, { en: 'Digital Infrastructure', vi: 'Hạ tầng số', ko: '디지털 인프라', zh: '数字基础设施' }),
    color: '#6f7888',
    tileIds: INFRA_TILES,
  };
  return BOARD_TILES.flatMap((tile) => {
    const owner = state.properties[tile.id]?.ownerId;
    if (!owner || owner === buyerId || tile.price === undefined) return [];
    const seller = state.players.find((player) => player.id === owner && !player.isBankrupt);
    if (!seller) return [];
    const group = tile.group
      ? { ...LOOP_GROUPS_CONFIG[tile.group], name: localizeGroupName(tile.group, lang) }
      : tile.type === 'SERVICE_LINE'
        ? serviceGroup
        : infrastructureGroup;
    const owned = group.tileIds.filter((id) => state.properties[id]?.ownerId === buyerId).length;
    return [{
      tile, price: tile.price, seller, group, owned, completes: owned + 1 === group.tileIds.length,
      restriction: getTradeRestriction(state, buyerId, tile.id),
    }];
  }).sort((a, b) => Number(!!a.restriction) - Number(!!b.restriction)
    || Number(b.completes && !!b.tile.group) - Number(a.completes && !!a.tile.group)
    || b.owned / b.group.tileIds.length - a.owned / a.group.tileIds.length || a.tile.id - b.tile.id);
}

function CashOffer({ balance, listPrice, askingPrice, disabled, lang, send }: {
  balance: number; listPrice: number; askingPrice: number | null; disabled: boolean; lang: Language; send: (price: number) => void;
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
        <label htmlFor={id}>{pickText(lang, { en: 'Offer Price ($M)', vi: 'Giá đề nghị (triệu USD)', ko: '제안 가격 ($M)', zh: '报价金额 ($M)' })}</label>
        {askingPrice !== null && (
          <button type="button" className="trade-fill-quote" disabled={disabled}
            onClick={() => setAmount(String(askingPrice))}>
            {pickText(lang, { en: 'Match AI Price', vi: 'Điền giá AI', ko: 'AI 희망가 입력', zh: '填入 AI 报价' })}
          </button>
        )}
      </div>
      <div className="trade-price-entry">
        <input id={id} type="number" inputMode="numeric" min="1" step="1" max={balance} required
          value={amount} onChange={event => setAmount(event.target.value)} disabled={disabled}
          aria-describedby={`${id}-balance`} />
        <button type="submit" className="chart-button chart-button-primary" disabled={!valid || disabled}>
          {pickText(lang, { en: 'Send Offer', vi: 'Gửi đề nghị', ko: '제안 보내기', zh: '发送报价' })}
        </button>
      </div>
      <small id={`${id}-balance`}>
        {pickText(lang, { en: 'Your balance ', vi: 'Số dư của bạn ', ko: '내 잔액 ', zh: '你的余额 ' })}
        <strong>{money(balance)}</strong>
        {price > balance && Number.isSafeInteger(price) && (
          <>
            {pickText(lang, {
              en: ` · Need ${money(price - balance)} more.`,
              vi: ` · Cần thêm ${money(price - balance)} để gửi.`,
              ko: ` · ${money(price - balance)} 더 필요합니다.`,
              zh: ` · 还需 ${money(price - balance)}。`,
            })}
          </>
        )}
      </small>
    </form>
  );
}

export function TradeDesk({ gameState, myPlayerId, initialTileId, onAction, onClose }: Props) {
  const { lang, pick } = useI18n();
  const titleId = useId();
  const selectId = useId();
  const offers = gameState.tradeOffers ?? noOffers;
  const incoming = offers.filter(offer => offer.sellerId === myPlayerId);
  const outgoing = offers.find(offer => offer.buyerId === myPlayerId);
  const offerCount = incoming.length + Number(!!outgoing);
  const buyer = gameState.players.find(player => player.id === myPlayerId);
  const options = rivalProperties(gameState, myPlayerId, lang);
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
      const tileName = localizeTileName(sent.tileId, lang);
      setNotice(pickText(lang, {
        en: `Offer sent for ${tileName}.`,
        vi: `Đã gửi đề nghị mua ${tileName}.`,
        ko: `${tileName} 매입 제안을 보냈습니다.`,
        zh: `已发送购买 ${tileName} 的报价。`,
      }));
      setMode('offers');
    } else if (closed) {
      const name = localizeTileName(closed.tileId, lang);
      const settled = gameState.properties[closed.tileId]?.ownerId === closed.buyerId;
      if (settled) {
        setNotice(closed.buyerId === myPlayerId
          ? pickText(lang, {
              en: `You bought ${name} for ${money(closed.price)}.`,
              vi: `Bạn đã mua ${name} với giá ${money(closed.price)}.`,
              ko: `${name}을(를) ${money(closed.price)}에 매입했습니다.`,
              zh: `你以 ${money(closed.price)} 买下了 ${name}。`,
            })
          : pickText(lang, {
              en: `You sold ${name} for ${money(closed.price)}.`,
              vi: `Bạn đã bán ${name} với giá ${money(closed.price)}.`,
              ko: `${name}을(를) ${money(closed.price)}에 매각했습니다.`,
              zh: `你以 ${money(closed.price)} 出售了 ${name}。`,
            }));
      } else {
        const currentAsk = closed.buyerId === myPlayerId && closed.sellerId.startsWith('ai-')
          && !getTradeRestriction(gameState, myPlayerId, closed.tileId)
          ? getBotAskingPrice(gameState, closed.sellerId, closed.tileId) : null;
        setNotice(currentAsk !== null && closed.price < currentAsk
          ? pickText(lang, {
              en: `Offer of ${money(closed.price)} for ${name} closed. Current AI asking price is ${money(currentAsk)}.`,
              vi: `Đề nghị ${money(closed.price)} mua ${name} đã đóng. Giá AI hiện tại là ${money(currentAsk)}.`,
              ko: `${name}에 대한 ${money(closed.price)} 제안이 종료되었습니다. 현재 AI 희망가는 ${money(currentAsk)}입니다.`,
              zh: `对 ${name} 的 ${money(closed.price)} 报价已关闭。当前 AI 要价为 ${money(currentAsk)}。`,
            })
          : pickText(lang, {
              en: `Offer for ${name} closed.`,
              vi: `Đề nghị mua ${name} đã đóng.`,
              ko: `${name} 매입 제안이 종료되었습니다.`,
              zh: `购买 ${name} 的报价已关闭。`,
            }));
      }
    } else if (received) {
      const tileName = localizeTileName(received.tileId, lang);
      setNotice(pickText(lang, {
        en: `You received a new offer for ${tileName}.`,
        vi: `Bạn có đề nghị mới cho ${tileName}.`,
        ko: `${tileName}에 대한 새 제안이 도착했습니다.`,
        zh: `你收到一份针对 ${tileName} 的新报价。`,
      }));
    }
  }, [offers, myPlayerId, gameState, lang]);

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
      setNotice(pickText(lang, {
        en: 'Trade could not be confirmed. Check the offer and try again.',
        vi: 'Giao dịch chưa được xác nhận. Kiểm tra lại đề nghị và thử lại.',
        ko: '거래가 확정되지 않았습니다. 제안을 확인하고 다시 시도하세요.',
        zh: '交易未获确认，请检查报价后重试。',
      }));
    }, finish);
  }

  const settlementOpen = canSettleTrade(gameState);
  const playerName = (id: string) => localizeBotName(gameState.players.find(player => player.id === id)?.name ?? '', lang);
  return (
    <BoardDialog labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet trade-desk">
        <button type="button" className="chart-dialog-close" aria-label={pick({ en: 'Close Asset Trading', vi: 'Đóng giao dịch tài sản', ko: '자산 거래 닫기', zh: '关闭资产交易' })} onClick={onClose}><X aria-hidden="true" /></button>
        <header className="trade-desk-heading">
          <ArrowLeftRight size={22} aria-hidden="true" />
          <h2 id={titleId} className="chart-dialog-title">{pick({ en: 'Asset Trading', vi: 'Giao dịch tài sản', ko: '자산 거래', zh: '资产交易' })}</h2>
        </header>
        <div className="trade-desk-nav" role="group" aria-label={pick({ en: 'Trading tabs', vi: 'Nội dung giao dịch', ko: '거래 탭', zh: '交易标签' })}>
          <button type="button" aria-pressed={mode === 'browse'} onClick={() => setMode('browse')}>{pick({ en: 'Browse Assets', vi: 'Tìm mua', ko: '자산 둘러보기', zh: '浏览资产' })}</button>
          <button type="button" aria-pressed={mode === 'offers'} onClick={() => setMode('offers')}>{pick({ en: 'Offers', vi: 'Đề nghị', ko: '제안', zh: '报价' })} <span>{offerCount}</span></button>
        </div>
        {decisionChanged && decision && (
          <div className="trade-board-prompt">
            <p role="status">{boardPromptText(decision, lang)}</p>
            <button type="button" className="chart-button chart-button-navy" onClick={onClose}>{pick({ en: 'Back to Board', vi: 'Về bàn cờ', ko: '보드로 돌아가기', zh: '返回棋盘' })}</button>
          </div>
        )}
        <div className="trade-desk-notice" role="status">{notice}</div>
        {!settlementOpen && (mode === 'browse' || incoming.length > 0) && (
          <p className="trade-desk-guidance">
            {pick({
              en: 'Offers can be accepted once the pending auction or board decision completes.',
              vi: 'Đề nghị có thể được chấp nhận sau khi đấu giá hoặc quyết định đang chờ trên bàn cờ kết thúc.',
              ko: '진행 중인 경매나 보드 결정이 완료된 후 제안을 수락할 수 있습니다.',
              zh: '待当前拍卖或棋盘决策结束后即可接受报价。',
            })}
          </p>
        )}
        <section className="trade-desk-browse" hidden={mode !== 'browse'}>
          {options.length === 0 ? (
            <p className="chart-dialog-copy">
              {pick({
                en: 'No rival properties available to bid on yet.',
                vi: 'Chưa có tài sản nào của người chơi khác để hỏi mua.',
                ko: '아직 매입 제안을 보낼 상대 자산이 없습니다.',
                zh: '暂无可出价收购的对手资产。',
              })}
            </p>
          ) : (
            <>
              <div ref={dropdownRef} className="relative flex flex-col gap-1.5 mb-2">
                <span id={selectId} className="text-xs font-bold text-[#385862]">
                  {pick({ en: 'Select Asset to Buy', vi: 'Tài sản muốn mua', ko: '매입할 자산 선택', zh: '选择要购买的资产' })}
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
                          {localizeTileName(selected.tile.id, lang)}
                        </div>
                        <div className="text-[10.5px] font-semibold text-[#557078] flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#103c4d]">{selected.tile.code}</span>
                          <span>·</span>
                          <span>{localizeBotName(selected.seller.name, lang)}</span>
                          {selected.restriction ? (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                              {pick({ en: 'Locked', vi: 'Tạm khóa', ko: '잠금', zh: '暂时锁定' })}
                            </span>
                          ) : selected.completes && selected.tile.group ? (
                            <span className="px-1.5 py-0.2 rounded bg-pink-100 text-[#be165e] text-[9.5px] font-bold">
                              ★ {pick({ en: 'Completes set', vi: 'Hoàn thành tuyến', ko: '세트 완성', zh: '集齐整套' })}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500">
                      {pick({ en: 'Choose another asset', vi: 'Chọn tài sản khác', ko: '다른 자산 선택', zh: '选择其他资产' })}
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
                      const displayName = localizeTileName(option.tile.id, lang);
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
                                {localizeBotName(option.seller.name, lang)}
                                {option.restriction
                                  ? pick({ en: ' · Locked', vi: ' · Tạm khóa', ko: ' · 잠금', zh: ' · 锁定' })
                                  : option.completes && option.tile.group
                                    ? pick({ en: ' · ★ Completes set', vi: ' · ★ Hoàn thành tuyến', ko: ' · ★ 세트 완성', zh: ' · ★ 集齐整套' })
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
                      <span>
                        {pick({
                          en: `You own ${selected.owned}/${selected.group.tileIds.length}`,
                          vi: `Bạn có ${selected.owned}/${selected.group.tileIds.length}`,
                          ko: `보유 ${selected.owned}/${selected.group.tileIds.length}`,
                          zh: `已拥有 ${selected.owned}/${selected.group.tileIds.length}`,
                        })}
                      </span>
                    </div>
                    {selected.completes && (
                      <p>
                        {selected.tile.group
                          ? pick({ en: 'Buying this asset completes the route set.', vi: 'Mua tài sản này để hoàn thành tuyến.', ko: '이 자산을 매입하면 노선 세트가 완성됩니다.', zh: '购买此资产即可集齐该航线组。' })
                          : pick({ en: 'Buying this asset completes the full set.', vi: 'Mua tài sản này để sở hữu trọn bộ.', ko: '이 자산을 매입하면 전체 세트를 완성합니다.', zh: '购买此资产即可集齐整套。' })}
                      </p>
                    )}
                    <dl className="trade-facts">
                      <div><dt>{pick({ en: 'Owner', vi: 'Chủ sở hữu', ko: '소유자', zh: '所有者' })}</dt><dd>{localizeBotName(selected.seller.name, lang)}</dd></div>
                      <div><dt>{pick({ en: 'List Price', vi: 'Giá niêm yết', ko: '공시가', zh: '挂牌价' })}</dt><dd>{money(selected.price)}</dd></div>
                    </dl>
                    {askingPrice !== null && (
                      <div className="trade-bot-quote">
                        <p>{pick({ en: 'AI Asking Price ', vi: 'Giá AI yêu cầu ', ko: 'AI 희망가 ', zh: 'AI 要价 ' })}<strong>{money(askingPrice)}</strong></p>
                        <small>
                          {pick({
                            en: 'AI will only accept offers at or above this price.',
                            vi: 'AI chỉ bán từ mức này. Giá tăng khi AI có nhiều tài sản cùng nhóm.',
                            ko: 'AI는 이 금액 이상의 제안만 수락합니다.',
                            zh: 'AI 仅接受不低于此价格的报价。',
                          })}
                        </small>
                      </div>
                    )}
                  </div>
                  {outgoing ? (
                    <div className="trade-desk-guidance">
                      <p>
                        {pick({
                          en: 'You have a pending offer. Withdraw it before making a new offer.',
                          vi: 'Bạn đang chờ phản hồi. Rút đề nghị hiện tại để hỏi mua tài sản khác.',
                          ko: '대기 중인 제안이 있습니다. 새 제안을 보내려면 기존 제안을 철회하세요.',
                          zh: '你已有待处理报价，请先撤回后再发出新报价。',
                        })}
                      </p>
                      <button type="button" className="chart-button" onClick={() => setMode('offers')}>
                        {pick({ en: 'View Sent Offer', vi: 'Xem đề nghị đã gửi', ko: '보낸 제안 보기', zh: '查看已发报价' })}
                      </button>
                    </div>
                  ) : selected.restriction ? (
                    <p className="trade-desk-guidance">{localizeTradeRestriction(selected.restriction, lang)}</p>
                  ) : buyer && (
                    <CashOffer key={`${selected.tile.id}-${selected.seller.id}`} balance={buyer.balance} listPrice={selected.price} askingPrice={askingPrice}
                      disabled={pending} lang={lang} send={price => send({ type: 'OFFER_TRADE', tileId: selected.tile.id, sellerId: selected.seller.id, price })} />
                  )}
                </>
              ) : (
                <p className="chart-dialog-copy">
                  {pick({
                    en: 'This asset changed hands. Select another asset to continue.',
                    vi: 'Tài sản vừa đổi chủ. Chọn tài sản khác để tiếp tục.',
                    ko: '이 자산의 소유주가 변경되었습니다. 다른 자산을 선택하세요.',
                    zh: '该资产已易主，请选择其他资产继续。',
                  })}
                </p>
              )}
            </>
          )}
        </section>
        <div className="trade-desk-offers" hidden={mode !== 'offers'}>
          {incoming.length > 0 && (
            <section className="trade-desk-incoming">
              <h3>{pick({ en: 'Incoming Offers', vi: 'Đề nghị nhận được', ko: '받은 제안', zh: '收到的报价' })}</h3>
              {incoming.map(offer => {
                const bidder = gameState.players.find(player => player.id === offer.buyerId);
                const canAccept = settlementOpen && !!bidder && bidder.balance >= offer.price
                  && !getTradeRestriction(gameState, offer.buyerId, offer.tileId);
                return (
                  <article key={offer.id} className="trade-offer-card">
                    <div><strong>#{offer.tileId + 1} · {BOARD_TILES[offer.tileId].code} · {localizeTileName(offer.tileId, lang)}</strong><b>{money(offer.price)}</b></div>
                    <p>
                      {localizeBotName(bidder?.name ?? '', lang)}{' '}
                      {pick({ en: 'offered · List price ', vi: 'hỏi mua · Giá niêm yết ', ko: '제안 · 공시가 ', zh: '出价 · 挂牌价 ' })}
                      {money(BOARD_TILES[offer.tileId].price!)}
                    </p>
                    <div className="chart-action-row">
                      <button type="button" className="chart-button chart-button-primary" disabled={pending || !canAccept}
                        onClick={() => send({ type: 'RESPOND_TRADE', offerId: offer.id, accept: true })}>
                        {pick({ en: 'Accept', vi: 'Chấp nhận', ko: '수락', zh: '接受' })}
                      </button>
                      <button type="button" className="chart-button" disabled={pending}
                        onClick={() => send({ type: 'RESPOND_TRADE', offerId: offer.id, accept: false })}>
                        {pick({ en: 'Decline', vi: 'Từ chối', ko: '거절', zh: '拒绝' })}
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
          {outgoing && (
            <section className="trade-desk-outgoing">
              <h3>{pick({ en: 'Sent Offer', vi: 'Đề nghị đã gửi', ko: '보낸 제안', zh: '已发报价' })}</h3>
              <article className="trade-offer-card">
                <div><strong>#{outgoing.tileId + 1} · {BOARD_TILES[outgoing.tileId].code} · {localizeTileName(outgoing.tileId, lang)}</strong><b>{money(outgoing.price)}</b></div>
                <p>
                  {pick({
                    en: `Awaiting response from ${playerName(outgoing.sellerId)}.`,
                    vi: `Đang chờ ${playerName(outgoing.sellerId)} phản hồi.`,
                    ko: `${playerName(outgoing.sellerId)}의 응답을 기다리는 중입니다.`,
                    zh: `正在等待 ${playerName(outgoing.sellerId)} 回复。`,
                  })}
                </p>
                <button type="button" className="chart-button" disabled={pending}
                  onClick={() => send({ type: 'CANCEL_TRADE', offerId: outgoing.id })}>
                  {pick({ en: 'Withdraw Offer', vi: 'Rút đề nghị', ko: '제안 철회', zh: '撤回报价' })}
                </button>
              </article>
            </section>
          )}
          {!offerCount && (
            <div className="trade-desk-empty">
              <p className="chart-dialog-copy">
                {pick({
                  en: 'You have no pending trade offers.',
                  vi: 'Bạn chưa có đề nghị nào đang chờ.',
                  ko: '대기 중인 거래 제안이 없습니다.',
                  zh: '你当前没有待处理的交易报价。',
                })}
              </p>
              <button type="button" className="chart-button" onClick={() => setMode('browse')}>
                {pick({ en: 'Browse Assets', vi: 'Tìm tài sản để mua', ko: '자산 둘러보기', zh: '浏览资产' })}
              </button>
            </div>
          )}
        </div>
      </div>
    </BoardDialog>
  );
}
