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

export function SeatChips({ amount }: { amount: number }) {
  const rackId = React.useId();
  let remaining = amount;
  const piles = denominations.flatMap(([value, color]) => {
    const count = Math.floor(remaining / value);
    remaining %= value;
    return count ? [{ value, color, count }] : [];
  });
  if (!piles.length) return null;
  return (
    <span
      className="pr-seat-chips"
      role="img"
      aria-label={piles
        .map(({ value, count }) => count + ' × ' + value.toLocaleString())
        .join(' + ')}
      style={{ '--columns': Math.min(4, piles.length) } as React.CSSProperties}
    >
      {piles.map(({ value, color, count }) => {
        // Repeat the rim once per chip, compressing tall stacks to fit the seat.
        const height = Math.min(30, count * 3.5);
        const pitch = height / count;
        const rim = rackId + '-rim-' + value;
        return (
          <svg
            key={value}
            className="pr-chip-pile"
            aria-hidden="true"
            width="32"
            height={height + 14}
            viewBox={`0 -7 32 ${height + 14}`}
          >
            <defs>
              <pattern
                id={rim}
                patternUnits="userSpaceOnUse"
                width="32"
                height={pitch}
              >
                <rect width="32" height={pitch} fill={color} />
                <path
                  d={`M5 0v${pitch}m18 0V0`}
                  stroke="#eadfc9"
                  strokeWidth="3"
                />
                <path
                  d={`M0 ${pitch}h32`}
                  stroke="#202320"
                  strokeWidth={Math.min(1, pitch / 2)}
                />
              </pattern>
            </defs>
            <path
              d={`M1 0v${height}a15 5 0 0 0 30 0V0Z`}
              fill={`url(#${rim})`}
              stroke="#332f24"
              strokeWidth=".8"
            />
            <ellipse
              cx="16"
              cy="0"
              rx="15"
              ry="5.8"
              fill={color}
              stroke="#d1bea0"
            />
            <ellipse
              cx="16"
              cy="0"
              rx="13"
              ry="4.4"
              fill="none"
              stroke="#ede1bd"
              strokeWidth="1.8"
              strokeDasharray="4 6"
            />
            <text
              x="16"
              y="3"
              textAnchor="middle"
              fill={value === 10 ? '#28291e' : '#fff7da'}
              stroke={value === 10 ? '#efe2cd' : '#28291e'}
              strokeWidth="1.2"
              paintOrder="stroke"
              fontSize="9"
              fontWeight="700"
            >
              {value >= 1000 ? value / 1000 + 'k' : value}
            </text>
          </svg>
        );
      })}
    </span>
  );
}
