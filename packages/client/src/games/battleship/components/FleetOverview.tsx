import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { PlacedShip, ShipNames, ShotRecord } from '@one-games/battleship-shared';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

interface FleetOverviewProps {
  gridSize: number;
  ownFleet: boolean;
  shipNames?: ShipNames;
  ships: readonly PlacedShip[];
  shots: readonly ShotRecord[];
  onSwap: () => void;
}

const CELL = 10;

// This chart draws only the ship positions and shots in the player's projection.
// Enemy fleet summaries describe ship types, never their positions.
export function FleetOverview({ gridSize, ownFleet, ships, shipNames, shots, onSwap }: FleetOverviewProps) {
  const { pick, shipName } = useBattleshipText(shipNames);
  const size = gridSize * CELL;
  const title = ownFleet
    ? pick({ en: 'Your fleet', vi: 'Hạm đội của bạn', ko: '내 함대', zh: '我的舰队' })
    : pick({ en: 'Target waters', vi: 'Hải phận địch', ko: '표적 해역', zh: '目标海域' });
  const action = ownFleet
    ? pick({
        en: 'Show your fleet on the main chart',
        vi: 'Mở hạm đội của bạn trên hải đồ chính',
        ko: '주 해도에 내 함대 표시',
        zh: '在主海图显示我的舰队',
      })
    : pick({
        en: 'Show target waters on the main chart',
        vi: 'Mở hải phận địch trên hải đồ chính',
        ko: '주 해도에 표적 해역 표시',
        zh: '在主海图显示目标海域',
      });
  const gridLines = Array.from({ length: gridSize - 1 }, (_, i) => {
    const offset = (i + 1) * CELL;
    return `M${offset} 0v${size} M0 ${offset}h${size}`;
  }).join(' ');

  return (
    <button
      type="button"
      className="naval-overview"
      data-testid="bs-overview-swap"
      aria-label={action}
      aria-controls="bs-primary-chart"
      onClick={onSwap}
    >
      <svg
        className="naval-overview-map"
        data-testid="bs-overview-map"
        data-mode={ownFleet ? 'own' : 'enemy'}
        viewBox={`-1 -1 ${size + 2} ${size + 2}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <rect className="naval-overview-sea" width={size} height={size} rx="2" />
        <path className="naval-overview-lines" d={gridLines} />
        {ships.map((ship) => {
          const length = ship.length * CELL;
          const vertical = ship.orientation === 'V';
          const x = ship.origin.col * CELL + (vertical ? CELL : 0);
          const y = ship.origin.row * CELL;
          const transform = `translate(${x} ${y})${vertical ? ' rotate(90)' : ''}`;
          return (
            <g
              key={ship.id}
              data-visible-ship={ship.id}
              transform={transform}
              className={ship.isSunk ? 'naval-overview-wreck' : 'naval-overview-hull'}
            >
              <title>{shipName(ship.id)}</title>
              <path
                d={`M1 2.8 L3 1.7 H${length - 7} Q${length - 3} 1.8 ${length - 1} 5 Q${length - 3} 8.2 ${length - 7} 8.3 H3 L1 7.2 Z`}
              />
              <path className="naval-overview-deck" d={`M4 5 H${length - 7}`} />
            </g>
          );
        })}
        {shots.map((shot) => {
          const x = (shot.col + 0.5) * CELL;
          const y = (shot.row + 0.5) * CELL;
          const key = `${shot.row},${shot.col}`;
          return shot.outcome === 'miss' ? (
            <circle key={key} data-shot="miss" className="naval-overview-miss" cx={x} cy={y} r="1.5" />
          ) : (
            <path
              key={key}
              data-shot={shot.outcome}
              className="naval-overview-hit"
              d={`M${x - 2.4} ${y - 2.4}l4.8 4.8 M${x + 2.4} ${y - 2.4}l-4.8 4.8`}
            />
          );
        })}
      </svg>
      <span className="naval-overview-copy">
        <strong>{title}</strong>
        <span className="naval-overview-action">
          <ArrowLeftRight size={14} aria-hidden />
          {pick({ en: 'Swap charts', vi: 'Đổi hải đồ', ko: '해도 전환', zh: '交换海图' })}
        </span>
      </span>
    </button>
  );
}
