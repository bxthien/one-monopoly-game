import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  BOARD_TILES, FREIGHT_TENDER_MIN_BID, FREIGHT_TENDER_MAX_BID, getTenderBidAction, getWithdrawTenderBidAction,
  type CargoKind, type FreightContract, type FreightTender, type GameAction, type GameState,
} from '@one-monopoly/shared';
import { Award, Check, ChevronDown, Clock3, Gavel, LockKeyhole } from 'lucide-react';
import { localizePort, portGuide } from './ports/portGuide.js';
import { TenderQuotePreview } from './TenderQuotePreview.js';
import { TenderWithdrawalReceipt } from './TenderWithdrawalReceipt.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeBotName } from '../i18n/helpers.js';
import './tender-desk.css';

interface Props {
  state: GameState;
  viewerId: string | null;
  canAct: boolean;
  busy: boolean;
  is3D: boolean;
  submit: (action: GameAction, after?: () => void) => void;
}

function place(tileId: number, lang: Language) {
  const tile = BOARD_TILES[tileId];
  const guide = portGuide[tile.code];
  return guide ? localizePort(guide, lang) : { name: tile.name, country: '' };
}
const cargoName = (kind: CargoKind, lang: Language) => kind === 'empty'
  ? pickText(lang, { en: 'Empty Container', vi: 'Container rỗng', ko: '공컨테이너', zh: '空箱' })
  : pickText(lang, { en: 'Laden Export', vi: 'Hàng xuất', ko: '수출 화물', zh: '出口重箱' });
const midpoint = Math.round((FREIGHT_TENDER_MIN_BID + FREIGHT_TENDER_MAX_BID) / 2);

function CurrentTender({ state, tender, viewerId, canAct, busy, is3D, submit }: Props & { tender: FreightTender }) {
  const { lang, pick } = useI18n();
  const [open, setOpen] = useState(false);
  const [withdrawalRevision, setWithdrawalRevision] = useState<number | null>(null);
  const [draft, setDraft] = useState(String(midpoint));
  const formId = useId(), amountId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const returnFocus = useRef(false);
  const target = place(tender.destinationTileId, lang);
  const own = viewerId ? tender.bids[viewerId] : undefined;
  const parsed = draft.trim() === '' ? NaN : Number(draft);
  const valid = Number.isInteger(parsed) && parsed >= FREIGHT_TENDER_MIN_BID && parsed <= FREIGHT_TENDER_MAX_BID;
  const action = viewerId && canAct && valid ? getTenderBidAction(state, viewerId, parsed) : null;
  const withdrawal = viewerId && canAct && own !== undefined ? getWithdrawTenderBidAction(state, viewerId) : null;
  const priority = state.players.find(player => player.id === tender.priorityPlayerId);
  const priorityName = priority ? localizeBotName(priority.name, lang) : '';
  const participants = tender.bidderIds
    .map(id => state.players.find(player => player.id === id)?.name)
    .filter((n): n is string => Boolean(n))
    .map(n => localizeBotName(n, lang));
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
  const bidCountLabel = pick({
    en: `${tender.bidCount} bid(s) submitted`,
    vi: `${tender.bidCount} hãng đã báo giá`,
    ko: `${tender.bidCount}개 선사 입찰`,
    zh: `${tender.bidCount} 家船司已报价`,
  });
  return <section className="tender-current" data-tender-id={tender.id} aria-label={pick({ en: 'Open Tender', vi: 'Gói thầu đang mở', ko: '진행 중인 입찰', zh: '进行中的招标' })}>
    <div className="tender-topline"><span><Gavel aria-hidden="true" />{pick({ en: 'Freight Tender', vi: 'Đấu thầu vận tải', ko: '운임 입찰', zh: '货运招标' })}</span>
      <span className="tender-deadline"><Clock3 aria-hidden="true" />{pick({ en: `Closes Round ${tender.round}`, vi: `Chốt cuối vòng ${tender.round}`, ko: `${tender.round}라운드 마감`, zh: `第 ${tender.round} 回合截标` })}</span></div>
    <div className="tender-target"><strong>{target.name}</strong>
      {target.country && target.country !== target.name && <span>{target.country}</span>}</div>
    <div className="tender-meta"><span>{cargoName(tender.kind, lang)} · {pick({ en: `Deliver Round ${tender.round + 1}`, vi: `Giao vòng ${tender.round + 1}`, ko: `${tender.round + 1}라운드 배송`, zh: `第 ${tender.round + 1} 回合交付` })}</span></div>
    <div className="tender-controls-row">
      <div>{participants.length ? <details className="tender-bidders"><summary className="tender-participation">{bidCountLabel}</summary>
          <p>{participants.join(', ')}</p></details> : <span className="tender-participation">{bidCountLabel}</span>}
        {own !== undefined && <span className="tender-own-quote" role="status"><LockKeyhole aria-hidden="true" />{pick({ en: 'Your bid', vi: 'Giá của bạn', ko: '내 입찰가', zh: '你的报价' })} <strong>${own}M</strong></span>}</div>
      {canAct && <button type="button" className="tender-open" ref={opener} data-tender-toggle disabled={busy} onClick={toggle}
        aria-expanded={open} aria-controls={formId}>
        {open
          ? pick({ en: 'Close', vi: 'Đóng', ko: '닫기', zh: '关闭' })
          : own === undefined
            ? pick({ en: 'Sealed Bid', vi: 'Báo giá kín', ko: '비공개 입찰', zh: '密封报价' })
            : pick({ en: 'Edit Bid', vi: 'Sửa báo giá', ko: '입찰 수정', zh: '修改报价' })}
        <ChevronDown aria-hidden="true" /></button>}
    </div>
    {withdrawalRevision !== null && withdrawalRevision === state.cargoRevision && canAct && own === undefined &&
      <TenderWithdrawalReceipt port={target.name} is3D={is3D} />}
    {open && canAct && viewerId && <form ref={form} className="tender-form" id={formId} onSubmit={event => {
      event.preventDefault();
      if (action && !busy) submit(action, () => closeAfterAcceptance());
    }}>
      <p>
        {pick({
          en: <>At round end, shipper awards the lowest surcharge.{priority && <> Ties break starting from {priorityName}.</>} You can edit or withdraw before ending your turn.</>,
          vi: <>Cuối vòng, chủ hàng chọn phụ phí thấp nhất.{priority && <> Nếu bằng giá, xét thứ tự từ {priorityName}.</>} Bạn có thể sửa hoặc rút giá đã gửi trước khi kết thúc lượt.</>,
          ko: <>라운드 종료 시 최저 할증을 제시한 선사가 낙찰됩니다.{priority && <> 동률 시 {priorityName}부터 우선합니다.</>} 턴 종료 전까지 수정·철회할 수 있습니다.</>,
          zh: <>回合结束时由最低附加费中标。{priority && <> 若报价相同，从 {priorityName} 起按顺序判定。</>} 结束回合前可随时修改或撤回。</>,
        })}
      </p>
      {tender.round + 1 > state.turnCount && (
        <p className="text-[11px] font-medium text-amber-900 bg-amber-100/90 border border-amber-300 rounded px-2 py-1.5" role="note">
          ⚠️ {pick({
            en: `Note: Bonus applies only if delivered in Round ${tender.round + 1} (delivering early in Round ${state.turnCount} will not fulfill this contract).`,
            vi: `Lưu ý: Hợp đồng chỉ tính thưởng nếu giao đúng trong vòng ${tender.round + 1} (giao sớm ở vòng ${state.turnCount} sẽ không tính thưởng thầu).`,
            ko: `참고: 보너스는 정확히 ${tender.round + 1}라운드에 배송해야 지급됩니다(${state.turnCount}라운드 조기 배송 시 미적용).`,
            zh: `注意：仅在第 ${tender.round + 1} 回合准时交付方可获得奖金（在第 ${state.turnCount} 回合提前交付不计入该合同）。`,
          })}
        </p>
      )}
      <label htmlFor={amountId}>
        {pick({
          en: <>Proposed surcharge <span>($M)</span></>,
          vi: <>Phụ phí đề nghị <span>(triệu đô la)</span></>,
          ko: <>제안 할증료 <span>($M)</span></>,
          zh: <>建议附加费 <span>($M)</span></>,
        })}
      </label>
      <div className="tender-price-row">
        <input data-tender-amount id={amountId} type="number" inputMode="numeric" step="1"
          min={FREIGHT_TENDER_MIN_BID} max={FREIGHT_TENDER_MAX_BID} required value={draft}
          onChange={event => setDraft(event.target.value)} aria-describedby={formId + '-limit'} />
        <div className="tender-presets" aria-label={pick({ en: 'Preset bids', vi: 'Phụ phí gợi ý', ko: '추천 입찰가', zh: '快捷报价' })}>
          {[FREIGHT_TENDER_MIN_BID, midpoint, FREIGHT_TENDER_MAX_BID].map(n => (
            <button key={n} type="button" onClick={() => setDraft(String(n))} aria-label={`$${n}M`}
              aria-pressed={parsed === n}>${n}M</button>
          ))}
        </div>
      </div>
      <TenderQuotePreview state={state} playerId={viewerId} tender={tender} amount={valid ? parsed : null} />
      <div className="tender-form-foot"><span id={formId + '-limit'}>
        {pick({
          en: `Integer · $${FREIGHT_TENDER_MIN_BID}M–$${FREIGHT_TENDER_MAX_BID}M`,
          vi: `Số nguyên · $${FREIGHT_TENDER_MIN_BID}M–$${FREIGHT_TENDER_MAX_BID}M`,
          ko: `정수 · $${FREIGHT_TENDER_MIN_BID}M–$${FREIGHT_TENDER_MAX_BID}M`,
          zh: `整数 · $${FREIGHT_TENDER_MIN_BID}M–$${FREIGHT_TENDER_MAX_BID}M`,
        })}
      </span>
        <button type="submit" data-tender-submit data-cargo-action="BID_FREIGHT_TENDER" disabled={!action || busy}>
          {own === undefined
            ? pick({ en: 'Submit Bid', vi: 'Gửi báo giá', ko: '입찰 제출', zh: '提交报价' })
            : pick({ en: 'Update Bid', vi: 'Cập nhật báo giá', ko: '입찰 수정', zh: '更新报价' })}
        </button></div>
      {withdrawal && <button type="button" className="tender-withdraw" data-tender-withdraw disabled={busy}
        onClick={() => submit(withdrawal, () => closeAfterAcceptance(withdrawal.revision + 1))}>
        {pick({ en: 'Withdraw Bid', vi: 'Rút báo giá đã gửi', ko: '입찰 철회', zh: '撤回报价' })}
      </button>}
    </form>}
  </section>;
}

function Contract({ state, contract, viewerId, historical = false }: {
  state: GameState; contract: FreightContract; viewerId: string | null; historical?: boolean;
}) {
  const { lang, pick } = useI18n();
  const captain = state.players.find(p => p.id === contract.playerId);
  const captainName = captain ? localizeBotName(captain.name, lang) : pick({ en: 'Carrier', vi: 'Hãng tàu', ko: '선사', zh: '承运商' });
  const target = place(contract.destinationTileId, lang);
  const settled = contract.status === 'fulfilled', expired = contract.status === 'expired';
  const status = settled
    ? pick({ en: 'Contract Fulfilled', vi: 'Đã giao đúng hợp đồng', ko: '계약 이행 완료', zh: '合同已履约' })
    : expired
      ? pick({ en: 'Contract Expired', vi: 'Hết hạn giao hàng', ko: '계약 만료', zh: '合同已过期' })
      : contract.playerId === viewerId
        ? pick({ en: 'Your Contract', vi: 'Hợp đồng của bạn', ko: '내 계약', zh: '你的合同' })
        : pick({ en: 'Awarded Contract', vi: 'Đã trao hợp đồng', ko: '낙찰된 계약', zh: '已授标合同' });
  return <div className="tender-contract" role={historical ? undefined : 'status'} data-tender-contract={historical ? undefined : contract.status}
    data-tender-history-status={historical ? contract.status : undefined}>
    <div className="tender-contract-title">{settled ? <Check aria-hidden="true" /> : <Award aria-hidden="true" />}
      <strong>{status}</strong><span>{pick({ en: `Round ${contract.deliveryRound}`, vi: `Vòng ${contract.deliveryRound}`, ko: `${contract.deliveryRound}라운드`, zh: `第 ${contract.deliveryRound} 回合` })}</span></div>
    <p><strong>{captainName}</strong> · {cargoName(contract.kind, lang)} → {target.name}{target.country && target.name !== target.country ? `, ${target.country}` : ''}</p>
    <p className="tender-contract-payment">
      {settled
        ? pick({ en: 'Bonus paid', vi: 'Đã trả phụ phí', ko: '보너스 지급됨', zh: '奖金已发放' })
        : expired
          ? pick({ en: 'Bonus forfeited', vi: 'Phụ phí không được trả', ko: '보너스 미지급', zh: '奖金作废' })
          : pick({ en: 'On-time bonus', vi: 'Phụ phí khi giao đúng hạn', ko: '정시 배송 보너스', zh: '准时交付奖金' })}
      {expired ? ` · $${contract.amount}M` : <strong> +${contract.amount}M</strong>}</p>
    {!historical && !settled && <p className="tender-consequence">{expired
      ? pick({ en: 'Ineligible for tender closing this round.', vi: 'Hãng không đủ điều kiện trúng phiên thầu chốt cùng vòng.', ko: '이번 라운드 마감 입찰 자격이 제한됩니다.', zh: '本回合截标将无法中标。' })
      : pick({ en: 'Missing deadline disqualifies from same-round tender.', vi: 'Trễ hạn sẽ bị loại khỏi phiên thầu chốt cùng vòng.', ko: '기한 초과 시 동일 라운드 입찰에서 제외됩니다.', zh: '逾期将失去同回合投标资格。' })}</p>}
  </div>;
}

export function TenderDesk(props: Props) {
  const { pick } = useI18n();
  const { state, viewerId } = props;
  const market = state.logistics?.market;
  if (!market) return null;
  const award = market.contract;
  const history = (market.history ?? []).filter(item => item.tenderId !== award?.tenderId).slice().reverse();
  if (!market.tender && !award && !history.length) return null;
  return <section className="tender-desk" aria-label={pick({ en: 'Shipper Tenders', vi: 'Đấu thầu của chủ hàng', ko: '화주 입찰', zh: '货主招标' })}>
    {award && <Contract state={state} contract={award} viewerId={viewerId} />}
    {market.tender && <CurrentTender {...props} tender={market.tender} key={`${market.tender.id}-${viewerId}`} />}
    {history.length > 0 && <details className="tender-history"><summary>
      {pick({
        en: `Past Contracts (${history.length})`,
        vi: `Kết quả hợp đồng trước (${history.length})`,
        ko: `이전 계약 결과 (${history.length})`,
        zh: `历史合同记录 (${history.length})`,
      })}
    </summary>
      <ul>{history.map(contract => <li key={contract.tenderId}><Contract state={state} viewerId={viewerId} contract={contract} historical /></li>)}</ul>
    </details>}
  </section>;
}
