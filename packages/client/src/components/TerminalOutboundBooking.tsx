import { useRef, useState } from 'react';
import {
  BACKHAUL_BONUS, getAcceptBackhaulAction, getCargoBookings, isFinalLogisticsRound,
  type GameAction, type GameState, type Player,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeTileName } from '../i18n/helpers.js';
import { CargoBooking, getDefaultBookingService, type DestinationDraft } from './CargoBookingForm.js';
import { getPortCallCargo } from './ports/portCallCargo.js';
import './terminal-outbound-booking.css';

interface Props {
  state: GameState;
  playerId: string;
  myPlayerId: string | null;
  tileId: number;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
}

function OutboundForm({ state, player, onAction }: Pick<Props, 'state' | 'onAction'> & { player: Player }) {
  const { lang, pick } = useI18n();
  const [draft, editDraft] = useState<DestinationDraft>(() => {
    const preferred = getDefaultBookingService(state, player.id);
    const alternative = preferred === 'laden' ? 'empty' : 'laden';
    const service = getCargoBookings(state, player.id, preferred).length || !getCargoBookings(state, player.id, alternative).length
      ? preferred : alternative;
    return { service };
  });
  const inFlight = useRef<number | null>(null);
  const [submitted, setSubmitted] = useState<number | null>(null);
  const revision = state.cargoRevision ?? 0;
  const busy = submitted === revision;
  const job = player.backhaul?.originTileId === player.position ? player.backhaul : undefined;
  const accept = job && getAcceptBackhaulAction(state, player.id);
  const deadline = isFinalLogisticsRound(state) ? state.turnCount : job?.deadlineRound;
  const returnHere = job && (accept || job.status === 'active');
  if (player.cargo && (!returnHere || player.cargo.originTileId !== player.position)) return null;

  function submit(action: GameAction) {
    if ((action.type !== 'LOAD_CARGO' && action.type !== 'ACCEPT_BACKHAUL') ||
      action.revision !== revision || inFlight.current === revision) return;
    inFlight.current = revision;
    setSubmitted(revision);
    // Keep both operations locked until the accepted revision is visible.
    onAction(action, () => {
      if (inFlight.current === revision) {
        inFlight.current = null;
        setSubmitted(null);
      }
    });
  }

  const jobOrigin = job ? localizeTileName(job.originTileId, lang) : '';
  const jobDest = job ? localizeTileName(job.destinationTileId, lang) : '';
  const cargoDest = player.cargo ? localizeTileName(player.cargo.destinationTileId, lang) : '';

  return <section className="terminal-outbound-booking" data-terminal-booking={!player.cargo ? player.position : undefined}
    aria-label={player.cargo
      ? pick({ en: 'Backhaul shipment', vi: 'Chuyến hàng chiều về', ko: '복항 화물', zh: '回程货运' })
      : pick({ en: 'Quayside cargo loading', vi: 'Xếp hàng tại cầu cảng', ko: '부두 화물 선적', zh: '码头装货' })}>
    {!player.cargo && <CargoBooking terminal state={state} player={player} busy={busy} submit={submit} draft={draft} editDraft={editDraft} />}
    {returnHere && <div className="terminal-return-offer" data-terminal-backhaul={job.status}>
      <strong>{job.status === 'active'
        ? pick({ en: 'Backhaul accepted', vi: 'Đã nhận chuyến về', ko: '복항 수락됨', zh: '已接受回程' })
        : pick({ en: 'Backhaul offer', vi: 'Đề nghị chuyến về', ko: '복항 제안', zh: '回程邀约' })} · {jobOrigin} → {jobDest}</strong>
      <p>{player.lastBackhaulPaidRound !== state.turnCount
        ? pick({
          en: `Deliver the next shipment on this route before the end of round ${deadline} for +$${BACKHAUL_BONUS}M.`,
          vi: `Giao lô kế tiếp đúng tuyến trước khi hết vòng ${deadline} để nhận thêm $${BACKHAUL_BONUS}M.`,
          ko: `${deadline}라운드 종료 전까지 이 항로로 다음 화물을 인도하면 +$${BACKHAUL_BONUS}M 보너스를 받습니다.`,
          zh: `在第 ${deadline} 轮结束前按此航线交付下一批货物，可额外获得 $${BACKHAUL_BONUS}M。`,
        })
        : deadline === state.turnCount
          ? pick({
            en: 'Backhaul bonus already claimed this round. No bonus remains on this route.',
            vi: 'Vòng này đã nhận thưởng chiều về. Tuyến này không còn thưởng.',
            ko: '이번 라운드 복항 보너스를 이미 수령했습니다. 이 항로에는 남은 보너스가 없습니다.',
            zh: '本轮已领取回程奖金。该航线不再享有奖金。',
          })
          : pick({
            en: `Backhaul bonus already claimed this round. Deliver on this route in round ${state.turnCount + 1} for +$${BACKHAUL_BONUS}M.`,
            vi: `Vòng này đã nhận thưởng chiều về. Giao đúng tuyến ở vòng ${state.turnCount + 1} để nhận thêm $${BACKHAUL_BONUS}M.`,
            ko: `이번 라운드 복항 보너스를 이미 수령했습니다. ${state.turnCount + 1}라운드에 이 항로로 인도하면 +$${BACKHAUL_BONUS}M를 받습니다.`,
            zh: `本轮已领取回程奖金。第 ${state.turnCount + 1} 轮按此航线交付可额外获得 $${BACKHAUL_BONUS}M。`,
          })}</p>
      {player.cargo && player.cargo.destinationTileId !== job.destinationTileId && <p>{pick({
        en: `Cargo aboard is bound for ${cargoDest}. Change discharge port to ${jobDest} to complete the backhaul.`,
        vi: `Lô trên tàu đang đi ${cargoDest}. Đổi cảng dỡ sang ${jobDest} để giao theo chuyến về.`,
        ko: `선적된 화물이 ${cargoDest}(으)로 향하고 있습니다. 복항을 완료하려면 하역항을 ${jobDest}(으)로 변경하세요.`,
        zh: `船上货物正运往${cargoDest}。请将卸货港改至${jobDest}以完成回程交付。`,
      })}</p>}
      {accept && <button type="button" className="terminal-accept-return" data-terminal-backhaul-accept disabled={busy}
        onClick={() => submit(accept)}>{pick({
          en: `Accept backhaul to ${jobDest}`,
          vi: `Nhận chuyến về ${jobDest}`,
          ko: `${jobDest}행 복항 수락`,
          zh: `接受前往${jobDest}的回程`,
        })}</button>}
    </div>}
  </section>;
}

export function TerminalOutboundBooking({ state, playerId, myPlayerId, tileId, onAction }: Props) {
  if (myPlayerId !== playerId) return null;
  const call = getPortCallCargo(state, tileId, playerId);
  if (!call?.active) return null;
  const player = state.players[state.activePlayerIndex];
  const visit = [state.roomId, state.turnCount, playerId, tileId, player.lastDelivery?.bookingId].join('/');
  return <OutboundForm key={visit} state={state} player={player} onAction={onAction} />;
}
