export const SIZE = 4;
export const BUOY = -1;
export const LIMIT = 3;
export const TIERS = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096] as const;
export const SAVE_KEY = 'one.fleet-merge.v1';
export type Direction = 'left' | 'up' | 'right' | 'down';
export type Mode = 'classic' | 'surge';
export interface Voyage {
  cells: number[];
  score: number;
  moves: number;
  seed: number;
  endless: boolean;
  peak: number;
}
export interface Game {
  mode: Mode;
  voyage: Voyage;
  history: Voyage[];
  undos: number;
  best: number;
  discovered: number[];
}
export interface Travel {
  from: number;
  to: number;
  value: number;
}
export interface Merge {
  at: number;
  value: number;
  points: number;
}
export interface Playback {
  travel: Travel[];
  merges: Merge[];
  spawn: number;
  reverse: boolean;
}
export type Turn = { game: Game; animation: Playback };

function random(seed: number) {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { seed: next, sample: next / 0x100000000 };
}

function spawn(voyage: Voyage, buoy = false) {
  const empty = voyage.cells.flatMap((v, i) => (v === 0 ? [i] : []));
  if (!empty.length) return -1;
  const position = random(voyage.seed),
    roll = random(position.seed);
  const at = empty[Math.floor(position.sample * empty.length)];
  voyage.cells[at] = buoy ? BUOY : roll.sample < 0.9 ? 2 : 4;
  voyage.seed = roll.seed;
  return at;
}
export function newGame(
  mode: Mode,
  seed: number,
  previous?: Pick<Game, 'best' | 'discovered'>,
): Game {
  const voyage: Voyage = {
    cells: Array(16).fill(0),
    moves: 0,
    score: 0,
    seed: seed >>> 0,
    endless: false,
    peak: 2,
  };
  spawn(voyage);
  spawn(voyage);
  voyage.peak = Math.max(...voyage.cells);
  return {
    mode,
    voyage,
    history: [],
    undos: LIMIT,
    best: previous?.best ?? 0,
    discovered: [
      ...new Set([...(previous?.discovered ?? []), ...voyage.cells.filter((v) => v > 0)]),
    ].sort((a, b) => a - b),
  };
}
export function mergeValue(a: number, b: number) {
  if (!a || !b) return 0;
  if (a === b && a > 0) return 2 * a;
  if ((a === BUOY || b === BUOY) && Math.max(a, b) > 0 && Math.max(a, b) <= 128)
    return 2 * Math.max(a, b);
  return 0;
}
function index(dir: Direction, line: number, offset: number) {
  if (dir === 'left') return line * SIZE + offset;
  if (dir === 'right') return line * SIZE + 3 - offset;
  if (dir === 'up') return offset * SIZE + line;
  return (3 - offset) * SIZE + line;
}
export function currentBerth(mode: Mode, moves: number) {
  if (mode !== 'surge' || (moves + 1) % 10 !== 0) return -1;
  return (5 + 7 * Math.floor((moves + 1) / 10)) % 16;
}
export function slide(cells: readonly number[], dir: Direction, current = -1) {
  const result = Array<number>(16).fill(0),
    travel: Travel[] = [],
    merges: Merge[] = [];
  for (let line = 0; line < SIZE; line++) {
    const sources = Array.from({ length: SIZE }, (_, i) => index(dir, line, i)).filter(
      (i) => cells[i] !== 0,
    );
    let offset = 0;
    for (let i = 0; i < sources.length; i++) {
      const from = sources[i],
        to = index(dir, line, offset++);
      const value = mergeValue(cells[from], cells[sources[i + 1]]);
      travel.push({ from, to, value: cells[from] });
      if (value) {
        const other = sources[++i];
        travel.push({ from: other, to, value: cells[other] });
        merges.push({ at: to, value, points: value * (to === current ? 2 : 1) });
      }
      result[to] = value || cells[from];
    }
  }
  return { cells: result, travel, merges, changed: travel.some((t) => t.from !== t.to) };
}
export function status(game: Game): 'active' | 'victory' | 'over' {
  const v = game.voyage;
  if (v.peak >= 2048 && !v.endless) return 'victory';
  if (v.cells.includes(0)) return 'active';
  return v.cells.some(
    (n, i) =>
      (i % 4 !== 3 && mergeValue(n, v.cells[i + 1])) || (i < 12 && mergeValue(n, v.cells[i + 4])),
  )
    ? 'active'
    : 'over';
}
export function move(game: Game, dir: Direction): Turn | null {
  if (status(game) !== 'active') return null;
  const old = game.voyage;
  const { cells, merges, travel, changed } = slide(
    old.cells,
    dir,
    currentBerth(game.mode, old.moves),
  );
  if (!changed) return null;
  const voyage = {
    ...old,
    cells,
    moves: old.moves + 1,
    score: old.score + merges.reduce((sum, m) => sum + m.points, 0),
  };
  const at = spawn(voyage, game.mode === 'surge' && voyage.moves % 25 === 0);
  voyage.peak = Math.max(old.peak, ...cells);
  return {
    game: {
      ...game,
      voyage,
      best: Math.max(game.best, voyage.score),
      discovered: [
        ...new Set([
          ...game.discovered,
          ...cells.filter((v) => v > 0).map((v) => Math.min(v, 4096)),
        ]),
      ].sort((a, b) => a - b),
      history: game.undos ? [...game.history, old].slice(-game.undos) : [],
    },
    animation: { travel, merges, spawn: at, reverse: false },
  };
}
export function salvage(game: Game): Game | null {
  const previous = game.history.at(-1);
  if (!previous || game.undos === 0) return null;
  return { ...game, voyage: previous, history: game.history.slice(0, -1), undos: game.undos - 1 };
}
export function reverseMove(game: Game, previous: Game): Playback {
  // Replaying the saved PRNG state identifies the slide, including its exact spawn.
  for (const dir of ['left', 'right', 'up', 'down'] as const) {
    const turn = move(previous, dir);
    if (turn && turn.game.voyage.cells.every((n, i) => n === game.voyage.cells[i]))
      return { ...turn.animation, reverse: true };
  }
  return { travel: [], merges: [], spawn: -1, reverse: true };
}
const nat = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
function validVoyage(v: Voyage, mode: Mode) {
  return (
    v &&
    Array.isArray(v.cells) &&
    v.cells.length === 16 &&
    v.cells.every(
      (n) =>
        n === 0 ||
        (n === BUOY && mode === 'surge') ||
        (nat(n) && n >= 2 && Number.isInteger(Math.log2(n))),
    ) &&
    v.cells.some((n) => n !== 0) &&
    nat(v.moves) &&
    nat(v.score) &&
    nat(v.seed) &&
    v.seed <= 0xffffffff &&
    nat(v.peak) &&
    v.peak >= Math.max(2, ...v.cells) &&
    Number.isInteger(Math.log2(v.peak)) &&
    typeof v.endless === 'boolean'
  );
}
export function restore(raw: string | null): Game | null {
  try {
    const g = JSON.parse(raw ?? 'null') as Game;
    if (
      !g ||
      !['classic', 'surge'].includes(g.mode) ||
      !validVoyage(g.voyage, g.mode) ||
      !nat(g.best) ||
      g.best < g.voyage.score ||
      !nat(g.undos) ||
      g.undos > LIMIT ||
      !Array.isArray(g.history) ||
      g.history.length > g.undos ||
      !g.history.every((v) => validVoyage(v, g.mode)) ||
      !Array.isArray(g.discovered) ||
      !g.discovered.every((n) => TIERS.some((t) => t === n))
    )
      return null;
    return g;
  } catch {
    return null;
  }
}
