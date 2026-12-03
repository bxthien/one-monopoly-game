import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Anchor, ArrowRight, CircleAlert, Compass, Container, Navigation, X } from 'lucide-react';
import { BOARD_TILES, type GameAction, type GameState } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { FeederRouteMap } from './FeederRouteMap.js';
import { getFeederChart, type FeederChartOption } from './ports/feederChart.js';
import { localizePort } from './ports/portGuide.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
import type { Language } from '../i18n/translations.js';
import './feeder-chart-dialog.css';

interface Props {
  state: GameState;
  captainId: string;
  originTileId: number;
  myPlayerId: string | null;
  is3D: boolean;
  initialTileId?: number;
  onClose: () => void;
  onSailed?: (tileId: number, keyboard: boolean) => void;
  onAction: (action: GameAction, onFailure?: () => void, onSuccess?: () => void) => void;
}

function getNumberFormatter(lang: Language) {
  const locale = lang === 'en' ? 'en-US' : lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'vi-VN';
  return new Intl.NumberFormat(locale);
}

function review(option: FeederChartOption, departure: number | null) {
  return { tileId: option.tileId, status: option.cargoStatus, payment: option.payment, departure };
}

function CargoAtPort({ option, bookedPort, emptyContainer }: {
  option: FeederChartOption; bookedPort: string; emptyContainer: boolean;
}) {
  const { lang, pick } = useI18n();
  const number = getNumberFormatter(lang);
  const money = (amount: number) => `$${number.format(amount)}M`;
  const portName = localizePort(option.port, lang).name;

  switch (option.cargoStatus) {
    case 'deliver':
      return <div className="feeder-chart-cargo can-deliver">
        <Container aria-hidden="true" /><p>{pick({
          en: <>Waybill to <strong>{bookedPort}</strong>. Can discharge on arrival.</>,
          vi: <>Vận đơn đến <strong>{bookedPort}</strong>. Có thể dỡ khi cập bến.</>,
          ko: <><strong>{bookedPort}</strong>행 운송장. 입항 시 양하할 수 있습니다.</>,
          zh: <>提单目的港为 <strong>{bookedPort}</strong>，抵港即可卸货。</>,
        })}</p>
        {option.payment !== null && <div className="feeder-chart-payment" data-feeder-payment={option.payment}>
          <span>{pick({ en: 'On discharge', vi: 'Thu khi dỡ', ko: '양하 시 수익', zh: '卸货收入' })}</span><strong>{money(option.payment)}</strong>
        </div>}
      </div>;
    case 'blocked':
      return <div className="feeder-chart-cargo"><CircleAlert aria-hidden="true" />
        <p>{emptyContainer
          ? pick({
              en: <>Waybill to <strong>{bookedPort}</strong>. Berth does not need more empties. Container stays aboard.</>,
              vi: <>Vận đơn đến <strong>{bookedPort}</strong>. Bến chưa cần thêm vỏ rỗng. Container sẽ ở trên tàu.</>,
              ko: <><strong>{bookedPort}</strong>행 운송장. 부두에 공컨테이너 수요가 없어 선적 상태가 유지됩니다.</>,
              zh: <>提单目的港为 <strong>{bookedPort}</strong>。港口暂不需要空箱，集装箱将留在船上。</>,
            })
          : pick({
              en: <>Waybill to <strong>{bookedPort}</strong>. No receiving truck available at this berth. Container stays aboard.</>,
              vi: <>Vận đơn đến <strong>{bookedPort}</strong>. Bến chưa có xe nhận lô hàng này. Container sẽ ở trên tàu.</>,
              ko: <><strong>{bookedPort}</strong>행 운송장. 부두에 인수 트럭이 없어 선적 상태가 유지됩니다.</>,
              zh: <>提单目的港为 <strong>{bookedPort}</strong>。港口暂无收货卡车，集装箱将留在船上。</>,
            })}</p>
      </div>;
    case 'aboard':
      return <div className="feeder-chart-cargo"><Container aria-hidden="true" />
        <p>{pick({
          en: <>Waybill to <strong>{bookedPort}</strong>. Container remains aboard when calling at {portName}.</>,
          vi: <>Vận đơn đến <strong>{bookedPort}</strong>. Container vẫn ở trên tàu khi ghé {portName}.</>,
          ko: <><strong>{bookedPort}</strong>행 운송장. {portName} 기항 시 컨테이너가 선상에 유지됩니다.</>,
          zh: <>提单目的港为 <strong>{bookedPort}</strong>。挂靠{portName}时集装箱仍留在船上。</>,
        })}</p>
      </div>;
    case 'empty-hold':
      return <div className="feeder-chart-cargo"><Container aria-hidden="true" /><p>{pick({
        en: `Vessel calls at ${portName} with an empty hold.`,
        vi: `Tàu ghé ${portName} với khoang trống.`,
        ko: `선박이 빈 선창으로 ${portName}에 기항합니다.`,
        zh: `船舶空舱挂靠${portName}。`,
      })}</p></div>;
  }
}

export function FeederChartDialog({ state, captainId, originTileId, myPlayerId, is3D, initialTileId, onAction, onClose, onSailed }: Props) {
  const { lang, pick } = useI18n();
  const number = getNumberFormatter(lang);
  const money = (amount: number) => `$${number.format(amount)}M`;
  const nmUnit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);
  const submitting = useRef(false);
  const captain = state.players[state.activePlayerIndex];
  const cargo = captain?.cargo;
  const turn = [state.roomId, state.turnCount, captainId, originTileId, myPlayerId].join('/');
  const manifest = [cargo?.bookingId, cargo?.originTileId, cargo?.destinationTileId, cargo?.kind, cargo?.reeferDueRound,
    cargo?.destinationAmendment?.count, captain?.lastDelivery?.bookingId].join('/');
  const [opened] = useState(() => ({ turn, manifest }));
  const changedManifest = manifest !== opened.manifest;
  const chart = turn === opened.turn && !changedManifest ? getFeederChart(state, captainId, originTileId) : null;
  const [selection, setSelection] = useState(() => {
    const initial = chart?.options.find(option => option.tileId === initialTileId)
      ?? chart?.options.find(option => option.tileId === chart.preferredTileId);
    return initial && chart ? review(initial, chart.departureDelivery) : null;
  });
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const option = chart?.options.find(entry => entry.tileId === selection?.tileId);
  const owner = myPlayerId === captainId && captain?.id === captainId;
  const bookedPort = cargo && BOARD_TILES[cargo.destinationTileId];
  const bookingName = bookedPort ? localizeTileName(cargo.destinationTileId, lang) : '';
  const termsChanged = !!option && !!chart && !!selection && (option.cargoStatus !== selection.status ||
    option.payment !== selection.payment || chart.departureDelivery !== selection.departure);

  useLayoutEffect(() => {
    mounted.current = true;
    heading.current?.focus({ preventScroll: true });
    return () => { mounted.current = false; };
  }, []);

  useLayoutEffect(() => {
    const button = returnButton.current;
    if (button && !button.closest('dialog')?.contains(document.activeElement)) button.focus({ preventScroll: true });
  }, [!!chart]);

  function sail(keyboard: boolean) {
    if (!owner || !chart || !option || termsChanged || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setFailed(false);
    onAction(option.action, () => {
      if (!mounted.current) return;
      submitting.current = false;
      setPending(false);
      setFailed(true);
    }, () => {
      if (!mounted.current) return;
      if (onSailed) onSailed(option.tileId, keyboard);
      else onClose();
    });
  }

  const originLoc = chart ? localizePort(chart.origin, lang) : null;
  const optionLoc = option ? localizePort(option.port, lang) : null;

  return <BoardDialog labelledBy={titleId} onClose={onClose}>
    <section className="feeder-chart-dialog" data-feeder-chart>
      <header className="feeder-chart-heading">
        <div><span className="feeder-chart-context"><Compass size={14} aria-hidden="true" />
          {chart
            ? pick({
                en: `${localizeBotName(chart.captainName, lang)} · Round ${state.turnCount}`,
                vi: `${localizeBotName(chart.captainName, lang)} · Vòng ${state.turnCount}`,
                ko: `${localizeBotName(chart.captainName, lang)} · 라운드 ${state.turnCount}`,
                zh: `${localizeBotName(chart.captainName, lang)} · 第 ${state.turnCount} 回合`,
              })
            : pick({ en: 'Feeder sailing', vi: 'Chuyến nối cảng', ko: '피더 항해', zh: '支线接驳' })}</span>
          <h2 id={titleId} ref={heading} tabIndex={-1}>{pick({ en: 'Feeder chart', vi: 'Hải đồ nối cảng', ko: '피더 해도', zh: '支线海图' })}</h2></div>
        <button type="button" className="feeder-chart-close" aria-label={pick({
          en: 'Close feeder chart',
          vi: 'Đóng hải đồ nối cảng',
          ko: '피더 해도 닫기',
          zh: '关闭支线海图',
        })} onClick={onClose}><X size={19} aria-hidden="true" /></button>
      </header>
      {chart && originLoc ? <>
        <div className="feeder-chart-body">
          <div className="feeder-chart-choices">
            <h3><Anchor size={16} aria-hidden="true" />{pick({
              en: `From ${originLoc.name}`,
              vi: `Từ ${originLoc.name}`,
              ko: `출발: ${originLoc.name}`,
              zh: `自 ${originLoc.name}`,
            })}</h3>
            <div role="group" aria-label={pick({
              en: 'Select a port to inspect route',
              vi: 'Chọn cảng để xem tuyến',
              ko: '항로를 확인할 항구 선택',
              zh: '选择港口查看航线',
            })} className="feeder-chart-options">
              {chart.options.map(entry => <button key={entry.tileId} type="button" data-feeder-option={entry.tileId}
                aria-pressed={entry.tileId === selection?.tileId} disabled={pending} onClick={() => {
                  setSelection(review(entry, chart.departureDelivery));
                  setFailed(false);
                }}>
                <span>{localizePort(entry.port, lang).name}</span><small>{number.format(entry.distanceNm)} {nmUnit}</small>
              </button>)}
            </div>
          </div>
          {option && optionLoc ? <article className="feeder-chart-detail" data-feeder-detail={option.tileId}>
            <div className="feeder-chart-port"><h3>{optionLoc.name}</h3>
              <span>{optionLoc.country}</span></div>
            <FeederRouteMap origin={chart.origin} destination={option.port} distanceNm={option.distanceNm} is3D={is3D} />
            <p className="feeder-chart-fact">{optionLoc.fact}</p>
            <dl className="feeder-chart-yard">
              <div><dt>{pick({ en: 'Export cargo', vi: 'Lô hàng xuất', ko: '수출 화물', zh: '出口货' })}</dt><dd>{option.supply}</dd></div>
              <div><dt>{pick({ en: 'Import trucks', vi: 'Xe nhận hàng', ko: '인수 트럭', zh: '收货卡车' })}</dt><dd>{option.demand}</dd></div>
              <div><dt>{pick({ en: 'Yard empties', vi: 'Vỏ rỗng tại bãi', ko: '야드 공컨테이너', zh: '堆场空箱' })}</dt><dd>{option.empties}<small>{pick({
                en: `target ${option.emptyTarget}`,
                vi: `mục tiêu ${option.emptyTarget}`,
                ko: `목표 ${option.emptyTarget}`,
                zh: `目标 ${option.emptyTarget}`,
              })}</small></dd></div>
            </dl>
            <CargoAtPort option={option} bookedPort={bookingName} emptyContainer={cargo?.kind === 'empty'} />
          </article> : <p role="status" className="feeder-chart-notice">{pick({
            en: 'Routes have changed. Select a port to review the feeder leg.',
            vi: 'Tuyến đã thay đổi. Chọn một cảng để xem lại chuyến nối.',
            ko: '항로가 변경되었습니다. 피더 항차를 다시 확인하려면 항구를 선택하세요.',
            zh: '航线已变更，请重新选择港口查看支线接驳。',
          })}</p>}
        </div>
        {chart.departureDelivery !== null && <p className="feeder-chart-departure" data-feeder-departure={chart.departureDelivery}>
          <CircleAlert size={17} aria-hidden="true" /><span>{pick({
            en: <>At <strong>{originLoc.name}</strong>, this cargo can be discharged for <strong>{money(chart.departureDelivery)}</strong>. If you sail on, the container leaves the berth aboard.</>,
            vi: <>Tại <strong>{originLoc.name}</strong>, lô này có thể dỡ để nhận <strong>{money(chart.departureDelivery)}</strong>. Nếu đi tiếp, container sẽ rời bến trên tàu.</>,
            ko: <><strong>{originLoc.name}</strong>에서 이 화물을 양하하면 <strong>{money(chart.departureDelivery)}</strong>를 받을 수 있습니다. 계속 출항하면 컨테이너가 선적된 채 떠납니다.</>,
            zh: <>在<strong>{originLoc.name}</strong>卸下此货可获得 <strong>{money(chart.departureDelivery)}</strong>。若继续航行，集装箱将随船离港。</>,
          })}</span></p>}
        {termsChanged && <p className="feeder-chart-notice" role="status">{pick({
          en: 'Delivery terms just changed. Re-select a port to confirm with updated details.',
          vi: 'Điều kiện giao hàng vừa thay đổi. Chọn lại cảng để xác nhận với thông tin mới.',
          ko: '인도 조건이 방금 변경되었습니다. 새 정보로 확인하려면 항구를 다시 선택하세요.',
          zh: '交货条件刚刚变动，请重新选择港口以确认最新信息。',
        })}</p>}
        {failed && <p className="feeder-chart-notice" role="alert">{pick({
          en: 'Feeder sailing was not confirmed. Check the route and try again.',
          vi: 'Chuyến nối chưa được xác nhận. Kiểm tra lại tuyến rồi thử lại.',
          ko: '피더 항해가 확정되지 않았습니다. 항로를 확인하고 다시 시도하세요.',
          zh: '支线接驳未确认，请检查航线后重试。',
        })}</p>}
        <footer className="feeder-chart-footer">
          <p><Navigation size={15} aria-hidden="true" />{pick({
            en: 'Each vessel gets one feeder sailing per match.',
            vi: 'Mỗi tàu có một chuyến nối trong cả ván.',
            ko: '각 선박은 경기당 한 번의 피더 항해를 사용할 수 있습니다.',
            zh: '每艘船每局仅有一次支线接驳机会。',
          })}</p>
          {owner && option && optionLoc && <button type="button" className="feeder-chart-submit" data-feeder-chart-sail={option.tileId}
            disabled={pending || termsChanged} onClick={event => sail(event.detail === 0)}>
            {pending
              ? pick({ en: 'Confirming…', vi: 'Đang xác nhận…', ko: '확인 중…', zh: '确认中…' })
              : pick({
                  en: `Sail feeder to ${optionLoc.name}`,
                  vi: `Nối chuyến đến ${optionLoc.name}`,
                  ko: `${optionLoc.name}(으)로 피더 항해`,
                  zh: `支线接驳至${optionLoc.name}`,
                })}<ArrowRight size={16} aria-hidden="true" />
          </button>}
        </footer>
      </> : <div className="feeder-chart-ended">
        <p role="status">{pending
          ? pick({ en: 'Confirming feeder sailing…', vi: 'Đang xác nhận chuyến nối…', ko: '피더 항해 확인 중…', zh: '正在确认支线接驳…' })
          : changedManifest && turn === opened.turn && captain?.id === captainId
            ? pick({
                en: 'Waybill changed. Close and reopen the chart to view current routes.',
                vi: 'Vận đơn đã thay đổi. Đóng hải đồ và mở lại để xem các tuyến hiện tại.',
                ko: '운송장이 변경되었습니다. 해도를 닫고 다시 열어 현재 항로를 확인하세요.',
                zh: '提单已变更，请关闭海图后重新打开查看当前航线。',
              })
            : pick({
                en: 'Feeder sailing from this berth is no longer available.',
                vi: 'Chuyến nối từ bến này đã kết thúc.',
                ko: '이 부두에서의 피더 항해가 종료되었습니다.',
                zh: '从该泊位出发的支线接驳已结束。',
              })}</p>
        <button type="button" ref={returnButton} onClick={onClose}>{pick({ en: 'Back to board', vi: 'Về bàn cờ', ko: '보드로 돌아가기', zh: '返回棋盘' })}</button>
      </div>}
    </section>
  </BoardDialog>;
}
