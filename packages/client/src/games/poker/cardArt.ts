import type { Suit } from '@one-games/poker-shared';
export const pip: Record<Suit, string> = {
  s: 'M0 -12 C-4 -5 -12 -2 -10 4 Q-7 11 -1 5 L-4 12 H4 L1 5 Q8 11 10 4 C12 -2 4 -5 0 -12Z',
  h: 'M0 11 C-3 6 -13 0 -10 -7 Q-6 -14 0 -7 Q7 -14 10 -7 C13 0 3 7 0 11Z',
  d: 'M0 -13 L9 0 0 13 -9 0Z',
  c: 'M-2 4 C-15 12 -15 -6 -5 -4 C-12 -16 10 -17 5 -4 C17 -6 13 12 2 4 L5 12 H-5Z',
};
export const crown =
  'M-18 -8 L-10 -2 -6 -13 0 -4 7 -14 11 -2 18 -8 13 5 -13 5Z';
export const pipLocations: Record<number, number[][]> = {
  2: [
    [0, -21],
    [0, 21],
  ],
  3: [
    [0, -23],
    [0, 0],
    [0, 23],
  ],
  4: [
    [-12, -20],
    [12, -20],
    [-12, 20],
    [12, 20],
  ],
};
for (let r = 5; r <= 10; r++) {
  const n = r >= 8 ? 8 : r >= 6 ? 6 : 4;
  pipLocations[r] = Array.from({ length: n }, (_, i) => [
    (i % 2 ? 1 : -1) * 12,
    -24 + (Math.floor(i / 2) * 48) / (n / 2 - 1),
  ]);
  if (r > n) pipLocations[r].push([0, r === 10 ? -13 : 0]);
  if (r === 10) pipLocations[r].push([0, 13]);
}
