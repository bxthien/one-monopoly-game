import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  BOARD_TILES, FREIGHT_TENDER_MIN_BID, FREIGHT_TENDER_MAX_BID, getTenderBidAction, getWithdrawTenderBidAction,
  type CargoKind, type FreightContract, type FreightTender, type GameAction, type GameState,
} from '@one-monopoly/shared';
import { Award, Check, ChevronDown, Clock3, Gavel, LockKeyhole } from 'lucide-react';
import { portGuide } from './ports/portGuide.js';
import { TenderQuotePreview } from './TenderQuotePreview.js';
import { TenderWithdrawalReceipt } from './TenderWithdrawalReceipt.js';
import { useI18n } from '../i18n/I18nContext.js';
import './tender-desk.css';

interface Props {
  state: GameState;
  viewerId: string | null;
  canAct: boolean;
  busy: boolean;
  is3D: boolean;
  submit: (action: GameAction, after?: () => void) => void;
}

function place(tileId: number) {
  const tile = BOARD_TILES[tileId];
  return portGuide[tile.code] ?? { name: tile.name, country: '' };
}
const cargoName = (kind: CargoKind, isVi = true) => kind === 'empty'
  ? (isVi ? 'Container rỗng' : 'Empty Container')
  : (isVi ? 'Hàng xuất' : 'Laden Export');
const midpoint = Math.round((FREIGHT_TENDER_MIN_BID + FREIGHT_TENDER_MAX_BID) / 2);

function CurrentTender({ state, tender, viewerId, canAct, busy, is3D, submit }: Props & { tender: FreightTender }) {
  const [open, setOpen] = useState(false);
  const [withdrawalRevision, setWithdrawalRevision] = useState<number | null>(null);
  const [draft, setDraft] = useState(String(midpoint));
  const formId = useId(), amountId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const returnFocus = useRef(false);
  const target = place(tender.destinationTileId);
  const own = viewerId ? tender.bids[viewerId] : undefined;
  const parsed = draft.trim() === '' ? NaN : Number(draft);
  const valid = Number.isInteger(parsed) && parsed >= FREIGHT_TENDER_MIN_BID && parsed <= FREIGHT_TENDER_MAX_BID;
  const action = viewerId && canAct && valid ? getTenderBidAction(state, viewerId, parsed) : null;
  const withdrawal = viewerId && canAct && own !== undefined ? getWithdrawTenderBidAction(state, viewerId) : null;
  const priority = state.players.find(player => player.id === tender.priorityPlayerId);
  const participants = tender.bidderIds.map(id => state.players.find(player => player.id === id)?.name).filter(Boolean);
  useLayoutEffect(() => {
    if (!open && !busy && returnFocus.current) {
      returnFocus.current = false;
      if (!document.hidden && document.activeElement === document.body && !document.querySelector('dialog[open]')) {
        opener.current?.focus({ preventScroll: true });
      }
    }
  }, [open, busy]);
  function closeAfterAcceptance(withdrawnAt: number | null = null) {
    returnFocus.current = document.activeElement === document.body || !!form.current?.contains(document.activeElement);
    setOpen(false);
    setWithdrawalRevision(document.hidden ? null : withdrawnAt);
  }
  function toggle() {
    if (!open) {
      setDraft(String(own ?? midpoint));
      setWithdrawalRevision(null);
    }
    setOpen(!open);
  }
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  return <section className="tender-current" data-tender-id={tender.id} aria-label={isVi ? 'Gói thầu đang mở' : 'Open Tender'}>
    <div className="tender-topline"><span><Gavel aria-hidden="true" />{isVi ? 'Đấu thầu vận tải' : 'Freight Tender'}</span>
      <span className="tender-deadline"><Clock3 aria-hidden="true" />{isVi ? `Chốt cuối vòng ${tender.round}` : `Closes Round ${tender.round}`}</span></div>
    <div className="tender-target"><strong>{target.name}</strong>
      {target.country && target.country !== target.name && <span>{target.country}</span>}</div>
    <div className="tender-meta"><span>{cargoName(tender.kind, isVi)} · {isVi ? `Giao vòng ${tender.round + 1}` : `Deliver Round ${tender.round + 1}`}</span></div>
    <div className="tender-controls-row">
      <div>{participants.length ? <details className="tender-bidders"><summary className="tender-participation">{isVi ? `${tender.bidCount} hãng đã báo giá` : `${tender.bidCount} bid(s) submitted`}</summary>
          <p>{participants.join(', ')}</p></details> : <span className="tender-participation">{isVi ? `${tender.bidCount} hãng đã báo giá` : `${tender.bidCount} bid(s) submitted`}</span>}
        {own !== undefined && <span className="tender-own-quote" role="status"><LockKeyhole aria-hidden="true" />{isVi ? 'Giá của bạn' : 'Your bid'} <strong>${own}M</strong></span>}</div>
      {canAct && <button type="button" className="tender-open" ref={opener} data-tender-toggle disabled={busy} onClick={toggle}
        aria-expanded={open} aria-controls={formId}>{open ? (isVi ? 'Đóng' : 'Close') : own === undefined ? (isVi ? 'Báo giá kín' : 'Sealed Bid') : (isVi ? 'Sửa báo giá' : 'Edit Bid')}<ChevronDown aria-hidden="true" /></button>}
    </div>
    {withdrawalRevision !== null && withdrawalRevision === state.cargoRevision && canAct && own === undefined &&
      <TenderWithdrawalReceipt port={target.name} is3D={is3D} />}
    {open && canAct && viewerId && <form ref={form} className="tender-form" id={formId} onSubmit={event => {
      event.preventDefault();
      if (action && !busy) submit(action, () => closeAfterAcceptance());
    }}>
      <p>{isVi
        ? <>Cuối vòng, chủ hàng chọn phụ phí thấp nhất.{priority && <> Nếu bằng giá, xét thứ tự từ {priority.name}.</>} Bạn có thể sửa hoặc rút giá đã gửi trước khi kết thúc lượt.</>
        : <>At round end, shipper awards the lowest surcharge.{priority && <> Ties break starting from {priority.name}.</>} You can edit or withdraw before ending your turn.</>}</p>
      {tender.round + 1 > state.turnCount && (
        <p className="text-[11px] font-medium text-amber-900 bg-amber-100/90 border border-amber-300 rounded px-2 py-1.5" role="note">
          ⚠️ {isVi
            ? `Lưu ý: Hợp đồng chỉ tính thưởng nếu giao đúng trong vòng ${tender.round + 1} (giao sớm ở vòng ${state.turnCount} sẽ không tính thưởng thầu).`
            : `Note: Bonus applies only if delivered in Round ${tender.round + 1} (delivering early in Round ${state.turnCount} will not fulfill this contract).`}
        </p>
      )}
      <label htmlFor={amountId}>{isVi ? <>Phụ phí đề nghị <span>(triệu đô la)</span></> : <>Proposed surcharge <span>($M)</span></>}</label>
      <div className="tender-price-row">
        <input data-tender-amount id={amountId} type="number" inputMode="numeric" step="1"
          min={FREIGHT_TENDER_MIN_BID} max={FREIGHT_TENDER_MAX_BID} required value={draft}
          onChange={event => setDraft(event.target.value)} aria-describedby={formId + '-limit'} />
        <div className="tender-presets" aria-label={isVi ? 'Phụ phí gợi ý' : 'Preset bids'}>
          {[FREIGHT_TENDER_MIN_BID, midpoint, FREIGHT_TENDER_MAX_BID].map(n => (
            <button key={n} type="button" onClick={() => setDraft(String(n))} aria-label={`$${n}M`}
              aria-pressed={parsed === n}>${n}M</button>
          ))}
        </div>
      </div>
      <TenderQuotePreview state={state} playerId={viewerId} tender={tender} amount={valid ? parsed : null} />
      <div className="tender-form-foot"><span id={formId + '-limit'}>{isVi ? `Số nguyên · $${FREIGHT_TENDER_MIN_BID}M–$${FREIGHT_TENDER_MAX_BID}M` : `Integer · $${FREIGHT_TENDER_MIN_BID}M–$${FREIGHT_TENDER_MAX_BID}M`}</span>
        <button type="submit" data-tender-submit data-cargo-action="BID_FREIGHT_TENDER" disabled={!action || busy}>
          {own === undefined ? (isVi ? 'Gửi báo giá' : 'Submit Bid') : (isVi ? 'Cập nhật báo giá' : 'Update Bid')}</button></div>
      {withdrawal && <button type="button" className="tender-withdraw" data-tender-withdraw disabled={busy}
        onClick={() => submit(withdrawal, () => closeAfterAcceptance(withdrawal.revision + 1))}>{isVi ? 'Rút báo giá đã gửi' : 'Withdraw Bid'}</button>}
    </form>}
  </section>;
}

function Contract({ state, contract, viewerId, historical = false }: {
  state: GameState; contract: FreightContract; viewerId: string | null; historical?: boolean;
}) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const captain = state.players.find(p => p.id === contract.playerId);
  const target = place(contract.destinationTileId);
  const settled = contract.status === 'fulfilled', expired = contract.status === 'expired';
  const status = settled ? (isVi ? 'Đã giao đúng hợp đồng' : 'Contract Fulfilled') : expired ? (isVi ? 'Hết hạn giao hàng' : 'Contract Expired')
    : contract.playerId === viewerId ? (isVi ? 'Hợp đồng của bạn' : 'Your Contract') : (isVi ? 'Đã trao hợp đồng' : 'Awarded Contract');
  return <div className="tender-contract" role={historical ? undefined : 'status'} data-tender-contract={historical ? undefined : contract.status}
    data-tender-history-status={historical ? contract.status : undefined}>
    <div className="tender-contract-title">{settled ? <Check aria-hidden="true" /> : <Award aria-hidden="true" />}
      <strong>{status}</strong><span>{isVi ? `Vòng ${contract.deliveryRound}` : `Round ${contract.deliveryRound}`}</span></div>
    <p><strong>{captain?.name ?? (isVi ? 'Hãng tàu' : 'Carrier')}</strong> · {cargoName(contract.kind, isVi)} → {target.name}{target.country && target.name !== target.country ? `, ${target.country}` : ''}</p>
    <p className="tender-contract-payment">{settled ? (isVi ? 'Đã trả phụ phí' : 'Bonus paid') : expired ? (isVi ? 'Phụ phí không được trả' : 'Bonus forfeited') : (isVi ? 'Phụ phí khi giao đúng hạn' : 'On-time bonus')}
      {expired ? ` · $${contract.amount}M` : <strong> +${contract.amount}M</strong>}</p>
    {!historical && !settled && <p className="tender-consequence">{expired
      ? (isVi ? 'Hãng không đủ điều kiện trúng phiên thầu chốt cùng vòng.' : 'Ineligible for tender closing this round.')
      : (isVi ? 'Trễ hạn sẽ bị loại khỏi phiên thầu chốt cùng vòng.' : 'Missing deadline disqualifies from same-round tender.')}</p>}
  </div>;
}

export function TenderDesk(props: Props) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const { state, viewerId } = props;
  const market = state.logistics?.market;
  if (!market) return null;
  const award = market.contract;
  const history = (market.history ?? []).filter(item => item.tenderId !== award?.tenderId).slice().reverse();
  if (!market.tender && !award && !history.length) return null;
  return <section className="tender-desk" aria-label={isVi ? 'Đấu thầu của chủ hàng' : 'Shipper Tenders'}>
    {award && <Contract state={state} contract={award} viewerId={viewerId} />}
    {market.tender && <CurrentTender {...props} tender={market.tender} key={`${market.tender.id}-${viewerId}`} />}
    {history.length > 0 && <details className="tender-history"><summary>{isVi ? `Kết quả hợp đồng trước (${history.length})` : `Past Contracts (${history.length})`}</summary>
      <ul>{history.map(contract => <li key={contract.tenderId}><Contract state={state} viewerId={viewerId} contract={contract} historical /></li>)}</ul>
    </details>}
  </section>;
}
