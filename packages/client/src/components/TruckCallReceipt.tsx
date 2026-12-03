import { useLayoutEffect, useRef } from 'react';
import { BOARD_TILES, type GameEvent, type PortStock } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName } from '../i18n/helpers.js';
import { localizePort, portGuide } from './ports/portGuide.js';
import { paintPort, studioLight } from './ports/projection.js';
import { buildYardShunter } from './yardShunterModel.js';
import './truck-call-receipt.css';

export type TruckCallEvent = Extract<GameEvent, { type: 'PORT_TRUCK_CALLED' }>;

const models: Partial<Record<'export' | 'import', ReturnType<typeof buildYardShunter>>> = {};

function YardGate({ operation, is3D }: { operation: TruckCallEvent['operation']; is3D: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const loaded = operation === 'export';
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const model = models[operation] ??= buildYardShunter(loaded);
    // Paint once per camera or payload. CSS moves the resulting image through the gate.
    paintPort(ctx, model, is3D ? 2.59 : Math.PI, is3D ? .32 : .03, studioLight);
  }, [operation, loaded, is3D]);
  return <div className="yard-lane" aria-hidden="true">
    <svg className="yard-ground" viewBox="0 0 184 56" preserveAspectRatio="none">
      <path d="M0 31 184 18V56H0Z" fill="#d7e2d8" />
      <path d="m0 40 184-13M0 53l184-12" stroke="#b0c1b5" strokeWidth="1" />
      <path d="m0 48 184-13" stroke="#fbf9e5" strokeWidth="1.5" strokeDasharray="9 9" />
    </svg>
    <div className="yard-shunter" data-truck-box={loaded || undefined}>
      <canvas width={294} height={114} ref={canvas} />
    </div>
    <div className="yard-gate"><i className="yard-gate-arm" /></div>
  </div>;
}

export function TruckCallReceipt({ call, captain, stock, is3D }: {
  call: TruckCallEvent; captain: string; stock: PortStock; is3D: boolean;
}) {
  const { lang, pick } = useI18n();
  const port = portGuide[BOARD_TILES[call.tileId].code];
  const portName = localizePort(port, lang).name;
  const captainName = localizeBotName(captain, lang);
  const loaded = call.operation === 'export';
  return <div className="truck-call-receipt" data-truck-receipt data-truck-kind={call.operation}
    data-port-code={port.code} data-view={is3D ? 'tilted' : 'flat'}>
    <YardGate operation={call.operation} is3D={is3D} />
    <div className="yard-call-copy">
      <p>{loaded
        ? pick({
          en: <><b>{captainName} called an export truck early</b> · {portName}</>,
          vi: <><b>{captainName} gọi sớm xe xuất</b> · {portName}</>,
          ko: <><b>{captainName}님이 수출 트럭을 조기 호출함</b> · {portName}</>,
          zh: <><b>{captainName}提前调派了出口卡车</b> · {portName}</>,
        })
        : pick({
          en: <><b>{captainName} called a pickup truck early</b> · {portName}</>,
          vi: <><b>{captainName} gọi sớm xe nhận hàng</b> · {portName}</>,
          ko: <><b>{captainName}님이 인수 트럭을 조기 호출함</b> · {portName}</>,
          zh: <><b>{captainName}提前调派了提货卡车</b> · {portName}</>,
        })}</p>
      <p className="yard-call-result">{loaded
        ? pick({
          en: `Stuffed 1 empty · ${stock.supply} export trucks, ${stock.empties} empties left`,
          vi: `Đã đóng 1 vỏ rỗng · ${stock.supply} xe xuất, còn ${stock.empties} vỏ`,
          ko: `공컨테이너 1개 적입 · 수출 트럭 ${stock.supply}대, 공컨테이너 ${stock.empties}개 남음`,
          zh: `已装箱 1 个空箱 · 出口车 ${stock.supply} 辆，剩余空箱 ${stock.empties} 个`,
        })
        : pick({
          en: `Added 1 receiving slot · ${stock.demand} pickup trucks at port`,
          vi: `Đã thêm 1 chỗ nhận hàng · ${stock.demand} xe nhận tại bến`,
          ko: `인수 슬롯 1개 추가 · 부두 인수 트럭 ${stock.demand}대`,
          zh: `新增 1 个收货位 · 码头提货车 ${stock.demand} 辆`,
        })}</p>
    </div>
    <small className="yard-call-schedule">{pick({
      en: `Round ${call.scheduledRound} schedule`,
      vi: `Lịch vòng ${call.scheduledRound}`,
      ko: `${call.scheduledRound}라운드 일정`,
      zh: `第 ${call.scheduledRound} 轮排班`,
    })}</small>
  </div>;
}
