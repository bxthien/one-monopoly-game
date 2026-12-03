import { useId, useRef, useState } from 'react';
import { Gavel } from 'lucide-react';
import { AUCTION_BID_SECONDS, AUCTION_INCREMENT, BOARD_TILES, type GameAction, type Player, type PropertyAuction } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
import './property-auction.css';

interface Props {
  auction: PropertyAuction;
  players: Player[];
  myPlayerId: string | null;
  onAction: (action: GameAction, onFailure?: () => void) => void;
}

export function PropertyAuctionPanel({ auction, players, myPlayerId, onAction }: Props) {
  const { lang, pick } = useI18n();
  const titleId = useId();
  const amountId = useId();
  const hintId = useId();
  const tile = BOARD_TILES[auction.tileId];
  const tileName = localizeTileName(auction.tileId, lang);
  const bidder = players.find((player) => player.id === auction.bidderId);
  const leader = players.find((player) => player.id === auction.leaderId);
  const bidderName = bidder ? localizeBotName(bidder.name, lang) : '';
  const leaderName = leader ? localizeBotName(leader.name, lang) : '';
  const canAct = bidder?.id === myPlayerId && !bidder.isBankrupt && !auction.passedIds.includes(bidder.id);
  const nextBid = auction.highestBid + AUCTION_INCREMENT;
  const balance = bidder?.balance ?? 0;
  const [amount, setAmount] = useState(String(nextBid));
  const [pending, setPending] = useState(false);
  const submitted = useRef(false);
  const validBid = (value: number) => Number.isSafeInteger(value)
    && value >= nextBid && value <= balance && value % AUCTION_INCREMENT === 0;
  const customBid = Number(amount);

  function submit(bid?: number) {
    if (!canAct || submitted.current || (bid !== undefined && !validBid(bid))) return;
    submitted.current = true;
    setPending(true);
    const offer = { auctionId: auction.id, revision: auction.revision };
    onAction(bid === undefined ? { type: 'AUCTION_PASS', ...offer } : { type: 'AUCTION_BID', ...offer, amount: bid }, () => {
      submitted.current = false;
      setPending(false);
    });
  }

  return (
    <section className="chart-action-panel chart-auction-panel" aria-labelledby={titleId}>
      <header className="chart-auction-header">
        <div className="chart-auction-label"><Gavel size={16} aria-hidden="true" /> {pick({ en: 'Public Auction', vi: 'Đấu giá', ko: '공개 경매', zh: '公开拍卖' })}</div>
        <h3 id={titleId}>{tileName}</h3>
        <p>{pick({ en: 'Listed price', vi: 'Giá niêm yết', ko: '공시 가격', zh: '挂牌价格' })} <strong>${tile.price}M</strong></p>
      </header>
      <div className="chart-auction-state" role="status">
        {leader ? (
          <p><strong>${auction.highestBid}M</strong> <span>· {pick({
            en: `${leaderName} leading`,
            vi: `${leaderName} dẫn đầu`,
            ko: `${leaderName} 최고가`,
            zh: `${leaderName} 领先`,
          })}</span></p>
        ) : <p>{pick({ en: 'No bids placed yet.', vi: 'Chưa có người trả giá.', ko: '아직 입찰자가 없습니다.', zh: '尚无人出价。' })}</p>}
        <p>
          {canAct
            ? pick({ en: 'Your turn to bid.', vi: 'Đến lượt bạn trả giá.', ko: '입찰 차례입니다.', zh: '轮到你出价。' })
            : pick({
                en: <>Waiting for <b>{bidderName}</b> to bid.</>,
                vi: <>Đến lượt <b>{bidderName}</b> trả giá.</>,
                ko: <><b>{bidderName}</b>의 입찰 대기 중.</>,
                zh: <>等待 <b>{bidderName}</b> 出价。</>,
              })}
        </p>
      </div>
      {canAct && (
        <>
          <div className="chart-action-row">
            <button type="button" className="chart-button chart-button-primary" disabled={pending || !validBid(nextBid)}
              onClick={() => submit(nextBid)}>
              {pick({ en: `Bid $${nextBid}M`, vi: `Trả $${nextBid}M`, ko: `$${nextBid}M 입찰`, zh: `出价 $${nextBid}M` })}
            </button>
            <button type="button" className="chart-button" disabled={pending}
              onClick={() => submit()}>
              {pick({ en: 'Pass', vi: 'Rút khỏi phiên', ko: '포기', zh: '放弃' })}
            </button>
          </div>
          {balance >= nextBid ? (
            <details className="chart-auction-custom">
              <summary>{pick({ en: 'Custom bid', vi: 'Nhập giá khác', ko: '직접 입찰', zh: '自定义出价' })}</summary>
              <form onSubmit={(event) => { event.preventDefault(); submit(customBid); }}>
                <label htmlFor={amountId}>{pick({ en: 'Your bid ($M)', vi: 'Giá của bạn (triệu USD)', ko: '입찰 금액 ($M)', zh: '你的出价 ($M)' })}</label>
                <div className="chart-auction-entry">
                  <input id={amountId} type="number" inputMode="numeric" required min={nextBid} max={balance}
                    step={AUCTION_INCREMENT} value={amount} onChange={(event) => setAmount(event.target.value)}
                    aria-describedby={hintId} disabled={pending} />
                  <button type="submit" className="chart-button chart-button-navy" disabled={pending || !validBid(customBid)}>
                    {pick({ en: 'Submit', vi: 'Gửi giá', ko: '제출', zh: '提交' })}
                  </button>
                </div>
                <small id={hintId}>
                  {pick({
                    en: `Min bid $${nextBid}M · Balance $${balance}M`,
                    vi: `Giá tối thiểu $${nextBid}M · Số dư $${balance}M`,
                    ko: `최소 입찰 $${nextBid}M · 잔액 $${balance}M`,
                    zh: `最低出价 $${nextBid}M · 余额 $${balance}M`,
                  })}
                </small>
              </form>
            </details>
          ) : (
            <p className="chart-action-copy">
              {pick({
                en: `Balance $${balance}M is insufficient for $${nextBid}M.`,
                vi: `Số dư $${balance}M chưa đủ để trả $${nextBid}M.`,
                ko: `잔액 $${balance}M은(는) $${nextBid}M 입찰에 부족합니다.`,
                zh: `余额 $${balance}M 不足以出价 $${nextBid}M。`,
              })}
            </p>
          )}
        </>
      )}
      <p className="chart-auction-rules">
        {pick({
          en: `Increment $${AUCTION_INCREMENT}M. Auto-passes after ${AUCTION_BID_SECONDS}s.`,
          vi: `Bước giá $${AUCTION_INCREMENT}M. Hết ${AUCTION_BID_SECONDS} giây, người đến lượt tự động rút khỏi phiên.`,
          ko: `입찰 단위 $${AUCTION_INCREMENT}M. ${AUCTION_BID_SECONDS}초 초과 시 자동 포기됩니다.`,
          zh: `加价幅度 $${AUCTION_INCREMENT}M。${AUCTION_BID_SECONDS} 秒超时自动放弃。`,
        })}
      </p>
    </section>
  );
}
