import React from 'react';
import type { Orientation } from '@one-games/battleship-shared';

interface ShipSvgProps {
  name: string;
  length: number;
  orientation: Orientation;
  isSunk?: boolean;
}

export const ShipSvg: React.FC<ShipSvgProps> = ({ name, length, orientation, isSunk = false }) => {
  const w = 100 * length;
  const h = 100;
  const nameSize = Math.min(20, (w - 76) / (Math.max(1, name.length) * .63));

  return (
    <div className="w-full h-full pointer-events-none select-none flex items-center justify-center">
      <svg
        role="img"
        aria-label={name}
        viewBox={orientation === 'V' ? `0 0 ${h} ${w}` : `0 0 ${w} ${h}`}
        className="w-full h-full drop-shadow-sm"
        preserveAspectRatio="none"
      >
        <title>{name}</title>
        <g transform={orientation === 'V' ? `translate(${h} 0) rotate(90)` : undefined}>
          <path
            d={`M 14 24 L ${w - 34} 20 Q ${w - 8} 50 ${w - 34} 80 L 14 76 Q 6 50 14 24 Z`}
            fill={isSunk ? '#475569' : '#b4c7c2'}
            stroke={isSunk ? '#263a44' : '#edf1df'}
            strokeWidth="3"
          />
          <rect x="22" y="29" width={w - 67} height="43" rx="5" fill={isSunk ? '#384853' : '#324e55'} />
          {Array.from({ length: length - 1 }, (_, idx) => (
            <rect
              key={idx}
              x={29 + idx * 82}
              y="33"
              width="55"
              height="12"
              rx="2"
              fill={isSunk ? '#889699' : idx === length - 2 ? '#f0ead9' : '#dbaf80'}
            />
          ))}
          <text x={(w - 24) / 2} y="65.5" textAnchor="middle" fontFamily="system-ui, sans-serif"
            fontSize={nameSize} fontWeight="700" fill={isSunk ? '#c6d1cd' : '#fff6da'}>{name}</text>
        </g>
      </svg>
    </div>
  );
};
