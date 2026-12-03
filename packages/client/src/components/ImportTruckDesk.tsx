import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Truck } from 'lucide-react';
import {
  BOARD_TILES, getImportTruckReservation, getImportTruckThroughRound, getReserveImportTruckAction,
  type GameAction, type GameState, type ReserveImportTruckAction,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
import './import-truck-desk.css';

interface Props {
  state: GameState;
  playerId: string;
  myPlayerId: string | null;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
  surface?: 'desk' | 'quay';
}

export function ImportTruckDesk({ state, playerId, myPlayerId, onAction, surface = 'desk' }: Props) {
  const { lang, pick } = useI18n();
  const focusOnAcceptance = useRef<string | null>(null);
  const receipt = useRef<HTMLElement>(null);
  const player = state.players.find(p => p.id === playerId);
  const booking = player?.cargo;
  const appointment = getImportTruckReservation(state, playerId);
  const action = playerId === myPlayerId ? getReserveImportTruckAction(state, playerId) : null;
  const manifest = [state.roomId, playerId, booking?.bookingId, booking?.destinationTileId].join('/');
  const held = !!appointment;
  useEffect(() => {
    if (held && playerId === myPlayerId && focusOnAcceptance.current === manifest) {
      focusOnAcceptance.current = null;
      receipt.current?.focus({ preventScroll: true });
    }
  }, [held, manifest, playerId, myPlayerId]);

  if (!player || booking?.kind !== 'laden' || (!appointment && !action)) return null;
  const tile = BOARD_TILES[booking.destinationTileId];
  const port = localizeTileName(booking.destinationTileId, lang);
  const demand = state.logistics!.ports[tile.id].demand;
  const displayPlayer = localizeBotName(player.name, lang);
  if (appointment) return <section ref={receipt} tabIndex={-1} className="import-appointment import-appointment-held"
    data-truck-appointment="held" data-surface={surface} aria-label={pick({
      en: `Import truck reserved at ${port}`,
      vi: `Xe nhận đã giữ tại ${port}`,
      ko: `${port}에 예약된 인수 트럭`,
      zh: `已在${port}预留提货卡车`,
    })}>
    <Truck aria-hidden="true" />
    <div><strong>{pick({
      en: `Import truck reserved at ${port}`,
      vi: `Xe nhận đã giữ tại ${port}`,
      ko: `${port}에 예약된 인수 트럭`,
      zh: `已在${port}预留提货卡车`,
    })}</strong>
      <p>{pick({
        en: <>{displayPlayer} holds 1 truck through round <b>{appointment.throughRound}</b>. Berth has {demand} public truck(s) left.</>,
        vi: <>{displayPlayer} giữ 1 xe đến hết vòng <b>{appointment.throughRound}</b>. Bến còn {demand} xe nhận công cộng.</>,
        ko: <>{displayPlayer}이(가) 라운드 <b>{appointment.throughRound}</b>까지 트럭 1대를 예약했습니다. 부두 공용 트럭 {demand}대 남음.</>,
        zh: <>{displayPlayer}预留 1 辆卡车至第 <b>{appointment.throughRound}</b> 回合末。港口剩余 {demand} 辆公共提货卡车。</>,
      })}</p>
    </div>
  </section>;
  if (!action) return null;
  return <ImportTruckProposal key={`${manifest}/${action.revision}`}
    action={action} port={port} demand={demand} throughRound={getImportTruckThroughRound(state)}
    reeferDueRound={booking.reeferDueRound} surface={surface} onAction={onAction}
    onKeyboardConfirm={() => { focusOnAcceptance.current = manifest; }} />;
}

interface ProposalProps {
  action: ReserveImportTruckAction;
  port: string;
  demand: number;
  throughRound: number;
  reeferDueRound?: number;
  surface: Props['surface'];
  onAction: Props['onAction'];
  onKeyboardConfirm: () => void;
}

function ImportTruckProposal({ action, port, demand, throughRound, reeferDueRound, surface, onAction, onKeyboardConfirm }: ProposalProps) {
  const { pick } = useI18n();
  const termsId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  function confirm(fromKeyboard: boolean) {
    if (!open || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    if (fromKeyboard) onKeyboardConfirm();
    // A new revision replaces this proposal. A refusal lets the captain retry it.
    onAction(action, () => {
      inFlight.current = false;
      setBusy(false);
    });
  }

  return <section className="import-appointment" data-truck-appointment="available" data-surface={surface}
    aria-label={pick({ en: 'Reserve import pickup truck', vi: 'Giữ xe nhận hàng nhập', ko: '수입 인수 트럭 예약', zh: '预留进口提货卡车' })}>
    <button type="button" className="appointment-toggle" data-appointment-preview aria-expanded={open}
      aria-controls={termsId} disabled={busy} onClick={() => setOpen(!open)}>
      <Truck aria-hidden="true" /><span>{pick({
        en: <>Reserve truck at <strong>{port}</strong></>,
        vi: <>Giữ xe nhận tại <strong>{port}</strong></>,
        ko: <><strong>{port}</strong>에서 트럭 예약</>,
        zh: <>在<strong>{port}</strong>预留卡车</>,
      })}</span><ChevronDown aria-hidden="true" />
    </button>
    <div hidden={!open} id={termsId}>{open && <div className="appointment-terms">
      <dl><div><dt>{pick({ en: 'Public trucks', vi: 'Xe nhận công cộng', ko: '공용 트럭', zh: '公共提货车' })}</dt><dd data-appointment-demand>{demand} → {demand - 1}</dd></div>
        <div><dt>{pick({ en: 'Held through', vi: 'Thời hạn giữ', ko: '유지 기한', zh: '预留期限' })}</dt><dd>{pick({
          en: `End of round ${throughRound}`,
          vi: `Hết vòng ${throughRound}`,
          ko: `라운드 ${throughRound} 종료까지`,
          zh: `至第 ${throughRound} 回合末`,
        })}</dd></div></dl>
      <p>{pick({
        en: 'Each captain may reserve one truck per match. Diverting or letting it expire returns the truck to the berth. Freight is paid upon discharge.',
        vi: 'Mỗi thuyền trưởng được giữ xe một lần trong ván. Đổi cảng dỡ hoặc hết hạn sẽ trả xe cho bến. Cước được trả khi dỡ hàng.',
        ko: '선장당 경기 중 한 번만 트럭을 예약할 수 있습니다. 양하항을 변경하거나 기한이 지나면 트럭이 반납됩니다. 운임은 양하 시 지급됩니다.',
        zh: '每位船长每局仅可预留一次卡车。更改卸货港或到期后将退还港口。运费在卸货时结算。',
      })}</p>
      {reeferDueRound !== undefined && <p>{pick({
        en: `This cargo’s reefer deadline remains round ${reeferDueRound}.`,
        vi: `Hạn giao lạnh của lô này vẫn là vòng ${reeferDueRound}.`,
        ko: `이 화물의 냉동 인도 기한은 여전히 라운드 ${reeferDueRound}입니다.`,
        zh: `该批货物的冷链截止回合仍为第 ${reeferDueRound} 回合。`,
      })}</p>}
      <button type="button" className="appointment-confirm" data-appointment-confirm disabled={busy}
        onClick={event => confirm(event.detail === 0)}>{pick({
          en: `Confirm 1 truck at ${port}`,
          vi: `Xác nhận giữ 1 xe tại ${port}`,
          ko: `${port}에서 트럭 1대 예약 확정`,
          zh: `确认在${port}预留 1 辆卡车`,
        })}</button>
    </div>}</div>
  </section>;
}
