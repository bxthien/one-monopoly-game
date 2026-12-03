import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, CircleCheck, Container, Landmark, LifeBuoy } from 'lucide-react';
import { getDebtRecovery, type DebtInfo, type DebtRecoveryOption, type GameAction, type GameState } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeServerReason, localizeTileName } from '../i18n/helpers.js';
import './debt-rescue.css';

interface Props {
  gameState: GameState;
  debt: DebtInfo;
  canAct: boolean;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
}

function money(amount: number) {
  return '$' + amount.toLocaleString('en-US') + 'M';
}

export function DebtRescuePanel({ gameState, debt, canAct, onAction }: Props) {
  const { lang, pick } = useI18n();
  const titleId = useId();
  const confirmationId = useId();
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [confirmationBalance, setConfirmationBalance] = useState<number | null>(null);
  const bankruptcyButton = useRef<HTMLButtonElement>(null);
  const keepPlayingButton = useRef<HTMLButtonElement>(null);
  const debtor = gameState.players[gameState.activePlayerIndex];
  const debtorName = localizeBotName(debtor.name, lang);
  const confirming = confirmationBalance === debtor.balance;
  useEffect(() => {
    if (confirming) keepPlayingButton.current?.focus();
  }, [confirming]);

  const recovery = getDebtRecovery(gameState);
  if (!recovery) return null;
  const { shortfall, maxProceeds, recommended, options } = recovery;
  const ready = shortfall === 0;
  const creditorPlayer = gameState.players.find(player => player.id === debt.creditorId);
  const creditorName = debt.creditorId === 'BANK'
    ? pick({ en: 'Bank', vi: 'Ngân hàng', ko: '은행', zh: '银行' })
    : creditorPlayer
      ? localizeBotName(creditorPlayer.name, lang)
      : pick({ en: 'Creditor', vi: 'Chủ nợ', ko: '채권자', zh: '债权人' });
  const partnerId = debt.charterRent?.type === 'SPLIT' ? debt.charterRent.partnerId : null;
  const partner = gameState.players.find(player => player.id === partnerId && !player.isBankrupt);
  const partnerName = partner ? localizeBotName(partner.name, lang) : '';
  const partnerShare = Math.floor(debt.amount / 2);
  const firstOption = recommended ?? options[0];
  const otherOptions = options.filter(option => option !== firstOption);

  function submit(action: GameAction) {
    if (!canAct || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setConfirmationBalance(null);
    const release = () => {
      inFlight.current = false;
      setPending(false);
    };
    onAction(action, release, release);
  }

  function cancelBankruptcy() {
    setConfirmationBalance(null);
    bankruptcyButton.current?.focus();
  }

  function renderOption(option: DebtRecoveryOption) {
    const tileId = option.action.tileId;
    const property = gameState.properties[tileId];
    const sale = option.action.type === 'SELL_CONTAINER';
    return (
      <button type="button" className="debt-option" key={tileId} data-debt-tile={tileId}
        onClick={() => submit(option.action)} disabled={pending}>
        {sale ? <Container aria-hidden="true" /> : <Landmark aria-hidden="true" />}
        <span><strong>{localizeTileName(tileId, lang)}</strong>
          <small>
            {sale
              ? pick({
                  en: `Sell 1 container · Lv.${property.containerLevel} → ${property.containerLevel - 1}`,
                  vi: `Bán 1 container · Cấp ${property.containerLevel} → ${property.containerLevel - 1}`,
                  ko: `컨테이너 1개 매각 · Lv.${property.containerLevel} → ${property.containerLevel - 1}`,
                  zh: `出售 1 个集装箱 · 等级 ${property.containerLevel} → ${property.containerLevel - 1}`,
                })
              : pick({
                  en: 'Mortgage · Stops collecting rent',
                  vi: 'Thế chấp · Dừng thu cước',
                  ko: '저당 · 통행료 징수 중단',
                  zh: '抵押 · 暂停收取通行费',
                })}
          </small>
          {sale && property.hasGreenFleet && (
            <small className="debt-option-impact">
              {pick({ en: 'Loses Green Fleet badge', vi: 'Mất huy hiệu Tàu xanh', ko: '친환경 선대 배지 상실', zh: '失去绿色船队徽章' })}
            </small>
          )}
        </span>
        <b>+{money(option.proceeds)}</b>
      </button>
    );
  }

  return (
    <section className="chart-action-panel debt-rescue" aria-labelledby={titleId} data-covered={ready}>
      <header className="debt-heading">
        <div className="debt-title"><LifeBuoy size={17} aria-hidden="true" />
          <h3 id={titleId}>
            {canAct
              ? pick({ en: 'Settle Debt', vi: 'Xử lý công nợ', ko: '부채 정산', zh: '债务处理' })
              : pick({ en: `${debtorName}'s Debt`, vi: `Công nợ của ${debtorName}`, ko: `${debtorName}의 부채`, zh: `${debtorName} 的债务` })}
          </h3></div>
        <div className="debt-due">
          <span>{pick({ en: 'Amount due', vi: 'Khoản phải trả', ko: '납부 금액', zh: '应付金额' })}</span>
          <strong>{money(debt.amount)}</strong>
        </div>
        <p>{localizeServerReason(debt.reason, lang)}</p>
        <p>
          {pick({
            en: <>Pay to <b>{creditorName}</b>{partner && <> ({money(debt.amount - partnerShare)}) and <b>{partnerName}</b> ({money(partnerShare)})</>}</>,
            vi: <>Trả cho <b>{creditorName}</b>{partner && <> ({money(debt.amount - partnerShare)}) và <b>{partnerName}</b> ({money(partnerShare)})</>}</>,
            ko: <><b>{creditorName}</b>에게 지급{partner && <> ({money(debt.amount - partnerShare)}) 및 <b>{partnerName}</b> ({money(partnerShare)})</>}</>,
            zh: <>支付给 <b>{creditorName}</b>{partner && <> ({money(debt.amount - partnerShare)}) 及 <b>{partnerName}</b> ({money(partnerShare)})</>}</>,
          })}
        </p>
      </header>
      <div className="debt-funds" role="status" aria-atomic="true">
        <dl>
          <div>
            <dt>{pick({ en: 'Cash', vi: 'Tiền mặt', ko: '보유 현금', zh: '现金' })}</dt>
            <dd>{money(debtor.balance)}</dd>
          </div>
          <div>
            <dt>
              {ready
                ? pick({ en: 'After payment', vi: 'Sau thanh toán', ko: '정산 후 잔액', zh: '支付后余额' })
                : pick({ en: 'Shortfall', vi: 'Còn thiếu', ko: '부족 금액', zh: '尚缺' })}
            </dt>
            <dd>{money(ready ? debtor.balance - debt.amount : shortfall)}</dd>
          </div>
        </dl>
        <div className="debt-gauge" aria-hidden="true">
          <span className="debt-gauge-fill" style={{ transform: `scaleX(${Math.min(1, Math.max(0, debtor.balance / Math.max(1, debt.amount)))})` }} />
        </div>
      </div>
      {canAct && (
        <>
          {!ready && (
            <div className="debt-sources">
              {shortfall > maxProceeds && (
                <p className="debt-limit">
                  {options.length
                    ? pick({
                        en: `Even after raising all ${money(maxProceeds)} from assets, you are still short ${money(shortfall - maxProceeds)}.`,
                        vi: `Dù huy động hết ${money(maxProceeds)} từ tài sản, bạn vẫn thiếu ${money(shortfall - maxProceeds)}.`,
                        ko: `모든 자산에서 ${money(maxProceeds)}을(를) 조달해도 ${money(shortfall - maxProceeds)}이(가) 부족합니다.`,
                        zh: `即使从资产筹集全部 ${money(maxProceeds)}，仍缺少 ${money(shortfall - maxProceeds)}。`,
                      })
                    : pick({
                        en: 'No assets left to sell containers or mortgage.',
                        vi: 'Bạn không còn tài sản có thể bán container hoặc thế chấp.',
                        ko: '컨테이너를 매각하거나 저당할 자산이 남아 있지 않습니다.',
                        zh: '没有剩余可出售集装箱或抵押的资产。',
                      })}
                </p>
              )}
              {firstOption && <>
                <h4>
                  {recommended
                    ? pick({ en: 'Suggested liquidation', vi: 'Gợi ý huy động vốn', ko: '추천 자금 조달', zh: '建议筹资方式' })
                    : pick({ en: 'Available assets', vi: 'Tài sản có thể huy động', ko: '조달 가능한 자산', zh: '可筹资资产' })}
                </h4>
                {renderOption(firstOption)}
              </>}
              {otherOptions.length > 0 && (
                <details className="debt-alternatives">
                  <summary>
                    <ChevronDown size={14} aria-hidden="true" />
                    {pick({
                      en: `Other assets (${otherOptions.length})`,
                      vi: `Tài sản khác (${otherOptions.length})`,
                      ko: `기타 자산 (${otherOptions.length})`,
                      zh: `其他资产 (${otherOptions.length})`,
                    })}
                  </summary>
                  <div>{otherOptions.map(renderOption)}</div>
                </details>
              )}
            </div>
          )}
          <div className="debt-payment">
            <button type="button" className="chart-button chart-button-primary debt-settle" disabled={!ready || pending}
              onClick={() => submit({ type: 'SETTLE_DEBT' })}>
              {ready ? <CircleCheck aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
              {pick({
                en: `Pay ${money(debt.amount)}`,
                vi: `Thanh toán ${money(debt.amount)}`,
                ko: `${money(debt.amount)} 지급`,
                zh: `支付 ${money(debt.amount)}`,
              })}
            </button>
            <p>
              {ready
                ? pick({
                    en: 'When time expires, the debt will be settled automatically.',
                    vi: 'Hết giờ, khoản nợ sẽ tự động được thanh toán.',
                    ko: '시간이 종료되면 부채가 자동으로 정산됩니다.',
                    zh: '时间耗尽后将自动结清债务。',
                  })
                : pick({
                    en: 'If you are still short when time expires, you will go bankrupt.',
                    vi: 'Nếu vẫn thiếu tiền khi hết giờ, bạn sẽ phá sản.',
                    ko: '시간 종료 시에도 자금이 부족하면 파산하게 됩니다.',
                    zh: '若超时后仍资金不足，你将破产。',
                  })}
            </p>
          </div>
          <div className="debt-exit">
            <button type="button" ref={bankruptcyButton} className="debt-bankruptcy"
              aria-expanded={confirming} aria-controls={confirmationId} disabled={pending}
              onClick={() => setConfirmationBalance(debtor.balance)}>
              {pick({ en: 'Declare Bankruptcy', vi: 'Tuyên bố phá sản', ko: '파산 선언', zh: '宣布破产' })}
            </button>
            {confirming && (
              <div id={confirmationId} className="debt-confirmation" role="group"
                aria-label={pick({ en: 'Confirm bankruptcy', vi: 'Xác nhận phá sản', ko: '파산 확인', zh: '确认破产' })}
                onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); cancelBankruptcy(); } }}>
                <p>
                  {pick({
                    en: 'You will be eliminated and forfeit all assets. This action cannot be undone.',
                    vi: 'Bạn sẽ bị loại khỏi ván và mất toàn bộ tài sản. Quyết định này không thể hoàn tác.',
                    ko: '게임에서 탈락하고 모든 자산을 잃게 됩니다. 이 결정은 되돌릴 수 없습니다.',
                    zh: '你将被淘汰并失去全部资产。此决定不可撤销。',
                  })}
                </p>
                <div>
                  <button type="button" ref={keepPlayingButton} className="chart-button" onClick={cancelBankruptcy}>
                    {pick({ en: 'Go Back', vi: 'Quay lại', ko: '돌아가기', zh: '返回' })}
                  </button>
                  <button type="button" className="chart-button chart-button-danger debt-confirm"
                    onClick={() => submit({ type: 'DECLARE_BANKRUPTCY' })}>
                    {pick({ en: 'Confirm Bankruptcy', vi: 'Xác nhận phá sản', ko: '파산 확정', zh: '确认破产' })}
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
