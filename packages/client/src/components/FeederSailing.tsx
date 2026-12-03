import { useState } from 'react';
import { ChevronDown, Map, Navigation } from 'lucide-react';
import { FEEDER_RANGE_NM, getFeederRoutes, type GameAction, type GameState, type Player } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeTileName } from '../i18n/helpers.js';
import './feeder-sailing.css';

interface Props {
  state: GameState;
  captain: Player;
  busy: boolean;
  onOpenChart: () => void;
  submit: (action: GameAction) => void;
}

export function FeederSailing({ state, captain, busy, submit, onOpenChart }: Props) {
  const { lang, pick } = useI18n();
  const [selected, setSelected] = useState<number>();
  const available = state.logistics?.feederAvailable?.[captain.id];
  if (available === undefined || !state.logistics?.hasSailed || state.phase !== 'END_OF_TURN') return null;

  const locale = lang === 'en' ? 'en-US' : lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'vi-VN';
  const nm = new Intl.NumberFormat(locale);
  const nmUnit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  const portName = (tileId: number) => localizeTileName(tileId, lang);

  if (!available) {
    return <p className="freight-feeder-status" data-feeder-state="spent"><Navigation aria-hidden="true" />{pick({
      en: 'Feeder sailing for this match has already been used.',
      vi: 'Đã dùng chuyến nối cảng của ván này.',
      ko: '이번 경기의 피더 항해를 이미 사용했습니다.',
      zh: '本局支线接驳已使用。',
    })}</p>;
  }
  const routes = getFeederRoutes(state, captain.id);
  if (!routes.length) {
    return <p className="freight-feeder-status" data-feeder-state="out-of-range"><Navigation aria-hidden="true" />
      {pick({
        en: `No ports within ${nm.format(FEEDER_RANGE_NM)} nm. Your feeder sailing is still available.`,
        vi: `Không có cảng trong phạm vi ${nm.format(FEEDER_RANGE_NM)} hải lý. Bạn vẫn còn chuyến nối cảng.`,
        ko: `${nm.format(FEEDER_RANGE_NM)} 해리 이내에 항구가 없습니다. 피더 항해는 여전히 남아 있습니다.`,
        zh: `${nm.format(FEEDER_RANGE_NM)} 海里内无可达港口，你仍保留支线接驳机会。`,
      })}</p>;
  }
  const route = routes.find(r => r.tileId === selected) ?? routes.find(r => r.tileId === captain.cargo?.destinationTileId) ?? routes[0];
  return (
    <details className="freight-feeder" data-feeder-state="available">
      <summary><Navigation aria-hidden="true" />{pick({ en: 'Feeder sailing', vi: 'Chuyến nối cảng', ko: '피더 항해', zh: '支线接驳' })} <small>{pick({ en: '1 left', vi: 'Còn 1 lần', ko: '1회 남음', zh: '剩余 1 次' })}</small><ChevronDown aria-hidden="true" /></summary>
      <div className="freight-feeder-body">
        <p>{pick({
          en: `From ${portName(captain.position)}, your vessel can sail up to ${nm.format(FEEDER_RANGE_NM)} nm further this turn.`,
          vi: `Từ ${portName(captain.position)}, tàu có thể đi thêm tối đa ${nm.format(FEEDER_RANGE_NM)} hải lý trong lượt này.`,
          ko: `${portName(captain.position)}에서 이번 턴에 최대 ${nm.format(FEEDER_RANGE_NM)} 해리까지 추가 항해할 수 있습니다.`,
          zh: `从${portName(captain.position)}出发，本回合最多可再航行 ${nm.format(FEEDER_RANGE_NM)} 海里。`,
        })}</p>
        <button type="button" className="freight-feeder-chart-link" data-desk-feeder-chart aria-haspopup="dialog" disabled={busy} onClick={onOpenChart}>
          <Map aria-hidden="true" />{pick({ en: 'Compare ports on chart', vi: 'So sánh cảng trên hải đồ', ko: '해도에서 항구 비교', zh: '在海图上对比港口' })}
        </button>
        <label className="freight-field"><span>{pick({ en: 'Feeder port', vi: 'Cảng nối chuyến', ko: '피더 항구', zh: '接驳港口' })}</span>
          <select data-feeder-destination value={route.tileId} onChange={e => setSelected(Number(e.target.value))} disabled={busy}>
            {routes.map(r => <option key={r.tileId} value={r.tileId}>{portName(r.tileId)} · {nm.format(r.distanceNm)} {nmUnit}</option>)}
          </select>
        </label>
        {captain.cargo && <p>{route.quote
          ? pick({
              en: 'Receiving slot available at this port. You can discharge after berthing.',
              vi: 'Có chỗ nhận container tại cảng này. Bạn có thể dỡ hàng sau khi cập bến.',
              ko: '이 항구에 수하 슬롯이 있습니다. 입항 후 양하할 수 있습니다.',
              zh: '该港口有收箱位，靠泊后即可卸货。',
            })
          : route.tileId === captain.cargo.destinationTileId
            ? pick({
                en: 'Destination port currently has no receiving slot.',
                vi: 'Cảng giao đang hết chỗ nhận container.',
                ko: '목적지 항구에 현재 수하 슬롯이 없습니다.',
                zh: '目的港当前暂无收箱位。',
              })
            : pick({
                en: `Container stays aboard for delivery at ${portName(captain.cargo.destinationTileId)}.`,
                vi: `Container tiếp tục ở trên tàu để giao tại ${portName(captain.cargo.destinationTileId)}.`,
                ko: `${portName(captain.cargo.destinationTileId)} 인도를 위해 컨테이너가 선상에 유지됩니다.`,
                zh: `集装箱将继续留在船上，以便交付至${portName(captain.cargo.destinationTileId)}。`,
              })}</p>}
        <button type="button" className="chart-button freight-feeder-submit" data-cargo-action="SAIL_FEEDER" disabled={busy}
          onClick={() => submit(route.action)}>
          <Navigation aria-hidden="true" />{pick({
            en: `Use single feeder to ${portName(route.tileId)}`,
            vi: `Dùng chuyến duy nhất đến ${portName(route.tileId)}`,
            ko: `${portName(route.tileId)}(으)로 피더 항해 사용`,
            zh: `使用唯一支线前往${portName(route.tileId)}`,
          })}
        </button>
      </div>
    </details>
  );
}
