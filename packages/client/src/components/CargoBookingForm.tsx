import { useEffect, useId, useRef } from 'react';
import { ArrowRight, Container, Route, Snowflake, Store, Truck } from 'lucide-react';
import {
  BOARD_TILES, getCargoBookings, getEmptyNeed, getTenderBonus,
  type CargoKind, type GameAction, type GameState, type Player,
} from '@one-monopoly/shared';
import { portGuide } from './ports/portGuide.js';
import { ReeferBookingTerms } from './ReeferCargo.js';
import { EmptyYardImpact } from './EmptyYardImpact.js';
import { useI18n } from '../i18n/I18nContext.js';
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
export const typeName = (kind: CargoKind) => kind === 'empty' ? 'Container rỗng' : 'Hàng xuất';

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
  const { lang } = useI18n();
  const isVi = lang === 'vi';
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
          <Store aria-hidden="true" />{isVi ? 'So sánh cảng' : 'Compare Ports'}</button>}
      </div>
      <select id={id} ref={select} value={value} disabled={disabled} onChange={event => onChange(Number(event.target.value))}
        data-terminal-destination={purpose === 'terminal' || undefined}
        data-cargo-booking={purpose === 'booking' || undefined}
        data-cargo-destination={purpose === 'destination' || undefined}
        data-cargo-redirect={purpose === 'redirect' || undefined}>
        {value === '' && <option value="" disabled>{isVi ? 'Chọn lại cảng đích' : 'Choose destination port'}</option>}
        {options.map(({tileId, description}) => {
          const place = port(tileId);
          const pName = isVi ? place.name : (place.nameEn ?? place.name);
          const pCountry = isVi ? place.country : (place.countryEn ?? place.country);
          return <option key={tileId} value={tileId}>
            {pName}{pCountry && pCountry !== pName ? ` · ${pCountry}` : ''}{description ? ` · ${description}` : ''}
          </option>;
        })}
      </select>
    </div>
  );
}

export function receiving(state: GameState, playerId: string, tileId: number, kind: CargoKind, isVi = true) {
  const stock = state.logistics!.ports[tileId];
  const capacity = kind === 'empty' ? getEmptyNeed(stock) : stock.demand;
  const bonus = getTenderBonus(state, playerId, tileId, kind);
  const label = capacity === 0 && bonus > 0
    ? (isVi ? 'Chỗ nhận riêng của chủ hàng' : 'Dedicated shipper slot')
    : kind === 'empty'
      ? (isVi ? `Cần ${capacity} vỏ rỗng` : `Needs ${capacity} empty`)
      : (isVi ? `${capacity} xe chờ nhận` : `${capacity} import trucks`);
  return bonus > 0 ? `${label} · ${isVi ? 'hợp đồng' : 'contract'} +$${bonus}M` : label;
}

export function ContractRate({ amount, terminal }: { amount: number; terminal?: boolean }) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  return amount > 0 ? <span className="freight-contract-rate" data-contract-bonus={!terminal ? amount : undefined}
    data-terminal-contract-bonus={terminal ? amount : undefined}>
    {isVi ? 'Phụ phí hợp đồng ' : 'Contract Bonus '}<strong>+${amount}M</strong>
  </span> : null;
}

export function Quote({ nm, reward }: { nm: number; reward?: number }) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  return <span className="freight-quote"><Route aria-hidden="true" />
    {isVi ? `${distance.format(nm)} hải lý` : `${nm.toLocaleString('en-US')} nm`}{reward !== undefined && <strong>+${reward}M</strong>}
  </span>;
}

export function CargoBooking({ state, player, busy, submit, draft, editDraft, onOpenMarket, terminal = false }: {
  state: GameState; player: Player; busy: boolean; submit: Submit;
  onOpenMarket?: () => void; terminal?: boolean;
} & Pick<DraftControls, 'draft' | 'editDraft'>) {
  const { lang } = useI18n();
  const isVi = lang === 'vi';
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
  const pName = (id: number) => {
    const g = port(id);
    return isVi ? g.name : (g.nameEn ?? g.name);
  };
  return (
    <div className="freight-booking">
      <fieldset className="freight-kind" disabled={terminal && busy}>
        <legend>{terminal ? (isVi ? 'Xếp lô hàng tại cầu cảng' : 'Load Cargo at Berth') : (isVi ? 'Chọn lô hàng để xếp' : 'Select Cargo to Load')}</legend>
        {(['laden', 'empty', 'reefer'] as const).filter(value => value !== 'reefer' || state.logistics?.reeferSlots).map(value => (
          <label key={value}><input type="radio" name={radioName} value={value} data-cargo-kind={!terminal ? value : undefined}
            data-terminal-service={terminal ? value : undefined} checked={service === value}
            onChange={() => editDraft({ service: value })} />
            <span>{value === 'reefer' ? <Snowflake aria-hidden="true" /> : value === 'laden' ? <Truck aria-hidden="true" /> : <Container aria-hidden="true" />}
              {value === 'reefer'
                ? (isVi ? 'Hàng lạnh' : 'Reefer')
                : isVi ? typeName(value) : (value === 'empty' ? 'Empty Container' : 'Export Cargo')}</span>
          </label>
        ))}
      </fieldset>
      {reefer && !lostSelection && <ReeferBookingTerms state={state} tileId={player.position} destinationTileId={choice?.tileId} />}
      {lostSelection && <p className="freight-note" role="status">{isVi ? `Lô hàng đi ${pName(targetId)} không còn xếp được. Vui lòng chọn lại cảng hoặc loại hàng.` : `Cargo to ${pName(targetId)} is no longer available. Choose another port or cargo type.`}</p>}
      {(choice || bookings.length > 0) && <PortSelect label={isVi ? 'Cảng đích của lô hàng' : 'Destination port'} value={choice?.tileId ?? ''} purpose={terminal ? 'terminal' : 'booking'}
          disabled={terminal && busy} onChange={tileId => editDraft({ service, tileId })}
          onOpenMarket={onOpenMarket} focusDraft={draft.fromMarket ? draft : undefined}
          options={bookings.map(b => ({ tileId: b.tileId, description: receiving(state, player.id, b.tileId, kind, isVi) }))} />}
      {choice ? <>
        {terminal && <div className="terminal-load-route" data-terminal-route={choice.tileId}>
          <strong>{pName(player.position)}</strong><ArrowRight aria-label={isVi ? 'đến' : 'to'} /><strong>{pName(choice.tileId)}</strong>
        </div>}
        <div className="freight-terms"><span>{isVi ? 'Cước cơ bản' : 'Base Freight'}</span>
          <Quote nm={choice.quote.distanceNm} reward={choice.quote.reward} /></div>
        {kind === 'empty' && <div className="empty-yard-booking">
          <span className="empty-yard-caption">{isVi ? 'Nếu giao 1 vỏ theo tồn bãi hiện tại' : 'Yard impact if 1 empty delivered'}</span>
          <EmptyYardImpact stock={stocks[choice.tileId]} portId={choice.tileId} />
        </div>}
        <ContractRate amount={getTenderBonus(state, player.id, choice.tileId, kind)} terminal={terminal} />
        <button type="button" className="chart-button freight-handling" disabled={busy} data-cargo-action={!terminal ? 'LOAD_CARGO' : undefined}
          data-terminal-load={terminal ? choice.tileId : undefined}
          onClick={() => submit(choice.action)}><Container aria-hidden="true" />{isVi
            ? `Xếp ${reefer ? 'container lạnh' : kind === 'empty' ? 'container rỗng' : 'container hàng xuất'}`
            : `Load ${reefer ? 'Reefer Container' : kind === 'empty' ? 'Empty Container' : 'Export Container'}`}</button>
      </> : !reefer && !lostSelection && <p className="freight-note">{kind === 'laden'
        ? local.supply === 0
          ? (isVi ? 'Bến này đã hết xe chở hàng xuất.' : 'No export trucks left at this berth.')
          : (isVi ? 'Chưa có bến đích còn xe nhận hàng nhập.' : 'No destination port has available import trucks.')
        : local.empties <= local.emptyTarget
          ? (isVi ? 'Bến này cần giữ lại số vỏ rỗng đang có.' : 'This berth needs to keep its empty containers.')
          : (isVi ? 'Chưa có bến đích thiếu vỏ rỗng.' : 'No destination port needs empty containers.')}</p>}
    </div>
  );
}
