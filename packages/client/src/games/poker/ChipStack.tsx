import React from 'react';
export function ChipStack({ amount }: { amount: number }) {
  let rest = amount;
  const chips: string[] = [];
  for (const [value, color] of [
    [5000, '#bc974a'],
    [1000, '#a73551'],
    [500, '#694777'],
    [100, '#353441'],
    [25, '#34866d'],
    [10, '#ded4bc'],
  ] as const) {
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
