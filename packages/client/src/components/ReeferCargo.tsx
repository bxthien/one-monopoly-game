import { REEFER_ON_TIME_BONUS, getFeederRoutes, getReeferBonus, hasReeferSlot, isReeferPort, type CargoBooking, type GameState } from '@one-monopoly/shared';
import { Snowflake } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.js';
import './reefer-cargo.css';

export function ReeferBookingTerms({ state, tileId, destinationTileId }: {
  state: GameState; tileId: number; destinationTileId?: number;
}) {
  const { pick } = useI18n();
  let message: string;
  if (!isReeferPort(tileId)) {
    message = pick({
      en: 'This berth has no cold storage for loading reefer cargo.',
      vi: 'Bến này không có kho lạnh để xếp hàng.',
      ko: '이 부두에는 냉동 화물을 선적할 냉동 창고가 없습니다.',
      zh: '该泊位没有冷库，无法装运冷链货。',
    });
  } else if (!hasReeferSlot(state, tileId)) {
    message = pick({
      en: 'This berth’s reefer slot is already taken. A new slot opens next round.',
      vi: 'Suất xếp lạnh ở bến này đã có tàu nhận. Bến mở suất mới vào vòng sau.',
      ko: '이 부두의 냉동 선적 슬롯이 이미 사용되었습니다. 다음 라운드에 새 슬롯이 열립니다.',
      zh: '该泊位的冷链装船名额已被占用，下回合将重新开放。',
    });
  } else if (!state.logistics?.ports[tileId].supply) {
    message = pick({
      en: 'No export cargo left at this berth to stuff into a reefer container.',
      vi: 'Bến đã hết hàng xuất để xếp vào container lạnh.',
      ko: '냉동 컨테이너에 적입할 수출 화물이 이 부두에 남아 있지 않습니다.',
      zh: '该泊位已无出口货可装入冷链箱。',
    });
  } else if (destinationTileId === undefined) {
    message = pick({
      en: 'No reefer-equipped destination port currently has a receiving slot.',
      vi: 'Chưa có bến kho lạnh nào còn chỗ nhận hàng.',
      ko: '현재 수하 슬롯이 남은 냉동 창고 항구가 없습니다.',
      zh: '目前没有带冷库的目的港有空余收货位。',
    });
  } else if (state.logistics.hasSailed) {
    const reachable = getFeederRoutes(state, state.players[state.activePlayerIndex].id).some(route => route.tileId === destinationTileId);
    message = reachable
      ? pick({
          en: `Use feeder sailing to discharge on round ${state.turnCount} and earn +$${REEFER_ON_TIME_BONUS}M.`,
          vi: `Dùng chuyến nối cảng để dỡ trong vòng ${state.turnCount} và nhận thêm $${REEFER_ON_TIME_BONUS}M.`,
          ko: `피더 항해로 라운드 ${state.turnCount} 내에 양하하면 +$${REEFER_ON_TIME_BONUS}M를 추가로 받습니다.`,
          zh: `使用支线接驳在第 ${state.turnCount} 回合内卸货，可额外获得 $${REEFER_ON_TIME_BONUS}M。`,
        })
      : pick({
          en: 'Your vessel can only reach this port from next round. Late delivery still earns freight, with $0M reefer bonus.',
          vi: 'Tàu chỉ có thể tới đích này từ vòng sau. Giao muộn vẫn nhận cước, phụ phí lạnh $0M.',
          ko: '이 목적지에는 다음 라운드부터 도달할 수 있습니다. 지연 인도 시 운임은 받지만 냉동 할증은 $0M입니다.',
          zh: '船舶最早下回合才能抵达该港。逾期交付仍可收取运费，冷链附加费为 $0M。',
        });
  } else {
    message = pick({
      en: `Berth offers one reefer slot per round. Deliver on round ${state.turnCount} to earn +$${REEFER_ON_TIME_BONUS}M.`,
      vi: `Bến chỉ có một suất xếp lạnh mỗi vòng. Giao trong vòng ${state.turnCount} để nhận thêm $${REEFER_ON_TIME_BONUS}M.`,
      ko: `부두당 라운드별 냉동 슬롯은 1개입니다. 라운드 ${state.turnCount} 내에 인도하면 +$${REEFER_ON_TIME_BONUS}M를 추가로 받습니다.`,
      zh: `每个泊位每回合仅提供一个冷链装船名额。在第 ${state.turnCount} 回合交付可额外获得 $${REEFER_ON_TIME_BONUS}M。`,
    });
  }
  return <p className="reefer-terms"><Snowflake aria-hidden="true" /><span>{message}</span></p>;
}

export function ReeferDeadline({ booking, round }: { booking: CargoBooking; round: number }) {
  const { pick } = useI18n();
  if (booking.reeferDueRound === undefined) return null;
  const bonus = getReeferBonus(booking, round);
  return <p className="reefer-terms" data-reefer-due={booking.reeferDueRound}>
    <Snowflake aria-hidden="true" /><span>{bonus
      ? pick({
          en: <>Discharge on round <strong>{booking.reeferDueRound}</strong> for a <strong>+${bonus}M</strong> reefer bonus.</>,
          vi: <>Dỡ trong vòng <strong>{booking.reeferDueRound}</strong> để nhận phụ phí lạnh <strong>+${bonus}M</strong>.</>,
          ko: <>라운드 <strong>{booking.reeferDueRound}</strong> 내에 양하하면 냉동 할증 <strong>+${bonus}M</strong>를 받습니다.</>,
          zh: <>在第 <strong>{booking.reeferDueRound}</strong> 回合卸货可获得冷链附加费 <strong>+${bonus}M</strong>。</>,
        })
      : pick({
          en: <>Reefer deadline (round {booking.reeferDueRound}) has passed. You can still discharge and collect freight.</>,
          vi: <>Đã qua hạn giao lạnh ở vòng {booking.reeferDueRound}. Vẫn có thể dỡ hàng và nhận cước.</>,
          ko: <>냉동 인도 기한(라운드 {booking.reeferDueRound})이 지났습니다. 양하 및 운임 수령은 여전히 가능합니다.</>,
          zh: <>已过冷链交付期限（第 {booking.reeferDueRound} 回合），仍可卸货并收取运费。</>,
        })}</span>
  </p>;
}

export function ReeferReceipt({ bonus }: { bonus?: number }) {
  const { pick } = useI18n();
  if (bonus === undefined) return null;
  return <p className="reefer-receipt" data-reefer-paid={bonus}><Snowflake aria-hidden="true" />
    <span>{bonus
      ? pick({
          en: <>On-time reefer delivery <strong>+${bonus}M</strong></>,
          vi: <>Giao lạnh đúng hạn <strong>+${bonus}M</strong></>,
          ko: <>냉동 정시 인도 <strong>+${bonus}M</strong></>,
          zh: <>冷链准时交付 <strong>+${bonus}M</strong></>,
        })
      : pick({
          en: 'Delivered after reefer deadline · $0M bonus',
          vi: 'Giao sau hạn lạnh · phụ phí $0M',
          ko: '냉동 기한 경과 인도 · 할증 $0M',
          zh: '逾期冷链交付 · 附加费 $0M',
        })}</span>
  </p>;
}
