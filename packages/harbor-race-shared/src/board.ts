import { TEAMS, type Cell, type RaceShip, type Team, type TileKind } from './types.js';

export const FINISH = 57;
export const LIGHTHOUSE: Cell = { row: 7, col: 7 };
export const TEAM_COLORS: Record<Team, string> = {
  magenta: '#be165e',
  teal: '#0d7c74',
  amber: '#d98218',
  navy: '#174c7d',
};
export const STARTS: Record<Team, number> = { magenta: 0, teal: 13, amber: 26, navy: 39 };

// Rotate each quadrant about the lighthouse so every gate has the same fair route.
function rotate(cell: Cell, turns: number): Cell {
  let { row, col } = cell;
  for (let i = 0; i < turns; i++) [row, col] = [col, 14 - row];
  return { row, col };
}
function quadrants(cells: readonly Cell[]): Record<Team, Cell[]> {
  return Object.fromEntries(TEAMS.map((team, i) => [team, cells.map((c) => rotate(c, i))])) as Record<
    Team,
    Cell[]
  >;
}
const arm: Cell[] = [
  ...Array.from({ length: 6 }, (_, col) => ({ row: 6, col })),
  ...Array.from({ length: 6 }, (_, i) => ({ row: 5 - i, col: 6 })),
  { row: 0, col: 7 },
];
export const TRACK: readonly Cell[] = TEAMS.flatMap((_, i) => arm.map((cell) => rotate(cell, i)));
const marks: Partial<Record<number, TileKind>> = {
  0: 'gate',
  3: 'current',
  6: 'safe',
  8: 'whirlpool',
  10: 'tailwind',
};
export const TRACK_KINDS: readonly TileKind[] = TRACK.map((_, i) => marks[i % 13] ?? 'water');
export const HARBORS = quadrants([
  { row: 1, col: 1 },
  { row: 1, col: 4 },
  { row: 4, col: 1 },
  { row: 4, col: 4 },
]);
export const PIERS = quadrants(Array.from({ length: 5 }, (_, i) => ({ row: 7, col: i + 1 })));
export const DOCKS: Record<Team, Cell> = {
  magenta: { row: 7, col: 6 },
  teal: { row: 6, col: 7 },
  amber: { row: 7, col: 8 },
  navy: { row: 8, col: 7 },
};

export function teamsForCount(count: number): Team[] {
  if (!Number.isInteger(count) || count < 2 || count > 4)
    throw new Error('A race requires two to four captains.');
  return count === 2 ? ['magenta', 'amber'] : TEAMS.slice(0, count);
}

export function trackIndex(team: Team, progress: number): number | null {
  return Number.isInteger(progress) && progress >= 0 && progress < TRACK.length
    ? (STARTS[team] + progress) % TRACK.length
    : null;
}
export function progressCell(team: Team, progress: number, slot = 0): Cell {
  if (progress === -1) {
    const berth = HARBORS[team]?.[slot];
    if (!berth) throw new RangeError('Unknown harbor berth.');
    return berth;
  }
  if (progress === FINISH) return DOCKS[team];
  const index = trackIndex(team, progress);
  if (index !== null) return TRACK[index];
  if (Number.isInteger(progress) && progress >= TRACK.length && progress < FINISH)
    return PIERS[team][progress - TRACK.length];
  throw new RangeError('Ship progress is outside the course.');
}
export function shipCell(team: Team, ship: RaceShip): Cell {
  return progressCell(team, ship.progress, ship.slot);
}
