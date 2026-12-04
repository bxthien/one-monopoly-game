import React from 'react';
import type { Orientation, ShipId } from '@one-games/battleship-shared';

interface ShipSvgProps {
  shipId: ShipId;
  length: number;
  orientation: Orientation;
  isSunk?: boolean;
}

export const ShipSvg: React.FC<ShipSvgProps> = ({ shipId, length, orientation, isSunk = false }) => {
  const w = 100 * length;
  const h = 100;
  const hullColor = isSunk ? '#475569' : '#E1007A';
  const deckColor = isSunk ? '#334155' : '#9D174D';
  const accentColor = isSunk ? '#94a3b8' : '#F472B6';

  return (
    <div className="w-full h-full pointer-events-none select-none flex items-center justify-center">
      <svg
        viewBox={orientation === 'V' ? `0 0 ${h} ${w}` : `0 0 ${w} ${h}`}
        className="w-full h-full drop-shadow-sm"
        preserveAspectRatio="none"
      >
        <g transform={orientation === 'V' ? `translate(${h} 0) rotate(90)` : undefined}>
          {/* Hull */}
          <path
            d={`M 14 24 L ${w - 34} 20 Q ${w - 8} 50 ${w - 34} 80 L 14 76 Q 6 50 14 24 Z`}
            fill={hullColor}
            stroke={isSunk ? '#1e293b' : '#ffffff'}
            strokeWidth="3"
          />
          {/* Deck */}
          <rect
            x="22"
            y="31"
            width={Math.max(20, w - 68)}
            height="38"
            rx="6"
            fill={deckColor}
            opacity="0.85"
          />
          {/* Container bays / bridge */}
          {Array.from({ length: Math.max(1, length - 1) }).map((_, idx) => (
            <rect
              key={idx}
              x={28 + idx * 82}
              y="36"
              width="56"
              height="28"
              rx="3"
              fill={idx === length - 2 ? '#ffffff' : accentColor}
              opacity={idx === length - 2 ? 0.92 : 0.78}
            />
          ))}
          {/* Bow stripe */}
          {shipId === 'ONE_INNOVATION' && (
            <circle cx={w - 28} cy="50" r="6" fill="#ffffff" opacity="0.9" />
          )}
        </g>
      </svg>
    </div>
  );
};
