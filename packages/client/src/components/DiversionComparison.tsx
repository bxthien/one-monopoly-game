import type { ReactNode } from 'react';
import {
  BOARD_TILES, getCargoDestinationEstimate, getImportTruckReservation, type CargoDestinationEstimate, type CargoKind, type GameState,
} from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { pickText, type Language } from '../i18n/translations.js';
import { localizeTileName } from '../i18n/helpers.js';
import { EmptyYardImpact } from './EmptyYardImpact.js';
import './diversion-comparison.css';

interface Props {
  state: GameState;
  playerId: string;
  currentId: number;
  proposedId: number;
}

function getNumberFormatter(lang: Language) {
  const locale = lang === 'en' ? 'en-US' : lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'vi-VN';
  return new Intl.NumberFormat(locale);
}

function makeUnknown(lang: Language) {
  return <><span aria-hidden="true">—</span><span className="sr-only">{pickText(lang, {
    en: 'Cannot estimate',
    vi: 'Chưa thể ước tính',
    ko: '추정 불가',
    zh: '无法估算',
  })}</span></>;
}

function arrivalLabel(estimate: CargoDestinationEstimate | null, lang: Language) {
  if (!estimate) return makeUnknown(lang);
  if (estimate.arrival === 'unreachable' || estimate.arrivalRound === null) {
    return pickText(lang, { en: 'Unreachable', vi: 'Không kịp tới', ko: '도달 불가', zh: '无法及时抵达' });
  }
  const method = {
    here: pickText(lang, { en: 'At berth', vi: 'Đang tại bến', ko: '정박 중', zh: '已在泊位' }),
    sail: pickText(lang, { en: 'Main leg', vi: 'Chặng chính', ko: '본 항차', zh: '主航程' }),
    feeder: pickText(lang, { en: 'Feeder leg', vi: 'Chặng gom', ko: '피더 항차', zh: '支线接驳' }),
    'next-round': pickText(lang, { en: 'Next turn', vi: 'Lượt sau', ko: '다음 턴', zh: '下回合' }),
  }[estimate.arrival];
  return <>{pickText(lang, {
    en: `Round ${estimate.arrivalRound}`,
    vi: `Vòng ${estimate.arrivalRound}`,
    ko: `라운드 ${estimate.arrivalRound}`,
    zh: `第 ${estimate.arrivalRound} 回合`,
  })}<small>{method}</small></>;
}

function receiverLabel(estimate: CargoDestinationEstimate | null, kind: CargoKind, lang: Language, throughRound?: number) {
  if (!estimate) return makeUnknown(lang);
  switch (estimate.receiver) {
    case 'appointment':
      return <>{pickText(lang, { en: 'Reserved truck', vi: 'Xe đã giữ', ko: '예약 트럭', zh: '已预留卡车' })}{throughRound !== undefined && <small>{pickText(lang, {
        en: `Through round ${throughRound}`,
        vi: `Đến hết vòng ${throughRound}`,
        ko: `라운드 ${throughRound}까지`,
        zh: `至第 ${throughRound} 回合末`,
      })}</small>}</>;
    case 'reserved':
      return pickText(lang, { en: 'Shipper slot', vi: 'Chỗ chủ hàng', ko: '화주 슬롯', zh: '货主专属位' });
    case 'public':
      return kind === 'empty'
        ? pickText(lang, {
            en: `Needs ${estimate.publicSlots} empty`,
            vi: `Cần ${estimate.publicSlots} vỏ`,
            ko: `공컨 ${estimate.publicSlots}개 필요`,
            zh: `需 ${estimate.publicSlots} 个空箱`,
          })
        : pickText(lang, {
            en: `${estimate.publicSlots} trucks waiting`,
            vi: `${estimate.publicSlots} xe chờ`,
            ko: `대기 트럭 ${estimate.publicSlots}대`,
            zh: `${estimate.publicSlots} 辆卡车等待`,
          });
    case 'conditional':
      return pickText(lang, { en: 'Pending', vi: 'Chưa chốt', ko: '미확정', zh: '待定' });
    case 'unavailable':
      return pickText(lang, { en: 'Unavailable', vi: 'Chưa thể giao', ko: '인도 불가', zh: '暂无法交付' });
  }
}

function RemainingLeg({ estimate, maxNm, proposed, lang, number }: {
  estimate: CargoDestinationEstimate | null; maxNm: number; proposed?: boolean; lang: Language; number: Intl.NumberFormat;
}) {
  if (!estimate) return makeUnknown(lang);
  const miles = estimate.legDistanceNm;
  const end = 6 + (maxNm ? miles / maxNm : 0) * 88;
  const nmUnit = pickText(lang, { en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  return <div className="diversion-leg">
    <svg viewBox="0 0 100 12" aria-hidden="true" focusable="false">
      <path className="diversion-ruler" d="M6 7H94M28 5v4m22-4v4m22-4v4m22-4v4" />
      <path key={estimate.tileId} className={proposed ? 'diversion-course diversion-course-new' : 'diversion-course'}
        d={`M6 7H${end}`} pathLength="1" />
      <circle cx="6" cy="7" r="2" fill="currentColor" />
      <path d={`M${end} 3.2 l3.8 3.8 -3.8 3.8 -3.8 -3.8 Z`} fill="currentColor" />
    </svg>
    <span>{number.format(miles)} {nmUnit}</span>
  </div>;
}

export function DiversionComparison({ state, playerId, currentId, proposedId }: Props) {
  const { lang, pick } = useI18n();
  const player = state.players.find(person => person.id === playerId);
  if (!player?.cargo || currentId === proposedId) return null;
  const number = getNumberFormatter(lang);
  const money = (amount: number) => `$${number.format(amount)}M`;
  const unknown = makeUnknown(lang);
  const nmUnit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  const portName = (id: number) => BOARD_TILES[id]
    ? localizeTileName(id, lang)
    : pick({ en: 'Unknown port', vi: 'Chưa rõ cảng', ko: '알 수 없는 항구', zh: '未知港口' });
  const current = getCargoDestinationEstimate(state, playerId, currentId);
  const proposed = getCargoDestinationEstimate(state, playerId, proposedId);
  const appointment = getImportTruckReservation(state, playerId);
  const maxNm = Math.max(current?.legDistanceNm ?? 0, proposed?.legDistanceNm ?? 0);
  const conditional = current?.receiver === 'conditional' || proposed?.receiver === 'conditional';
  const difference = current?.total != null && proposed?.total != null ? proposed.total - current.total : null;

  function row(id: string, label: ReactNode, left: ReactNode, right: ReactNode, trend?: number) {
    return <tr key={id} data-diversion-row={id}>
      <th scope="row">{label}</th><td>{left}</td>
      <td data-change={trend ? (trend > 0 ? 'gain' : 'loss') : undefined}>{right}</td>
    </tr>;
  }
  function fareLine(field: 'baseFreight' | 'reeferBonus' | 'tenderBonus' | 'backhaulBonus', label: string) {
    const a = current?.[field], b = proposed?.[field];
    return row(field, label, a === undefined ? unknown : money(a), b === undefined ? unknown : money(b),
      a !== undefined && b !== undefined ? b - a : 0);
  }
  function yardImpact(estimate: CargoDestinationEstimate | null) {
    if (!estimate) return unknown;
    if (estimate.receiver === 'unavailable') {
      return pick({ en: 'Unavailable', vi: 'Chưa thể giao', ko: '인도 불가', zh: '暂无法交付' });
    }
    const stock = state.logistics?.ports[estimate.tileId];
    return stock ? <EmptyYardImpact stock={stock} portId={estimate.tileId} /> : unknown;
  }

  const title = pick({ en: 'Discharge port comparison', vi: 'So sánh cảng dỡ', ko: '양하항 비교', zh: '卸货港对比' });

  return <section className="diversion-comparison" data-diversion-comparison aria-label={title}>
    <table>
      <caption>{title}</caption>
      <thead><tr>
        <th scope="col"><span className="sr-only">{pick({ en: 'Metric', vi: 'Chỉ tiêu', ko: '항목', zh: '指标' })}</span></th>
        <th scope="col" data-diversion-current={currentId}><span>{pick({ en: 'Current', vi: 'Hiện tại', ko: '현재', zh: '当前' })}</span>{portName(currentId)}</th>
        <th scope="col" data-diversion-proposed={proposedId}><span>{pick({ en: 'Proposed', vi: 'Đề xuất', ko: '변경안', zh: '拟改' })}</span>{portName(proposedId)}</th>
      </tr></thead>
      <tbody>
        {row('leg', pick({
          en: `From ${portName(player.position)}`,
          vi: `Từ ${portName(player.position)}`,
          ko: `출발: ${portName(player.position)}`,
          zh: `自 ${portName(player.position)}`,
        }), <RemainingLeg estimate={current} maxNm={maxNm} lang={lang} number={number} />,
          <RemainingLeg estimate={proposed} maxNm={maxNm} proposed lang={lang} number={number} />)}
        {row('arrival', pick({ en: 'Earliest arrival', vi: 'Đến sớm nhất', ko: '최단 도착', zh: '最早抵达' }),
          arrivalLabel(current, lang), arrivalLabel(proposed, lang))}
        {row('receiver', pick({ en: 'Receiver', vi: 'Chỗ nhận', ko: '수하 슬롯', zh: '收货位' }),
          receiverLabel(current, player.cargo.kind, lang, appointment?.throughRound), receiverLabel(proposed, player.cargo.kind, lang))}
        {player.cargo.kind === 'empty' && row('empty-yard', <>{pick({
          en: 'If discharging 1 empty',
          vi: 'Nếu giao 1 vỏ',
          ko: '공컨 1개 양하 시',
          zh: '若卸 1 个空箱',
        })} <small className="empty-yard-caption">{pick({
          en: 'Based on current yard stock',
          vi: 'Theo tồn bãi hiện tại',
          ko: '현재 야드 재고 기준',
          zh: '按当前堆场库存',
        })}</small></>,
          yardImpact(current), yardImpact(proposed))}
        {row('distance', pick({ en: 'Billable distance', vi: 'Cự ly tính cước', ko: '운임 산정 거리', zh: '计费航距' }),
          current ? `${number.format(current.freightDistanceNm)} ${nmUnit}` : unknown,
          proposed ? `${number.format(proposed.freightDistanceNm)} ${nmUnit}` : unknown)}
        {fareLine('baseFreight', pick({ en: 'Base freight', vi: 'Cước cơ bản', ko: '기본 운임', zh: '基础运费' }))}
        {(player.cargo.reeferDueRound !== undefined || !!current?.reeferBonus || !!proposed?.reeferBonus) && fareLine('reeferBonus', pick({
          en: 'Reefer bonus',
          vi: 'Phụ phí lạnh',
          ko: '냉동 할증',
          zh: '冷链附加费',
        }))}
        {(!!current?.tenderBonus || !!proposed?.tenderBonus) && fareLine('tenderBonus', pick({
          en: 'Contract',
          vi: 'Hợp đồng',
          ko: '계약',
          zh: '合约',
        }))}
        {(!!current?.backhaulBonus || !!proposed?.backhaulBonus) && fareLine('backhaulBonus', pick({
          en: 'Backhaul',
          vi: 'Chiều về',
          ko: '회항',
          zh: '回程',
        }))}
        {row('total', pick({ en: 'Estimated total', vi: 'Tổng dự kiến', ko: '예상 합계', zh: '预计总计' }),
          current?.total != null ? money(current.total) : unknown,
          proposed?.total != null ? money(proposed.total) : unknown, difference ?? 0)}
      </tbody>
    </table>
    {difference !== null && <p className="diversion-delta" role="status" data-diversion-delta={difference}>
      {difference === 0
        ? pick({
            en: <>Diverting <strong>keeps estimated payout unchanged</strong>.</>,
            vi: <>Đổi cảng <strong>giữ nguyên mức thu</strong> theo dự kiến.</>,
            ko: <>양하항 변경 시 예상 수익이 <strong>동일합니다</strong>.</>,
            zh: <>更改港口后预计收入<strong>保持不变</strong>。</>,
          })
        : difference > 0
          ? pick({
              en: <>Diverting <strong>increases payout by {money(Math.abs(difference))}</strong> (estimated).</>,
              vi: <>Đổi cảng <strong>tăng {money(Math.abs(difference))}</strong> theo dự kiến.</>,
              ko: <>양하항 변경 시 예상 수익이 <strong>{money(Math.abs(difference))} 증가</strong>합니다.</>,
              zh: <>更改港口预计<strong>增加 {money(Math.abs(difference))}</strong>。</>,
            })
          : pick({
              en: <>Diverting <strong>reduces payout by {money(Math.abs(difference))}</strong> (estimated).</>,
              vi: <>Đổi cảng <strong>giảm {money(Math.abs(difference))}</strong> theo dự kiến.</>,
              ko: <>양하항 변경 시 예상 수익이 <strong>{money(Math.abs(difference))} 감소</strong>합니다.</>,
              zh: <>更改港口预计<strong>减少 {money(Math.abs(difference))}</strong>。</>,
            })}
    </p>}
    {conditional && <p className="diversion-condition">{pick({
      en: 'Payout on later rounds depends on receiver availability upon arrival.',
      vi: 'Mức thu ở vòng sau phụ thuộc vào chỗ nhận khi tàu đến.',
      ko: '다음 라운드 수익은 도착 시점의 수하 슬롯 상황에 따라 달라집니다.',
      zh: '后续回合的收入取决于船舶抵达时的收货位情况。',
    })}</p>}
    {appointment?.destinationTileId === currentId && <p className="diversion-condition" data-appointment-release>
      {pick({
        en: `Diverting to ${portName(proposedId)} releases your reserved truck at ${portName(currentId)} back to the berth. Your one-time reservation for this match is already used.`,
        vi: `Đổi sang ${portName(proposedId)} sẽ trả xe đã giữ tại ${portName(currentId)} cho bến. Lượt giữ xe trong ván đã dùng.`,
        ko: `${portName(proposedId)}(으)로 변경하면 ${portName(currentId)}에 예약한 트럭이 반납됩니다. 이번 경기의 예약 기회는 이미 사용했습니다.`,
        zh: `改港至${portName(proposedId)}将退还你在${portName(currentId)}预留的卡车。本局预留机会已使用。`,
      })}
    </p>}
  </section>;
}
