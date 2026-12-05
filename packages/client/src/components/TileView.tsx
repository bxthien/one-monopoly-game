import React from 'react';
import { BoardTile, LOOP_GROUPS_CONFIG, Player, type PortStock, PropertyState } from '@one-monopoly/shared';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { PortMiniature } from './ports/PortMiniature.js';
import { localizePort, portGuide } from './ports/portGuide.js';
import type { PortTenderNotice } from './ports/portTender.js';
import { Anchor, Check, Flag, Handshake, Leaf, Compass, LifeBuoy, Navigation, Sailboat, Waves, Wind } from 'lucide-react';
import { TileEngraving } from './TileEngraving.js';
import type { RentReceipt } from './useBoardPlayback.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName, localizeTileName } from '../i18n/helpers.js';
import './tile-claim.css';
import './tile-rent.css';
import './tile-mission.css';
import './tile-weather.css';
import './ports/port-layout.css';
import './logistics-board.css';
import './truck-appointments.css';
import './harbor-tabletop.css';

function TileWeather({ id }: { id: number }) {
  return (
    <span className="tile-weather-surface" aria-hidden="true"
      data-shower={id % 4 === 1 || undefined}
      data-ripple={id % 8 === 1 || undefined}
      style={{
        '--wet-x': `${12 + (id * 31) % 74}%`,
        '--rain-delay': `-${(id * 137) % 1600}ms`,
      } as React.CSSProperties}
    />
  );
}

const seamarks = [Compass, Wind, Waves, LifeBuoy, Navigation, Anchor, Sailboat];

interface LogisticsTileProps {
  tile: BoardTile;
  stock?: PortStock;
  tender: PortTenderNotice | null;
  heldTrucks?: number;
  placement: React.CSSProperties;
  is3D: boolean;
  onClick: () => void;
}

export function LogisticsTile({ tile, stock, tender, heldTrucks = 0, placement, is3D, onClick }: LogisticsTileProps) {
  const { lang, pick } = useI18n();
  const port = portGuide[tile.code];
  if (!port) {
    const Mark = seamarks[tile.id % seamarks.length];
    return (
      <div className="board-tile logistics-seamark" style={placement} data-seamark={tile.id} aria-hidden="true">
        <TileWeather id={tile.id} />
        <span className="harbor-seamark-coin"><Mark strokeWidth={1.7} /></span>
      </div>
    );
  }
  const portName = localizePort(port, lang).name;
  const holdsLabel = heldTrucks
    ? pick({
        en: `${heldTrucks} import truck(s) reserved.`,
        vi: `${heldTrucks} xe nhận hàng đã được giữ chỗ.`,
        ko: `수입 트럭 ${heldTrucks}대 예약됨.`,
        zh: `已预约 ${heldTrucks} 辆提货卡车。`,
      })
    : '';
  const stockSummary = stock
    ? pick({
        en: `${stock.supply} export trucks, ${stock.demand} import trucks, ${stock.empties} empty containers.`,
        vi: `${stock.supply} xe chở hàng xuất, ${stock.demand} xe chờ hàng nhập, ${stock.empties} vỏ rỗng.`,
        ko: `수출 트럭 ${stock.supply}대, 수입 트럭 ${stock.demand}대, 공컨테이너 ${stock.empties}개.`,
        zh: `${stock.supply} 辆出口卡车，${stock.demand} 辆提货卡车，${stock.empties} 个空箱。`,
      })
    : '';
  const inspectLabel = pick({
    en: `Inspect ${portName}.`,
    vi: `Xem cảng ${portName}.`,
    ko: `${portName} 항구 보기.`,
    zh: `查看${portName}港。`,
  });
  return (
    <button type="button" className="board-tile logistics-port" style={{...placement, '--loop-ink': tile.group ? LOOP_GROUPS_CONFIG[tile.group].color : '#d82376'} as React.CSSProperties} data-port-tile={tile.code}
      data-terminal-tile={tile.id} data-port-tender={tender?.phase} data-port-truck-hold={heldTrucks || undefined} aria-haspopup="dialog" onClick={onClick}
      aria-label={`${inspectLabel} ${tender ? tender.label + '. ' : ''}${stockSummary} ${holdsLabel}`.trim()}>
      <TileWeather id={tile.id} />
      <span className="tile-index-num" aria-hidden="true">{tile.id + 1}</span>
      <PortMiniature code={tile.code} variant="tile" is3D={is3D} />
      {heldTrucks > 0 && <span className="terminal-truck-marker" data-held-truck-marker title={holdsLabel} aria-hidden="true">
        <svg viewBox="0 0 18 15" focusable="false">
          <path d="M1 8h8.6V4h3.5l3.4 3.7v3.2H1z" fill="currentColor" />
          <path d="M11 5.3h1.6l1.8 2h-3.4z" fill="#2e6565" />
          <g fill="currentColor" stroke="#2e6565" strokeWidth=".9"><circle cx="4.2" cy="11.9" r="2" /><circle cx="13.6" cy="11.9" r="2" /></g>
          <path d="m2.4 3.9 1.8 1.8L7.7 2" fill="none" stroke="#f8d778" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>}
      {tender && <span className="port-tender-flag" title={tender.label} aria-hidden="true">
        {tender.phase === 'open' ? <Flag /> : <Check />}
      </span>}
      <span className="harbor-port-name logistics-name" data-long={portName.length > 10 || undefined} title={portName}>{portName}</span>
      <strong className="logistics-code">{tile.code}</strong>
      {stock && (
        <span className="logistics-stock" aria-hidden="true">
          <span className="stock-out" title={pick({ en: 'Export trucks', vi: 'Xe chở hàng xuất', ko: '수출 트럭', zh: '出口卡车' })}>↑{stock.supply}</span>
          <span className="stock-in" title={pick({ en: 'Import trucks', vi: 'Xe chờ hàng nhập', ko: '수입 트럭', zh: '提货卡车' })}>↓{stock.demand}</span>
          <span className="stock-empty" title={pick({ en: 'Empty containers at yard', vi: 'Vỏ rỗng tại bãi', ko: '야드 공컨테이너', zh: '堆场空箱' })}>□{stock.empties}</span>
        </span>
      )}
    </button>
  );
}

interface Props {
  tile: BoardTile;
  property?: PropertyState;
  owner?: Player;
  claim?: { playerId: string; tileId: number; price: number };
  auctioned?: boolean;
  missionTarget?: boolean;
  receipt?: RentReceipt;
  playersOnTile?: Player[];
  currentRent?: number;
  onClick?: () => void;
  orientation: 'bottom' | 'left' | 'top' | 'right' | 'corner';
  is3D?: boolean;
  movingPlayerIds?: Set<string>;
  myPlayerId?: string | null;
  isHighlighted?: boolean;
  isGroupComplete?: boolean;
}

export const TileView: React.FC<Props> = ({
  tile,
  property,
  owner,
  claim,
  auctioned,
  missionTarget,
  receipt,
  playersOnTile,
  currentRent,
  onClick,
  orientation,
  is3D = false,
  movingPlayerIds,
  myPlayerId,
  isHighlighted = false,
  isGroupComplete = false,
}) => {
  const { lang, t, pick } = useI18n();
  const groupConfig = tile.group ? LOOP_GROUPS_CONFIG[tile.group] : null;
  const isCorner = orientation === 'corner';
  const isPort = tile.type === 'PORT' || tile.type === 'GO';
  const isFreshClaim = owner && claim?.tileId === tile.id && claim.playerId === owner.id;
  const port = isPort ? portGuide[tile.code] : undefined;
  const portName = port ? localizePort(port, lang).name : undefined;

  // Format Container & ONE Innovation badge (in 3D mode, true 6-face ContainerStack3D renders on the board)
  const renderContainers = () => {
    if (!property || property.containerLevel <= 0) return null;
    if (is3D) return null;

    if (property.containerLevel === 5) {
      return (
        <span className="flex items-center gap-0.5 bg-gradient-to-r from-[#ff47ab] to-[#E1007A] text-white px-1 py-0.2 rounded-[2px] border border-[#870048] text-[7px] font-black shadow-xs whitespace-nowrap">
          <span>24K</span>
          {property.hasGreenFleet && <span className="text-emerald-300">🌱</span>}
        </span>
      );
    }

    return (
      <span className="flex items-center gap-0.5">
        {Array.from({ length: property.containerLevel }).map((_, i) => (
          <span
            key={i}
            className="w-3 h-2 rounded-[1px] bg-[#E1007A] border border-[#870048] shadow-[0_1px_1px_rgba(0,0,0,0.3)]"
            style={{
              backgroundImage: 'repeating-linear-gradient(90deg, rgba(60,0,30,0.35) 0 1px, transparent 1px 2.5px)',
            }}
            title={pick({ en: `Container Lot ${i + 1}`, vi: `Lô Container ${i + 1}`, ko: `컨테이너 로트 ${i + 1}`, zh: `集装箱组 ${i + 1}` })}
          />
        ))}
      </span>
    );
  };

  // Hiển thị CƯỚC (khi đã mua) hoặc GIÁ (chưa mua)
  const renderPriceOrRent = () => {
    if (tile.type === 'GO') {
      return <span className="text-emerald-600 font-black text-[9px] sm:text-[10px] leading-none whitespace-nowrap">+$200M</span>;
    }
    if (tile.type === 'TAX') {
      return <span className="text-red-600 font-black text-[9px] sm:text-[10px] leading-none whitespace-nowrap">-${tile.taxAmount}M</span>;
    }
    if (tile.type === 'CUSTOMS_HOLD') {
      return <span className="text-amber-700 font-black text-[8px] sm:text-[9px] leading-none whitespace-nowrap">{t('tile.customsHold')}</span>;
    }
    if (tile.type === 'FREE_ANCHOR' || tile.type === 'CANAL_TRANSIT') {
      return <span className="text-teal-700 font-black text-[8px] sm:text-[9px] leading-none whitespace-nowrap">{pick({ en: 'TRANSIT', vi: 'QUÁ CẢNH', ko: '통과', zh: '通行' })}</span>;
    }
    if (tile.type === 'GO_TO_HOLD') {
      return <span className="text-red-700 font-black text-[8px] sm:text-[9px] leading-none whitespace-nowrap">{pick({ en: 'DETAIN', vi: 'TẠM GIỮ', ko: '억류', zh: '扣留' })}</span>;
    }
    if (tile.type === 'MARKET_CARD') {
      return <span className="text-pink-600 font-black text-[8px] sm:text-[9px] leading-none whitespace-nowrap">{t('tile.marketCard')}</span>;
    }
    if (tile.type === 'OPS_CARD') {
      return <span className="text-amber-600 font-black text-[8px] sm:text-[9px] leading-none whitespace-nowrap">{t('tile.opsCard')}</span>;
    }

    if (owner) {
      if (property?.isMortgaged) {
        return <span className="text-gray-400 font-black text-[8px] sm:text-[9px] leading-none whitespace-nowrap">{t('tile.mortgaged')}</span>;
      }
      return (
        <span className="font-black text-[9px] sm:text-[10px] text-[#E1007A] leading-none whitespace-nowrap flex items-center justify-center gap-0.5">
          {isGroupComplete && property?.containerLevel === 0 && (
            <span className="bg-amber-400 text-amber-950 px-1 py-0.2 rounded-[2px] text-[7px] font-bold shadow-xs" title={t('property.monopolyMultiplier')}>
              x2
            </span>
          )}
          ${currentRent}M
        </span>
      );
    }

    return (
      <span className="font-black text-[9px] sm:text-[10px] text-gray-700 leading-none whitespace-nowrap">
        ${tile.price}M
      </span>
    );
  };

  // Rút gọn mã ô hiển thị
  const getDisplayCode = () => {
    if (tile.code === 'CUSTOMS_HOLD') return 'HOLD';
    if (tile.code === 'FREE_ANCHOR') return 'CANAL';
    if (tile.code === 'CANAL') return 'CANAL';
    if (tile.code === 'GO_TO_HOLD') return 'TO HOLD';
    if (tile.code.startsWith('MARKET')) return 'MKT';
    if (tile.code.startsWith('OPS')) return 'OPS';
    if (tile.code === 'CARBON-TAX') return 'CARBON';
    if (tile.code === 'ONE-QUOTE') return 'QUOTE';
    if (tile.code === 'ECO-CALC') return 'ECO';
    return tile.code;
  };

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-tile-type={tile.type}
      data-tile-edge={orientation}
      data-port-tile={isPort ? tile.code : undefined}
      data-auction={auctioned || undefined}
      data-mission-target={missionTarget || undefined}
      data-claim-edge={isFreshClaim ? orientation : undefined}
      data-has-rent={receipt ? 'true' : undefined}
      onClick={onClick}
      className={`board-tile relative w-full h-full flex flex-col justify-between border focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 transition cursor-pointer select-none overflow-hidden ${
        isCorner ? 'p-1.5' : 'p-0.5'
      } ${isCorner ? 'chart-corner' : ''} ${property?.isMortgaged ? 'chart-mortgaged' : ''}`}
      style={{
        '--loop-ink': groupConfig?.color ?? '#cf2172',
        '--tile-owner-color': owner && TOKEN_CONFIG[owner.token].color,
        '--weather-inset': owner ? 'var(--tile-owner-ring, 3px)' : undefined,
        boxShadow: owner ? 'inset 0 0 0 var(--tile-owner-ring, 3px) var(--tile-owner-color)' : undefined,
        transformStyle: is3D ? 'preserve-3d' : undefined,
      } as React.CSSProperties}
    >
      <span className="sr-only">
        {pick({
          en: `Inspect ${localizeTileName(tile.id, lang)}. `,
          vi: `Xem chi tiết ô ${localizeTileName(tile.id, lang)}. `,
          ko: `${localizeTileName(tile.id, lang)} 상세 보기. `,
          zh: `查看${localizeTileName(tile.id, lang)}详情。`,
        })}
        {missionTarget && pick({ en: 'Your mission target. ', vi: 'Mục tiêu nhiệm vụ của bạn. ', ko: '내 미션 목표. ', zh: '你的任务目标。' })}
        {auctioned && pick({ en: 'Auction in progress. ', vi: 'Đang đấu giá. ', ko: '경매 진행 중. ', zh: '正在拍卖。' })}
        {owner && pick({
          en: `Owner: ${localizeBotName(owner.name, lang)}. `,
          vi: `Chủ sở hữu: ${localizeBotName(owner.name, lang)}. `,
          ko: `소유자: ${localizeBotName(owner.name, lang)}. `,
          zh: `所有者：${localizeBotName(owner.name, lang)}。`,
        })}
      </span>
      <TileWeather id={tile.id} />
      <span className="tile-index-num" aria-hidden="true">{tile.id + 1}</span>
      {/* KHUNG NỘI DUNG XOAY ĐỒNG BỘ: Vạch màu nằm INSIDE để luôn ở phía trên của mã cảng và song song với chữ */}
      <span
        className={`tile-content flex-1 flex flex-col items-center justify-between p-0.5 w-full h-full text-center ${is3D && (orientation === 'left' || orientation === 'right') ? 'rotate-90' : ''}`}
      >
        {/* VẠCH MÀU PHÂN BIỆT NHÓM TUYẾN - LUÔN Ở PHÍA TRÊN CỦA MÃ CẢNG */}
        {groupConfig ? (
          <span
            className="tile-group-color w-full h-2 shrink-0 mb-0.5"
            style={{ backgroundColor: groupConfig.color }}
          />
        ) : isPort ? (
          <span className="port-start-stripe" aria-hidden="true" />
        ) : (
          <TileEngraving tile={tile} />
        )}
        {isPort && <PortMiniature code={tile.code} variant="tile" is3D={is3D} />}
        {portName && <span className="harbor-port-name" data-long={portName.length > 10 || undefined} title={portName}>{portName}</span>}
        {tile.type === 'GO' && <span className="harbor-start" aria-hidden="true">GO ↑</span>}

        {/* MÃ CẢNG - ĐẶT NGAY DƯỚI VẠCH MÀU, CHỮ TO RÕ NÉT */}
        <span className="tile-code-row flex items-center justify-center gap-0.5 w-full my-auto">
          <span className="tile-code text-[10px] sm:text-[11px] font-bold leading-none whitespace-nowrap">
            {getDisplayCode()}
          </span>
          {property?.hasGreenFleet && (
            <span className="tile-upgrade" title={pick({ en: 'Green Fuel Fleet', vi: 'Tàu Nhiên Liệu Xanh', ko: '친환경 선대', zh: '绿色燃料船队' })}>
              <Leaf className="w-2.5 h-2.5 text-emerald-500 fill-emerald-500 shrink-0" />
            </span>
          )}
          {property?.slotCharter?.active && (
            <span className="tile-upgrade" title={pick({ en: 'Slot Charter Active', vi: 'Đang chia sẻ chỗ (Slot Charter)', ko: '선복 공유 활성화', zh: '舱位共享中' })}>
              <Handshake className="w-2.5 h-2.5 text-blue-500 shrink-0" />
            </span>
          )}
        </span>

        {/* Lô Container (nếu có) */}
        {property && property.containerLevel > 0 && (
          <span className="tile-upgrade my-0.5 shrink-0">{renderContainers()}</span>
        )}

        {/* CƯỚC HOẶC GIÁ */}
        <span className="tile-amount mt-0.5 flex items-center justify-center w-full">
          {renderPriceOrRent()}
        </span>
      </span>

      {isHighlighted && (
        <span className="absolute inset-0 z-30 pointer-events-none rounded-sm border-2 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.9)] animate-pulse" />
      )}
      {missionTarget && (
        <svg className="tile-mission-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="10.7" fill="#124d50" stroke="#fff3ca" strokeWidth="1.8" />
          <path d="M12 3.6l2.1 6.3 6.3 2.1-6.3 2.1-2.1 6.3-2.1-6.3L3.6 12l6.3-2.1z" fill="#ffdb79" />
          <path d="M12 3.6v8.4L9.9 9.9zM20.4 12H12l2.1-2.1zM12 20.4V12l2.1 2.1zM3.6 12H12l-2.1 2.1z" fill="#fff9e5" />
        </svg>
      )}
      {owner && (
        <span className="tile-owner-pennant" title={pick({
          en: `Owner: ${localizeBotName(owner.name, lang)}`,
          vi: `Chủ sở hữu: ${localizeBotName(owner.name, lang)}`,
          ko: `소유자: ${localizeBotName(owner.name, lang)}`,
          zh: `所有者：${localizeBotName(owner.name, lang)}`,
        })} aria-hidden="true">
          <Flag />
        </span>
      )}
      {isFreshClaim && (
        <span className="tile-claim-effect" aria-hidden="true">
          <span className="tile-claim-ripple" />
          <span className="tile-claim-marker"><Flag className="tile-claim-flag" /></span>
        </span>
      )}
    </button>
  );
};
