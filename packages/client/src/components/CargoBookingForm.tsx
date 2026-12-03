import { useEffect, useId, useRef } from 'react';
import { ArrowRight, Container, Route, Snowflake, Store, Truck } from 'lucide-react';
import {
  BOARD_TILES, getCargoBookings, getEmptyNeed, getTenderBonus,
  type CargoKind, type GameAction, type GameState, type Player,
} from '@one-monopoly/shared';
import { localizePort, portGuide } from './ports/portGuide.js';
import { ReeferBookingTerms } from './ReeferCargo.js';
import { EmptyYardImpact } from './EmptyYardImpact.js';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import './cargo-manifest.css';

export type BookingService = CargoKind | 'reefer';
export interface DestinationDraft {
  service: BookingService;
  tileId?: number;
  redirectOpen?: boolean;
  fromMarket?: boolean;
}
export interface DraftControls {
  draft: DestinationDraft;
  editDraft: (draft: DestinationDraft) => void;
  onOpenMarket: () => void;
}

export type Submit = (action: GameAction, after?: () => void) => void;
const distance = new Intl.NumberFormat('vi-VN');
export const typeName = (kind: CargoKind, lang: Language = 'vi') =>
  kind === 'empty'
    ? pickText(lang, { en: 'Empty Container', vi: 'Container rỗng', ko: '공컨테이너', zh: '空箱' })
    : pickText(lang, { en: 'Export Cargo', vi: 'Hàng xuất', ko: '수출 화물', zh: '出口货' });

export function port(id: number) {
  const tile = BOARD_TILES[id];
  return portGuide[tile.code] ?? { name: tile.name, country: '', code: tile.code };
}

export function getDefaultBookingService(state: GameState, playerId: string): CargoKind {
  const contract = state.logistics?.market?.contract;
  return contract && getTenderBonus(state, playerId, contract.destinationTileId, contract.kind) ? contract.kind : 'laden';
}

export function PortSelect({ label, value, options, onChange, purpose, onOpenMarket, focusDraft, disabled }: {
  label: string; value: number | ''; options: { tileId: number; description?: string }[];
  onChange: (id: number) => void; purpose: 'booking' | 'destination' | 'redirect' | 'terminal';
  onOpenMarket?: () => void;
  focusDraft?: DestinationDraft;
  disabled?: boolean;
}) {
  const { lang, pick } = useI18n();
  const id = useId();
  const select = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!focusDraft) return;
    // The native market dialog restores focus to its opener as it closes.
    const frame = requestAnimationFrame(() => {
      select.current?.focus({ preventScroll: true });
      select.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusDraft]);

  return (
    <div className="freight-field">
      <div className="freight-field-heading">
        <label htmlFor={id}>{label}</label>
        {onOpenMarket && <button type="button" data-cargo-market aria-haspopup="dialog" onClick={onOpenMarket}>
          <Store aria-hidden="true" />{pick({ en: 'Compare Ports', vi: 'So sánh cảng', ko: '항구 비교', zh: '比较港口' })}</button>}
      </div>
      <select id={id} ref={select} value={value} disabled={disabled} onChange={event => onChange(Number(event.target.value))}
        data-terminal-destination={purpose === 'terminal' || undefined}
        data-cargo-booking={purpose === 'booking' || undefined}
        data-cargo-destination={purpose === 'destination' || undefined}
        data-cargo-redirect={purpose === 'redirect' || undefined}>
        {value === '' && <option value="" disabled>{pick({ en: 'Choose destination port', vi: 'Chọn lại cảng đích', ko: '목적항 선택', zh: '选择目的港' })}</option>}
        {options.map(({tileId, description}) => {
          const place = port(tileId);
          const loc = localizePort(place, lang);
          return <option key={tileId} value={tileId}>
            {loc.name}{loc.country && loc.country !== loc.name ? ` · ${loc.country}` : ''}{description ? ` · ${description}` : ''}
          </option>;
        })}
      </select>
    </div>
  );
}

export function receiving(state: GameState, playerId: string, tileId: number, kind: CargoKind, langOrIsVi: Language | boolean = 'vi') {
  const lang: Language = typeof langOrIsVi === 'boolean' ? (langOrIsVi ? 'vi' : 'en') : langOrIsVi;
  const stock = state.logistics!.ports[tileId];
  const capacity = kind === 'empty' ? getEmptyNeed(stock) : stock.demand;
  const bonus = getTenderBonus(state, playerId, tileId, kind);
  const label = capacity === 0 && bonus > 0
    ? pickText(lang, { en: 'Dedicated shipper slot', vi: 'Chỗ nhận riêng của chủ hàng', ko: '화주 전용 슬롯', zh: '货主专属泊位' })
    : kind === 'empty'
      ? pickText(lang, { en: `Needs ${capacity} empty`, vi: `Cần ${capacity} vỏ rỗng`, ko: `공컨 ${capacity}개 필요`, zh: `需 ${capacity} 个空箱` })
      : pickText(lang, { en: `${capacity} import trucks`, vi: `${capacity} xe chờ nhận`, ko: `수입 트럭 ${capacity}대`, zh: `${capacity} 辆提货卡车` });
  const contractWord = pickText(lang, { en: 'contract', vi: 'hợp đồng', ko: '계약', zh: '合同' });
  return bonus > 0 ? `${label} · ${contractWord} +$${bonus}M` : label;
}

export function ContractRate({ amount, terminal }: { amount: number; terminal?: boolean }) {
  const { pick } = useI18n();
  return amount > 0 ? <span className="freight-contract-rate" data-contract-bonus={!terminal ? amount : undefined}
    data-terminal-contract-bonus={terminal ? amount : undefined}>
    {pick({ en: 'Contract Bonus ', vi: 'Phụ phí hợp đồng ', ko: '계약 보너스 ', zh: '合同奖励 ' })}<strong>+${amount}M</strong>
  </span> : null;
}

export function Quote({ nm, reward }: { nm: number; reward?: number }) {
  const { lang, pick } = useI18n();
  const formatted = lang === 'vi' ? distance.format(nm) : nm.toLocaleString('en-US');
  const unit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  return <span className="freight-quote"><Route aria-hidden="true" />
    {`${formatted} ${unit}`}{reward !== undefined && <strong>+${reward}M</strong>}
  </span>;
}

export function CargoBooking({ state, player, busy, submit, draft, editDraft, onOpenMarket, terminal = false }: {
  state: GameState; player: Player; busy: boolean; submit: Submit;
  onOpenMarket?: () => void; terminal?: boolean;
} & Pick<DraftControls, 'draft' | 'editDraft'>) {
  const { lang, pick } = useI18n();
  const radioName = useId();
  const { service, tileId: targetId } = draft;
  const reefer = service === 'reefer';
  const kind = reefer ? 'laden' : service;
  const bookings = getCargoBookings(state, player.id, kind, reefer);
  const selected = bookings.find(b => b.tileId === targetId);
  const lostSelection = terminal && targetId !== undefined && !selected;
  const choice = lostSelection ? undefined : selected ?? bookings.find(b => getTenderBonus(state, player.id, b.tileId, kind)) ?? bookings[0];
  const stocks = state.logistics!.ports;
  const local = stocks[player.position];
  const pName = (id: number) => localizePort(port(id), lang).name;
  return (
    <div className="freight-booking">
      <fieldset className="freight-kind" disabled={terminal && busy}>
        <legend>
          {terminal
            ? pick({ en: 'Load Cargo at Berth', vi: 'Xếp lô hàng tại cầu cảng', ko: '선석에서 화물 선적', zh: '在泊位装货' })
            : pick({ en: 'Select Cargo to Load', vi: 'Chọn lô hàng để xếp', ko: '선적할 화물 선택', zh: '选择要装载的货物' })}
        </legend>
        {(['laden', 'empty', 'reefer'] as const).filter(value => value !== 'reefer' || state.logistics?.reeferSlots).map(value => (
          <label key={value}><input type="radio" name={radioName} value={value} data-cargo-kind={!terminal ? value : undefined}
            data-terminal-service={terminal ? value : undefined} checked={service === value}
            onChange={() => editDraft({ service: value })} />
            <span>{value === 'reefer' ? <Snowflake aria-hidden="true" /> : value === 'laden' ? <Truck aria-hidden="true" /> : <Container aria-hidden="true" />}
              {value === 'reefer'
                ? pick({ en: 'Reefer', vi: 'Hàng lạnh', ko: '냉동 화물', zh: '冷箱' })
                : typeName(value, lang)}</span>
          </label>
        ))}
      </fieldset>
      {reefer && !lostSelection && <ReeferBookingTerms state={state} tileId={player.position} destinationTileId={choice?.tileId} />}
      {lostSelection && (
        <p className="freight-note" role="status">
          {pick({
            en: `Cargo to ${pName(targetId)} is no longer available. Choose another port or cargo type.`,
            vi: `Lô hàng đi ${pName(targetId)} không còn xếp được. Vui lòng chọn lại cảng hoặc loại hàng.`,
            ko: `${pName(targetId)}행 화물은 더 이상 선적할 수 없습니다. 다른 항구나 화물을 선택하세요.`,
            zh: `发往 ${pName(targetId)} 的货物已无法装载，请重新选择港口或货物类型。`,
          })}
        </p>
      )}
      {(choice || bookings.length > 0) && (
        <PortSelect label={pick({ en: 'Destination port', vi: 'Cảng đích của lô hàng', ko: '화물 목적항', zh: '货物目的港' })}
          value={choice?.tileId ?? ''} purpose={terminal ? 'terminal' : 'booking'}
          disabled={terminal && busy} onChange={tileId => editDraft({ service, tileId })}
          onOpenMarket={onOpenMarket} focusDraft={draft.fromMarket ? draft : undefined}
          options={bookings.map(b => ({ tileId: b.tileId, description: receiving(state, player.id, b.tileId, kind, lang) }))} />
      )}
      {choice ? <>
        {terminal && <div className="terminal-load-route" data-terminal-route={choice.tileId}>
          <strong>{pName(player.position)}</strong><ArrowRight aria-label={pick({ en: 'to', vi: 'đến', ko: '→', zh: '至' })} /><strong>{pName(choice.tileId)}</strong>
        </div>}
        <div className="freight-terms"><span>{pick({ en: 'Base Freight', vi: 'Cước cơ bản', ko: '기본 운임', zh: '基础运费' })}</span>
          <Quote nm={choice.quote.distanceNm} reward={choice.quote.reward} /></div>
        {kind === 'empty' && <div className="empty-yard-booking">
          <span className="empty-yard-caption">
            {pick({
              en: 'Yard impact if 1 empty delivered',
              vi: 'Nếu giao 1 vỏ theo tồn bãi hiện tại',
              ko: '공컨 1개 배송 시 야드 변화',
              zh: '按当前堆场库存交付 1 个空箱的影响',
            })}
          </span>
          <EmptyYardImpact stock={stocks[choice.tileId]} portId={choice.tileId} />
        </div>}
        <ContractRate amount={getTenderBonus(state, player.id, choice.tileId, kind)} terminal={terminal} />
        <button type="button" className="chart-button freight-handling" disabled={busy} data-cargo-action={!terminal ? 'LOAD_CARGO' : undefined}
          data-terminal-load={terminal ? choice.tileId : undefined}
          onClick={() => submit(choice.action)}><Container aria-hidden="true" />
          {reefer
            ? pick({ en: 'Load Reefer Container', vi: 'Xếp container lạnh', ko: '냉동 컨테이너 선적', zh: '装载冷箱' })
            : kind === 'empty'
              ? pick({ en: 'Load Empty Container', vi: 'Xếp container rỗng', ko: '공컨테이너 선적', zh: '装载空箱' })
              : pick({ en: 'Load Export Container', vi: 'Xếp container hàng xuất', ko: '수출 컨테이너 선적', zh: '装载出口重箱' })}
        </button>
      </> : !reefer && !lostSelection && <p className="freight-note">{kind === 'laden'
        ? local.supply === 0
          ? pick({ en: 'No export trucks left at this berth.', vi: 'Bến này đã hết xe chở hàng xuất.', ko: '이 선석에 남은 수출 트럭이 없습니다.', zh: '该泊位已无出口卡车。' })
          : pick({ en: 'No destination port has available import trucks.', vi: 'Chưa có bến đích còn xe nhận hàng nhập.', ko: '수입 트럭이 있는 목적항이 없습니다.', zh: '暂无有空闲提货卡车的目的港。' })
        : local.empties <= local.emptyTarget
          ? pick({ en: 'This berth needs to keep its empty containers.', vi: 'Bến này cần giữ lại số vỏ rỗng đang có.', ko: '이 선석은 현재 공컨테이너를 유지해야 합니다.', zh: '该泊位需要保留现有空箱。' })
          : pick({ en: 'No destination port needs empty containers.', vi: 'Chưa có bến đích thiếu vỏ rỗng.', ko: '공컨테이너가 필요한 목적항이 없습니다.', zh: '暂无缺空箱的目的港。' })}</p>}
    </div>
  );
}
