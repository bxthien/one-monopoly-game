import React from 'react';
const denominations = [
  [5000, '#bc974a'],
  [1000, '#a73551'],
  [500, '#694777'],
  [100, '#353441'],
  [25, '#34866d'],
  [10, '#ded4bc'],
  [5, '#416899'],
  [1, '#b87948'],
] as const;

export function ChipStack({ amount }: { amount: number }) {
  let rest = amount;
  const chips: string[] = [];
  for (const [value, color] of denominations) {
    const n = Math.floor(rest / value);
    rest %= value;
    for (let i = 0; i < Math.min(3, n); i++) chips.push(color);
  }
  return (
    <span aria-hidden className="pr-chips">
      {(chips.length ? chips : ['#d1c5ad']).slice(0, 8).map((c, i) => (
        <i
          key={i}
          style={{ '--chip': c, bottom: i * 2.7 } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

// Keep the count explicit even when a large stack is drawn at compact table size.
export function SeatChips({ amount }: { amount: number }) {
  let remaining = amount;
  const piles = denominations.flatMap(([value, color]) => {
    const count = Math.floor(remaining / value);
    remaining %= value;
    return count ? [{ value, color, count }] : [];
  });
  if (!piles.length) return null;
  const breakdown = piles
    .map(({ value, count }) => count + ' × ' + value.toLocaleString())
    .join(' + ');
  return (
    <span
      className="pr-seat-chips"
      role="img"
      aria-label={breakdown}
      title={breakdown}
    >
      {piles.map(({ value, color, count }) => (
        <span key={value} className="pr-chip-pile">
          <svg viewBox="0 0 32 23" aria-hidden="true">
            {Array.from({ length: Math.min(count, 4) }, (_, index) => (
              <g
                key={index}
                transform={'translate(0 ' + (13 - index * 2.5) + ')'}
              >
                <ellipse cx="16" cy="2" rx="15" ry="6" fill="#242723" />
                <ellipse
                  cx="16"
                  cy="0"
                  rx="15"
                  ry="6.2"
                  fill={color}
                  stroke="#d1bea0"
                  strokeWidth=".8"
                />
                <ellipse
                  cx="16"
                  cy="0"
                  rx="13.4"
                  ry="4.8"
                  fill="none"
                  stroke="#ede1bd"
                  strokeWidth="2"
                  strokeDasharray="4 6"
                />
              </g>
            ))}
            <text
              x="16"
              y={16 - (Math.min(count, 4) - 1) * 2.5}
              textAnchor="middle"
              fill={value === 10 ? '#28291e' : '#fff7da'}
              stroke={value === 10 ? '#efe2cd' : '#28291e'}
              strokeWidth="1.4"
              paintOrder="stroke"
              fontSize="9"
              fontWeight="700"
            >
              {value >= 1000 ? value / 1000 + 'k' : value}
            </text>
          </svg>
          <span aria-hidden="true">×{count}</span>
        </span>
      ))}
    </span>
  );
}
