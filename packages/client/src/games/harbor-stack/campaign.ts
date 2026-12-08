export const GRID_SIZE = 6;
export const GRID_CELLS = GRID_SIZE * GRID_SIZE;
export const MAX_MISSES = 3;

export type BuildingTier = 0 | 1 | 2 | 3;

export interface BuildingSpec {
  readonly tier: BuildingTier;
  readonly target: number;
  readonly speed: number;
  readonly narrow: boolean;
  readonly requires: readonly BuildingTier[];
  readonly basePerFloor: number;
  readonly perfectBonus: number;
  readonly roofBonus: number;
  readonly color: string;
  readonly wall: string;
  readonly roof: string;
  readonly accent: string;
}

/**
 * 4 maritime tower tiers modeled after classic 6x6 City Bloxx placement puzzles:
 * - Tier 0 (Blue / Cottages): place on any empty plot
 * - Tier 1 (Red / Port Market): must be orthogonally adjacent to >= 1 Tier 0
 * - Tier 2 (Green / Dockside Residence): must be orthogonally adjacent to Tier 0 AND Tier 1
 * - Tier 3 (Gold / ONE Grand Tower): must be orthogonally adjacent to Tier 0, Tier 1, AND Tier 2
 */
export const BUILDINGS: readonly BuildingSpec[] = [
  {
    tier: 0,
    target: 8,
    speed: 1.18,
    narrow: false,
    requires: [],
    basePerFloor: 15,
    perfectBonus: 6,
    roofBonus: 30,
    color: '#2b7bb9',
    wall: '#e8f4fc',
    roof: '#3a8fd1',
    accent: '#9bd1f5',
  },
  {
    tier: 1,
    target: 11,
    speed: 1.4,
    narrow: false,
    requires: [0],
    basePerFloor: 32,
    perfectBonus: 12,
    roofBonus: 70,
    color: '#d94d4d',
    wall: '#fff0eb',
    roof: '#e36350',
    accent: '#f7b2a6',
  },
  {
    tier: 2,
    target: 14,
    speed: 1.6,
    narrow: true,
    requires: [0, 1],
    basePerFloor: 58,
    perfectBonus: 22,
    roofBonus: 140,
    color: '#13947c',
    wall: '#e6faf5',
    roof: '#1cb095',
    accent: '#8ee6d5',
  },
  {
    tier: 3,
    target: 18,
    speed: 1.82,
    narrow: true,
    requires: [0, 1, 2],
    basePerFloor: 105,
    perfectBonus: 40,
    roofBonus: 280,
    color: '#d99316',
    wall: '#fff8df',
    roof: '#f0b833',
    accent: '#fce08b',
  },
] as const;

export interface PlacedBuilding {
  tier: BuildingTier;
  floors: number;
  population: number;
  bestStreak: number;
}

export type CityCell = PlacedBuilding | null;

export interface CityProgress {
  grid: CityCell[];
  bestPopulation: number;
  bestStreak: number;
}

export interface Load {
  x: number;
  width: number;
  perfect?: boolean;
}

export const saveKey = 'one.harbor-stack.v2';

export function emptyCity(): CityProgress {
  return {
    grid: Array.from({ length: GRID_CELLS }, () => null),
    bestPopulation: 0,
    bestStreak: 0,
  };
}

export function isValidTier(value: unknown): value is BuildingTier {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

export function plotCoordLabel(index: number): string {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export function neighborsOf(index: number): number[] {
  if (!Number.isInteger(index) || index < 0 || index >= GRID_CELLS) return [];
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  const result: number[] = [];
  if (row > 0) result.push((row - 1) * GRID_SIZE + col);
  if (row < GRID_SIZE - 1) result.push((row + 1) * GRID_SIZE + col);
  if (col > 0) result.push(row * GRID_SIZE + (col - 1));
  if (col < GRID_SIZE - 1) result.push(row * GRID_SIZE + (col + 1));
  return result;
}

export function missingRequirements(
  grid: readonly CityCell[],
  index: number,
  tier: BuildingTier,
): BuildingTier[] {
  const spec = BUILDINGS[tier];
  if (spec.requires.length === 0) return [];
  const adjacentTiers = new Set<BuildingTier>();
  for (const neighbor of neighborsOf(index)) {
    const cell = grid[neighbor];
    if (cell) adjacentTiers.add(cell.tier);
  }
  return spec.requires.filter((req) => !adjacentTiers.has(req));
}

export function canPlaceTier(
  grid: readonly CityCell[],
  index: number,
  tier: BuildingTier,
): boolean {
  if (index < 0 || index >= GRID_CELLS) return false;
  if (grid[index] !== null) return false;
  return missingRequirements(grid, index, tier).length === 0;
}

export function validPlotsForTier(grid: readonly CityCell[], tier: BuildingTier): number[] {
  const valid: number[] = [];
  for (let i = 0; i < GRID_CELLS; i++) {
    if (canPlaceTier(grid, i, tier)) valid.push(i);
  }
  return valid;
}

/**
 * Returns orthogonal neighbor plots that would become invalid if `index` were removed
 * or replaced with `replacementTier` (`null` for demolish).
 */
export function dependentNeighbors(
  grid: readonly CityCell[],
  index: number,
  replacementTier: BuildingTier | null = null,
): number[] {
  const current = grid[index];
  if (!current || current.tier === replacementTier) return [];
  const simulated = grid.slice();
  simulated[index] =
    replacementTier === null ? null : { ...current, tier: replacementTier };
  const broken: number[] = [];
  for (const neighbor of neighborsOf(index)) {
    const cell = simulated[neighbor];
    if (!cell) continue;
    if (missingRequirements(simulated, neighbor, cell.tier).length > 0) {
      broken.push(neighbor);
    }
  }
  return broken;
}

export function canDemolishPlot(grid: readonly CityCell[], index: number): boolean {
  if (index < 0 || index >= GRID_CELLS || !grid[index]) return false;
  return dependentNeighbors(grid, index, null).length === 0;
}

export function canReplacePlot(
  grid: readonly CityCell[],
  index: number,
  tier: BuildingTier,
): boolean {
  if (index < 0 || index >= GRID_CELLS) return false;
  if (grid[index] === null) return canPlaceTier(grid, index, tier);
  if (grid[index]!.tier === tier) return true;
  if (missingRequirements(grid, index, tier).length > 0) return false;
  return dependentNeighbors(grid, index, tier).length === 0;
}

export function calculateBuildPopulation(
  tier: BuildingTier,
  floors: number,
  perfectDrops: number,
  completedRoof: boolean,
): number {
  if (floors <= 0) return 0;
  const spec = BUILDINGS[tier];
  const clampedPerfect = Math.max(0, Math.min(floors, perfectDrops));
  const base = floors * spec.basePerFloor;
  const accuracy = clampedPerfect * spec.perfectBonus;
  const roof = completedRoof && floors >= spec.target ? spec.roofBonus : 0;
  return base + accuracy + roof;
}

export function totalPopulation(grid: readonly CityCell[]): number {
  let sum = 0;
  for (const cell of grid) {
    if (cell) sum += cell.population;
  }
  return sum;
}

export function countPlacedBuildings(grid: readonly CityCell[]): number {
  let count = 0;
  for (const cell of grid) {
    if (cell) count++;
  }
  return count;
}

export function countByTier(grid: readonly CityCell[]): [number, number, number, number] {
  const counts: [number, number, number, number] = [0, 0, 0, 0];
  for (const cell of grid) {
    if (cell) counts[cell.tier]++;
  }
  return counts;
}

export const CITY_MILESTONES = [0, 800, 3000, 7500, 14000, 22000] as const;

export function cityRankIndex(population: number): number {
  let rank = 0;
  for (let i = 1; i < CITY_MILESTONES.length; i++) {
    if (population >= CITY_MILESTONES[i]) rank = i;
  }
  return rank;
}

export function readPort(): CityProgress {
  try {
    const raw = JSON.parse(localStorage.getItem(saveKey) || 'null');
    if (!raw || !Array.isArray(raw.grid) || raw.grid.length !== GRID_CELLS) {
      return emptyCity();
    }
    const grid: CityCell[] = raw.grid.map((entry: unknown) => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Partial<PlacedBuilding>;
      if (!isValidTier(item.tier)) return null;
      const spec = BUILDINGS[item.tier];
      const floors = Number.isInteger(item.floors)
        ? Math.max(1, Math.min(spec.target, item.floors!))
        : spec.target;
      const population =
        typeof item.population === 'number' && Number.isFinite(item.population) && item.population > 0
          ? Math.round(item.population)
          : calculateBuildPopulation(item.tier, floors, 0, floors >= spec.target);
      const bestStreak = Number.isInteger(item.bestStreak)
        ? Math.max(0, Math.min(spec.target, item.bestStreak!))
        : 0;
      return { tier: item.tier, floors, population, bestStreak };
    });
    const currentPop = totalPopulation(grid);
    const bestPopulation =
      typeof raw.bestPopulation === 'number' && Number.isFinite(raw.bestPopulation)
        ? Math.max(currentPop, Math.round(raw.bestPopulation))
        : currentPop;
    const bestStreak = Number.isInteger(raw.bestStreak) ? Math.max(0, raw.bestStreak) : 0;
    return { grid, bestPopulation, bestStreak };
  } catch {
    return emptyCity();
  }
}

export function loadWidth(tier: BuildingTier, count: number): number {
  return BUILDINGS[tier].narrow && count % 3 === 2 ? 1.85 : 2.5;
}

export function land(x: number, width: number, below: Load): Load | null {
  const overlap =
    Math.min(x + width / 2, below.x + below.width / 2) -
    Math.max(x - width / 2, below.x - below.width / 2);
  if (overlap < width * 0.55) return null;
  const perfect = Math.abs(x - below.x) <= 0.22;
  return { width, x: perfect ? below.x : x, perfect };
}
