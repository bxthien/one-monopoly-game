import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Flag, Navigation, Route, Ship, Truck } from 'lucide-react';
import { isFinalLogisticsRound, type GameAction, type GameState } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { type Submit } from './CargoBookingForm.js';
import { getFinalPortCallOptions } from './finalPortCall.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeTileName } from '../i18n/helpers.js';
import './final-port-call.css';

interface Props {
  state: GameState;
  playerId: string;
  busy: boolean;
  submit: Submit;
  remainingSeconds?: number;
}

type Option = ReturnType<typeof getFinalPortCallOptions>[number];

function getOperation(kind: Option['kind'], lang: Language) {
  switch (kind) {
    case 'unload':
      return {
        icon: Truck,
        label: pickText(lang, { en: 'Discharge', vi: 'Dỡ hàng', ko: '양하', zh: '卸货' }),
        detail: pickText(lang, {
          en: 'Deliver cargo at the current berth.',
          vi: 'Giao lô hàng tại bến hiện tại.',
          ko: '현재 부두에서 화물을 인도합니다.',
          zh: '在当前泊位交付货物。',
        }),
      };
    case 'sail':
      return {
        icon: Ship,
        label: pickText(lang, { en: 'Depart', vi: 'Khởi hành', ko: '출항', zh: '启航' }),
        detail: pickText(lang, {
          en: 'When berthed, choose discharge to collect freight.',
          vi: 'Khi tàu cập bến, chọn dỡ hàng để nhận cước.',
          ko: '입항 후 양하를 선택해 운임을 수령하세요.',
          zh: '靠泊后选择卸货以收取运费。',
        }),
      };
    case 'feeder':
      return {
        icon: Navigation,
        label: pickText(lang, { en: 'Use feeder sailing', vi: 'Dùng chuyến nối cảng', ko: '피더 항해 사용', zh: '使用支线接驳' }),
        detail: pickText(lang, {
          en: 'Use your single feeder sailing, then discharge on arrival.',
          vi: 'Dùng chuyến nối duy nhất, rồi dỡ hàng khi cập bến.',
          ko: '단 한 번의 피더 항해를 사용한 뒤 입항 시 양하하세요.',
          zh: '使用唯一支线接驳，靠泊后卸货。',
        }),
      };
    case 'redirect':
      return {
        icon: Route,
        label: pickText(lang, { en: 'Change discharge port', vi: 'Đổi cảng dỡ', ko: '양하항 변경', zh: '更改卸货港' }),
        detail: pickText(lang, {
          en: 'Amend waybill to the current berth, then choose discharge.',
          vi: 'Đổi vận đơn sang bến hiện tại, rồi chọn dỡ hàng.',
          ko: '운송장을 현재 부두로 정정한 뒤 양하를 선택하세요.',
          zh: '将提单改至当前泊位，然后选择卸货。',
        }),
      };
  }
}

function DeliveryOption({ option, busy, choose }: { option: Option; busy: boolean; choose: (action: GameAction) => void }) {
  const { lang, pick } = useI18n();
  const name = localizeTileName(option.tileId, lang);
  const { icon: Icon, label, detail } = getOperation(option.kind, lang);
  return <section className="final-call-option" data-final-call-option={option.kind} aria-label={`${label} · ${name}`}>
    <div className="final-call-port"><h3>{name}</h3><strong data-final-call-total={option.total}>+${option.total}M</strong></div>
    <div className="final-call-projection"><span>{pick({ en: '+1 delivered', vi: '+1 lô đã giao', ko: '+1건 인도', zh: '+1 批已交付' })}</span>
      <span data-final-call-rank={option.projectedRank} data-current-rank={option.currentRank}>
        {pick({
          en: `Rank ${option.currentRank} → ${option.projectedRank}`,
          vi: `Hạng ${option.currentRank} → ${option.projectedRank}`,
          ko: `순위 ${option.currentRank} → ${option.projectedRank}`,
          zh: `排名 ${option.currentRank} → ${option.projectedRank}`,
        })}
      </span>
    </div>
    <p>{detail}</p>
    <button type="button" className="final-call-act" data-final-call-action={option.kind} data-final-call-tile={option.tileId}
      disabled={busy} onClick={() => choose(option.action)} aria-label={`${label} · ${name}`}>
      <Icon aria-hidden="true" />{label}
    </button>
  </section>;
}

function EndTurnControl({ state, options, busy, submit, remainingSeconds }: Omit<Props, 'playerId'> & { options: readonly Option[] }) {
  const { lang, pick } = useI18n();
  const [reviewing, setReviewing] = useState(false);
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const cargo = state.players[state.activePlayerIndex].cargo;
  const final = isFinalLogisticsRound(state);
  const pass = state.phase === 'AWAITING_SAIL';
  const open = reviewing && options.length > 0 && !!cargo;

  useLayoutEffect(() => {
    if (open) heading.current?.focus({ preventScroll: true });
  }, [open]);

  function choose(action: GameAction) {
    if (!busy) submit(action, () => setReviewing(false));
  }
  return <>
    <button type="button" className={`chart-button freight-end${pass ? ' freight-pass' : ''}`}
      data-cargo-action="END_TURN" data-final-call-open={options.length > 0 || undefined}
      aria-haspopup={options.length ? 'dialog' : undefined} disabled={busy}
      onClick={() => options.length ? setReviewing(true) : submit({ type: 'END_TURN' })}>
      <Flag aria-hidden="true" />{pass
        ? pick({ en: 'Skip sailing · End turn', vi: 'Không đi chuyến này · Kết thúc lượt', ko: '이번 항해 건너뛰기 · 턴 종료', zh: '本回合不出航 · 结束回合' })
        : pick({ en: 'End turn', vi: 'Kết thúc lượt', ko: '턴 종료', zh: '结束回合' })}
    </button>
    {open && <BoardDialog labelledBy={headingId} onClose={() => setReviewing(false)}>
      <div className="final-port-call" data-final-call-dialog={final ? 'final' : 'reefer'}>
        <header className="final-call-heading">
          <div className="final-call-line"><span><Flag aria-hidden="true" />{pick({
            en: `Round ${state.turnCount}`,
            vi: `Vòng ${state.turnCount}`,
            ko: `라운드 ${state.turnCount}`,
            zh: `第 ${state.turnCount} 回合`,
          })}</span>
            {remainingSeconds !== undefined && <time dateTime={`PT${remainingSeconds}S`} aria-live="off"
              aria-label={pick({
                en: `${remainingSeconds} seconds left in your turn`,
                vi: `Lượt của bạn còn ${remainingSeconds} giây`,
                ko: `턴 종료까지 ${remainingSeconds}초 남음`,
                zh: `你的回合还剩 ${remainingSeconds} 秒`,
              })} data-final-call-time={remainingSeconds}>{pick({
                en: `${remainingSeconds}s left`,
                vi: `Còn ${remainingSeconds} giây`,
                ko: `${remainingSeconds}초 남음`,
                zh: `剩余 ${remainingSeconds} 秒`,
              })}</time>}
          </div>
          <h2 ref={heading} tabIndex={-1} id={headingId}>{final
            ? pick({ en: 'Your final turn', vi: 'Lượt cuối của bạn', ko: '마지막 턴입니다', zh: '你的最后回合' })
            : pick({ en: 'Reefer cargo due', vi: 'Lô lạnh đến hạn giao', ko: '냉동 화물 인도 기한', zh: '冷链货物即将到期' })}</h2>
          <div className="final-call-booking"><span>{pick({ en: 'Waybill', vi: 'Vận đơn', ko: '운송장', zh: '提单' })}</span> {localizeTileName(cargo.originTileId, lang)}
            <ArrowRight aria-label={pick({ en: 'to', vi: 'đến', ko: '도착', zh: '至' })} />{localizeTileName(cargo.destinationTileId, lang)}</div>
        </header>
        <div className="final-call-body">
          <p className="final-call-advice">{final
            ? pick({
                en: 'You can still deliver this cargo on your final turn. If you end your turn now, cargo aboard will not count toward the final score.',
                vi: 'Bạn còn có thể giao lô này trong lượt cuối. Nếu kết thúc lượt bây giờ, lô trên tàu sẽ không được tính vào kết quả ván.',
                ko: '마지막 턴에 이 화물을 인도할 수 있습니다. 지금 턴을 종료하면 선적된 화물은 최종 결과에 포함되지 않습니다.',
                zh: '你仍可在最后回合交付这批货物。若现在结束回合，船上货物将不计入最终成绩。',
              })
            : pick({
                en: <>Ending your turn with reefer cargo aboard forfeits the <strong>${options[0].expiringReeferBonus}M</strong> on-time bonus.</>,
                vi: <>Kết thúc lượt với lô lạnh trên tàu sẽ mất <strong>${options[0].expiringReeferBonus}M</strong> phụ phí giao đúng vòng.</>,
                ko: <>냉동 화물을 실은 채 턴을 종료하면 정시 인도 할증 <strong>${options[0].expiringReeferBonus}M</strong>를 잃게 됩니다.</>,
                zh: <>携带冷链货物结束回合将失去 <strong>${options[0].expiringReeferBonus}M</strong> 准时附加费。</>,
              })}</p>
          <p className="final-call-condition">{pick({
            en: 'Projected freight and rank after discharge, assuming other captains’ results remain unchanged.',
            vi: 'Cước và thứ hạng dự kiến sau khi dỡ hàng, nếu kết quả của các đội khác giữ nguyên.',
            ko: '다른 선장의 결과가 변하지 않는다고 가정한 양하 후 예상 운임과 순위입니다.',
            zh: '假设其他船长成绩不变，卸货后的预计运费与排名。',
          })}</p>
          <div className="final-call-options">
            {options.map(option => <DeliveryOption key={`${option.kind}/${option.tileId}`} option={option} busy={busy} choose={choose} />)}
          </div>
        </div>
        <footer className="final-call-footer">
          <button type="button" data-final-call-cancel onClick={() => setReviewing(false)}>{pick({ en: 'Back', vi: 'Quay lại', ko: '돌아가기', zh: '返回' })}</button>
          <button type="button" data-final-call-end disabled={busy} onClick={() => choose({ type: 'END_TURN' })}>
            {pick({
              en: 'End turn, keep cargo aboard',
              vi: 'Kết thúc lượt, giữ hàng trên tàu',
              ko: '화물 유지하고 턴 종료',
              zh: '结束回合，保留船上货物',
            })}
          </button>
        </footer>
      </div>
    </BoardDialog>}
  </>;
}

export function FinalPortCallEnd({ state, playerId, busy, submit, remainingSeconds }: Props) {
  const options = useMemo(() => getFinalPortCallOptions(state, playerId), [state, playerId]);
  const player = state.players[state.activePlayerIndex];
  if (!state.gameStarted || state.mode !== 'logistics' || state.winnerId || !player || player.id !== playerId ||
    player.isBankrupt || (state.phase !== 'END_OF_TURN' && state.phase !== 'AWAITING_SAIL')) return null;
  // A new turn or command invalidates the open review, including after a timer ends the turn.
  const scope = [state.roomId, playerId, state.turnCount, state.phase, player.position, player.cargo?.bookingId,
    player.cargo?.destinationTileId, state.cargoRevision ?? 0, options.length].join('/');
  return <EndTurnControl key={scope} state={state} options={options} busy={busy} submit={submit} remainingSeconds={remainingSeconds} />;
}
