import { useId, useRef, useState } from 'react';
import { Gavel } from 'lucide-react';
import { AUCTION_BID_SECONDS, AUCTION_INCREMENT, BOARD_TILES, type GameAction, type Player, type PropertyAuction } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import './property-auction.css';

interface Props {
  auction: PropertyAuction;
  players: Player[];
  myPlayerId: string | null;
  onAction: (action: GameAction, onFailure?: () => void) => void;
}

export function PropertyAuctionPanel({ auction, players, myPlayerId, onAction }: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const titleId = useId();
  const amountId = useId();
  const hintId = useId();
  const tile = BOARD_TILES[auction.tileId];
  const bidder = players.find((player) => player.id === auction.bidderId);
  const leader = players.find((player) => player.id === auction.leaderId);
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
        <div className="chart-auction-label"><Gavel size={16} aria-hidden="true" /> {isVi ? 'Đấu giá' : 'Public Auction'}</div>
        <h3 id={titleId}>{tile.name}</h3>
        <p>{isVi ? 'Giá niêm yết' : 'Listed price'} <strong>${tile.price}M</strong></p>
      </header>
      <div className="chart-auction-state" role="status">
        {leader ? (
          <p><strong>${auction.highestBid}M</strong> <span>· {isVi ? `${leader.name} dẫn đầu` : `${leader.name} leading`}</span></p>
        ) : <p>{isVi ? 'Chưa có người trả giá.' : 'No bids placed yet.'}</p>}
        <p>{canAct ? (isVi ? 'Đến lượt bạn trả giá.' : 'Your turn to bid.') : (isVi ? <>Đến lượt <b>{bidder?.name}</b> trả giá.</> : <>Waiting for <b>{bidder?.name}</b> to bid.</>)}</p>
      </div>
      {canAct && (
        <>
          <div className="chart-action-row">
            <button type="button" className="chart-button chart-button-primary" disabled={pending || !validBid(nextBid)}
              onClick={() => submit(nextBid)}>{isVi ? `Trả $${nextBid}M` : `Bid $${nextBid}M`}</button>
            <button type="button" className="chart-button" disabled={pending}
              onClick={() => submit()}>{isVi ? 'Rút khỏi phiên' : 'Pass'}</button>
          </div>
          {balance >= nextBid ? (
            <details className="chart-auction-custom">
              <summary>{isVi ? 'Nhập giá khác' : 'Custom bid'}</summary>
              <form onSubmit={(event) => { event.preventDefault(); submit(customBid); }}>
                <label htmlFor={amountId}>{isVi ? 'Giá của bạn (triệu USD)' : 'Your bid ($M)'}</label>
                <div className="chart-auction-entry">
                  <input id={amountId} type="number" inputMode="numeric" required min={nextBid} max={balance}
                    step={AUCTION_INCREMENT} value={amount} onChange={(event) => setAmount(event.target.value)}
                    aria-describedby={hintId} disabled={pending} />
                  <button type="submit" className="chart-button chart-button-navy" disabled={pending || !validBid(customBid)}>{isVi ? 'Gửi giá' : 'Submit'}</button>
                </div>
                <small id={hintId}>{isVi ? `Giá tối thiểu $${nextBid}M · Số dư $${balance}M` : `Min bid $${nextBid}M · Balance $${balance}M`}</small>
              </form>
            </details>
          ) : <p className="chart-action-copy">{isVi ? `Số dư $${balance}M chưa đủ để trả $${nextBid}M.` : `Balance $${balance}M is insufficient for $${nextBid}M.`}</p>}
        </>
      )}
      <p className="chart-auction-rules">{isVi ? `Bước giá $${AUCTION_INCREMENT}M. Hết ${AUCTION_BID_SECONDS} giây, người đến lượt tự động rút khỏi phiên.` : `Increment $${AUCTION_INCREMENT}M. Auto-passes after ${AUCTION_BID_SECONDS}s.`}</p>
    </section>
  );
}
