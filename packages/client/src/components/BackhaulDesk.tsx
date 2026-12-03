import { BACKHAUL_BONUS, getAcceptBackhaulAction, getEmptyNeed, getImportTruckReservation, getTenderBonus, isFinalLogisticsRound, isReeferPort,
  type BackhaulJob, type GameAction, type GameState, type Player } from '@one-monopoly/shared';
import { ArrowRight, Check, CornerDownLeft } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeTileName } from '../i18n/helpers.js';
import './backhaul-desk.css';

function advice(state: GameState, captain: Player, job: BackhaulJob, lang: Language) {
  const pickup = state.logistics!.ports[job.originTileId];
  const receiver = state.logistics!.ports[job.destinationTileId];
  const laden = receiver.demand > 0 || getImportTruckReservation(state, captain.id)?.destinationTileId === job.destinationTileId ||
    getTenderBonus(state, captain.id, job.destinationTileId, 'laden') > 0;
  const empty = getEmptyNeed(receiver) > 0 || getTenderBonus(state, captain.id, job.destinationTileId, 'empty') > 0;
  const cargo = captain.cargo;
  if (cargo) {
    if (cargo.originTileId !== job.originTileId) {
      return pickText(lang, {
        en: 'Cargo aboard did not originate from the backhaul pickup port.',
        vi: 'Lô trên tàu không xuất phát từ cảng nhận hàng chiều về.',
        ko: '선적된 화물이 회항 선적항에서 출발하지 않았습니다.',
        zh: '船上货物并非从回程装货港出发。',
      });
    }
    if (cargo.reeferDueRound !== undefined && !isReeferPort(job.destinationTileId)) {
      return pickText(lang, {
        en: 'The backhaul destination cannot receive the reefer cargo aboard.',
        vi: 'Bến về không thể nhận lô lạnh trên tàu.',
        ko: '회항 목적지 항구는 선적된 냉동 화물을 받을 수 없습니다.',
        zh: '回程目的港无法接收船上的冷链货物。',
      });
    }
    if (!(cargo.kind === 'laden' ? laden : empty)) {
      return pickText(lang, {
        en: 'Destination port cannot receive the cargo aboard right now. Demand may change.',
        vi: 'Cảng đích hiện chưa thể nhận lô trên tàu. Nhu cầu có thể thay đổi.',
        ko: '목적지 항구가 현재 선적 화물을 받을 수 없습니다. 수요는 변동될 수 있습니다.',
        zh: '目的港目前无法接收船上货物，需求可能会变化。',
      });
    }
    return cargo.destinationTileId === job.destinationTileId
      ? pickText(lang, {
          en: 'Cargo aboard is already booked on the backhaul lane.',
          vi: 'Lô trên tàu đã đặt đúng tuyến về.',
          ko: '선적 화물이 이미 회항 항로로 예약되어 있습니다.',
          zh: '船上货物已预订在回程航线上。',
        })
      : pickText(lang, {
          en: 'Divert the cargo aboard to match the backhaul lane.',
          vi: 'Đổi cảng đích của lô trên tàu để khớp tuyến về.',
          ko: '회항 항로에 맞게 선적 화물의 목적지를 변경하세요.',
          zh: '更改船上货物的目的港以匹配回程航线。',
        });
  }
  const canShipLaden = pickup.supply > 0, canShipEmpty = pickup.empties > pickup.emptyTarget;
  if (canShipLaden && laden) {
    return canShipEmpty && empty
      ? pickText(lang, {
          en: 'Either export cargo or an empty container can be booked for this backhaul.',
          vi: 'Có thể đặt hàng xuất hoặc vỏ rỗng cho chiều về.',
          ko: '이 회항에 수출 화물 또는 공컨테이너를 예약할 수 있습니다.',
          zh: '此回程可预订出口货或空箱。',
        })
      : pickText(lang, {
          en: 'Export cargo and a receiving truck are currently available on this lane.',
          vi: 'Hiện có hàng xuất và xe nhận tại cảng đích.',
          ko: '현재 수출 화물과 목적지 인수 트럭이 준비되어 있습니다.',
          zh: '当前有出口货且目的港有收货卡车。',
        });
  }
  if (canShipEmpty && empty) {
    return pickText(lang, {
      en: 'Surplus empties are at the origin and empties are needed at the destination.',
      vi: 'Có vỏ rỗng dư tại bến đi và thiếu vỏ ở bến về.',
      ko: '출발항에 잉여 공컨테이너가 있고 도착항에 공컨테이너가 부족합니다.',
      zh: '起运港有富余空箱，目的港正缺空箱。',
    });
  }
  if (!canShipLaden && !canShipEmpty) {
    return pickText(lang, {
      en: 'Origin port currently has neither export cargo nor surplus empties.',
      vi: 'Bến đi hiện chưa có hàng xuất hoặc vỏ rỗng dư.',
      ko: '출발항에 현재 수출 화물이나 잉여 공컨테이너가 없습니다.',
      zh: '起运港目前既无出口货也无富余空箱。',
    });
  }
  return pickText(lang, {
    en: 'Destination port is not accepting the container type available at the origin. Demand may change.',
    vi: 'Cảng đích hiện chưa nhận loại container có sẵn ở bến đi. Nhu cầu có thể thay đổi.',
    ko: '목적지 항구가 출발항의 가용 컨테이너 유형을 받지 않고 있습니다. 수요는 변동될 수 있습니다.',
    zh: '目的港暂不接收起运港现有的集装箱类型，需求可能会变化。',
  });
}

interface Props {
  state: GameState;
  viewerId: string | null;
  busy: boolean;
  submit: (action: GameAction) => void;
}

export function BackhaulDesk({ state, viewerId, busy, submit }: Props) {
  const { lang, pick } = useI18n();
  const captain = state.players.find(player => player.id === viewerId);
  if (!state.logistics?.backhaulEnabled || !captain || (!captain.backhaul && !captain.lastBackhaul)) return null;
  const job = captain.backhaul, previous = captain.lastBackhaul;
  const accept = getAcceptBackhaulAction(state, captain.id);
  const place = (id: number) => localizeTileName(id, lang);

  return <section className="backhaul-desk" aria-label={pick({ en: 'Backhaul cargo', vi: 'Chuyến hàng chiều về', ko: '회항 화물', zh: '回程货' })}>
    {job && <div className="backhaul-job" data-backhaul-status={job.status}>
      <div className="backhaul-head"><CornerDownLeft aria-hidden="true" /><h3>{job.status === 'offered'
        ? pick({ en: 'Backhaul offer', vi: 'Đề nghị hàng chiều về', ko: '회항 화물 제안', zh: '回程货邀约' })
        : pick({ en: 'Backhaul accepted', vi: 'Đã nhận chuyến chiều về', ko: '회항 화물 수락됨', zh: '已接回程货' })}</h3><strong>+${BACKHAUL_BONUS}M</strong></div>
      <div className="backhaul-route">{place(job.originTileId)} <ArrowRight aria-label={pick({ en: 'to', vi: 'đến', ko: '도착', zh: '至' })} /> {place(job.destinationTileId)}</div>
      <p>{isFinalLogisticsRound(state)
        ? pick({
            en: `Deliver your next cargo on this lane before the match ends on round ${state.turnCount}.`,
            vi: `Giao lô kế tiếp trên tuyến này trước khi ván kết thúc ở vòng ${state.turnCount}.`,
            ko: `라운드 ${state.turnCount} 종료 전까지 이 항로로 다음 화물을 인도하세요.`,
            zh: `在第 ${state.turnCount} 回合比赛结束前，沿此航线交付下一批货物。`,
          })
        : pick({
            en: `Deliver your next cargo on this lane before the end of round ${job.deadlineRound}.`,
            vi: `Giao lô kế tiếp trên tuyến này trước khi kết thúc vòng ${job.deadlineRound}.`,
            ko: `라운드 ${job.deadlineRound} 종료 전까지 이 항로로 다음 화물을 인도하세요.`,
            zh: `在第 ${job.deadlineRound} 回合结束前，沿此航线交付下一批货物。`,
          })}</p>
      {captain.lastBackhaulPaidRound === state.turnCount && job.deadlineRound > state.turnCount &&
        <p>{pick({
          en: `Backhaul bonus already paid this round. Deliver on round ${state.turnCount + 1} to earn another $${BACKHAUL_BONUS}M.`,
          vi: `Vòng này đã nhận thưởng chiều về. Giao ở vòng ${state.turnCount + 1} để nhận thêm $${BACKHAUL_BONUS}M.`,
          ko: `이번 라운드 회항 보너스를 이미 받았습니다. 라운드 ${state.turnCount + 1}에 인도하면 $${BACKHAUL_BONUS}M를 추가로 받습니다.`,
          zh: `本回合已领取回程奖励。在第 ${state.turnCount + 1} 回合交付可再获 $${BACKHAUL_BONUS}M。`,
        })}</p>}
      <p className="backhaul-availability">{advice(state, captain, job, lang)}</p>
      {job.status === 'offered' && <div className="backhaul-sign"><span>{pick({
        en: 'Accept before ending this turn.',
        vi: 'Nhận trước khi kết thúc lượt này.',
        ko: '이번 턴이 끝나기 전에 수락하세요.',
        zh: '请在本回合结束前接受。',
      })}</span>
        {accept && <button type="button" data-cargo-action="ACCEPT_BACKHAUL" disabled={busy} onClick={() => submit(accept)}>{pick({
          en: 'Accept backhaul',
          vi: 'Nhận chuyến về',
          ko: '회항 수락',
          zh: '接受回程货',
        })}</button>}
      </div>}
    </div>}
    {previous && <p className="backhaul-result" data-backhaul-status={previous.status}>
      {previous.status === 'fulfilled' ? <Check aria-hidden="true" /> : <CornerDownLeft aria-hidden="true" />}
      <span>{place(previous.originTileId)} → {place(previous.destinationTileId)} · {previous.status === 'fulfilled'
        ? pick({ en: 'Fulfilled', vi: 'Đã hoàn tất', ko: '완료됨', zh: '已完成' })
        : pick({ en: 'Expired', vi: 'Đã hết hiệu lực', ko: '만료됨', zh: '已过期' })} · {pick({
          en: `due round ${previous.deadlineRound}`,
          vi: `hạn vòng ${previous.deadlineRound}`,
          ko: `마감 라운드 ${previous.deadlineRound}`,
          zh: `截止第 ${previous.deadlineRound} 回合`,
        })}</span>
      {previous.status === 'fulfilled' && <strong>+${BACKHAUL_BONUS}M</strong>}
    </p>}
  </section>;
}
