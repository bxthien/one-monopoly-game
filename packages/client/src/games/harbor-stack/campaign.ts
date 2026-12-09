export const GRID_SIZE = 6;
export const GRID_CELLS = GRID_SIZE * GRID_SIZE;
export const MAX_MISSES = 3;
export const FEVER_STREAK = 3;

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
 * 4 maritime tower tiers on a 6x6 waterfront city grid:
 * - Tier 0 (Blue / Harbor Cottages): any empty plot (+15% Waterfront bonus on outer edge)
 * - Tier 1 (Red / Port Market): adjacent to >= 1 Blue
 * - Tier 2 (Green / Dockside Residence): adjacent to Blue + Red (+15% Waterfront bonus on outer edge)
 * - Tier 3 (Gold / ONE Grand Tower): adjacent to Blue + Red + Green (+25% District bonus if surrounded on all 4 sides)
 */
export const BUILDINGS: readonly BuildingSpec[] = [
  {
    tier: 0,
    target: 8,
    speed: 1.32,
    narrow: false,
    requires: [],
    basePerFloor: 15,
    perfectBonus: 8,
    roofBonus: 35,
    color: '#2877b5',
    wall: '#e8f4fc',
    roof: '#3b92d6',
    accent: '#9bd1f5',
  },
  {
    tier: 1,
    target: 11,
    speed: 1.56,
    narrow: false,
    requires: [0],
    basePerFloor: 32,
    perfectBonus: 14,
    roofBonus: 80,
    color: '#d64545',
    wall: '#fff0eb',
    roof: '#e5624e',
    accent: '#f7b2a6',
  },
  {
    tier: 2,
    target: 14,
    speed: 1.76,
    narrow: true,
    requires: [0, 1],
    basePerFloor: 58,
    perfectBonus: 24,
    roofBonus: 160,
    color: '#118f78',
    wall: '#e6faf5',
    roof: '#1bb397',
    accent: '#8ee6d5',
  },
  {
    tier: 3,
    target: 18,
    speed: 1.98,
    narrow: true,
    requires: [0, 1, 2],
    basePerFloor: 105,
    perfectBonus: 45,
    roofBonus: 320,
    color: '#d69012',
    wall: '#fff8df',
    roof: '#f2ba32',
    accent: '#fce08b',
  },
] as const;

export interface PlacedBuilding {
  tier: BuildingTier;
  floors: number;
  /** Base population earned from stacking floors, perfects, fever, golden crates, and roof bonus. */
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
  golden?: boolean;
  fever?: boolean;
}

export interface CellBonuses {
  waterfront: boolean;
  district: boolean;
  multiplier: number;
  effectivePopulation: number;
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

export function isWaterfrontPlot(index: number): boolean {
  if (!Number.isInteger(index) || index < 0 || index >= GRID_CELLS) return false;
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  return row === 0 || row === GRID_SIZE - 1 || col === 0 || col === GRID_SIZE - 1;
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

export function isGoldenFloor(floorIndex: number): boolean {
  return floorIndex > 0 && (floorIndex + 1) % 5 === 0;
}

export function floorPopulationGain(
  tier: BuildingTier,
  perfect: boolean,
  streak: number,
  golden: boolean,
): number {
  const spec = BUILDINGS[tier];
  const feverMultiplier = streak >= FEVER_STREAK ? 2 : 1;
  const goldenMultiplier = golden ? 2 : 1;
  const raw = spec.basePerFloor + (perfect ? spec.perfectBonus : 0);
  return Math.round(raw * feverMultiplier * goldenMultiplier);
}

export function calculateBuildPopulation(
  tier: BuildingTier,
  floors: number,
  perfectDrops: number,
  completedRoof: boolean,
  bonusPoints = 0,
): number {
  if (floors <= 0) return 0;
  const spec = BUILDINGS[tier];
  const clampedPerfect = Math.max(0, Math.min(floors, perfectDrops));
  const base = floors * spec.basePerFloor;
  const accuracy = clampedPerfect * spec.perfectBonus;
  const roof = completedRoof && floors >= spec.target ? spec.roofBonus : 0;
  return base + accuracy + roof + Math.max(0, Math.round(bonusPoints));
}

/**
 * Computes strategic 6x6 city bonuses for a placed building:
 * - Waterfront View (+15%): Blue (0) or Green (2) placed on any outer coastal tile.
 * - Grand District (+25%): Gold (3) surrounded on all 4 orthogonal sides by occupied towers.
 */
export function cellBonusSummary(grid: readonly CityCell[], index: number): CellBonuses {
  const cell = grid[index];
  if (!cell) {
    return { waterfront: false, district: false, multiplier: 1, effectivePopulation: 0 };
  }
  const waterfront = (cell.tier === 0 || cell.tier === 2) && isWaterfrontPlot(index);
  const nbrs = neighborsOf(index);
  const district =
    cell.tier === 3 &&
    nbrs.length === 4 &&
    nbrs.every((n) => grid[n] !== null) &&
    missingRequirements(grid, index, 3).length === 0;

  let multiplier = 1;
  if (waterfront) multiplier += 0.15;
  if (district) multiplier += 0.25;
  return {
    waterfront,
    district,
    multiplier,
    effectivePopulation: Math.round(cell.population * multiplier),
  };
}

export function totalPopulation(grid: readonly CityCell[]): number {
  let sum = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i]) sum += cellBonusSummary(grid, i).effectivePopulation;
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

export const CITY_MILESTONES = [0, 900, 3500, 9000, 17500, 28000] as const;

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

/**
 * Physically grounded gantry-crane trolley + subtle load inertia sway:
 * - Trolley glides smoothly along the horizontal yellow boom (`trolleyX`).
 * - The heavy 4-cable spreader keeps the container nearly horizontal with only subtle inertia lag (`±0.16` units)
 *   and gentle tilt (`±2°`), avoiding exaggerated pendulum swinging.
 */
export function pendulumPose(
  time: number,
  tier: BuildingTier,
  floorCount: number,
  windStrength: number,
): { trolleyX: number; x: number; tilt: number; arcDrop: number } {
  const spec = BUILDINGS[tier];
  const heightFactor = 1 + Math.min(0.24, floorCount * 0.014);
  const phase = time * spec.speed * heightFactor;
  const maxTravel = 2.85;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);
  const windShift = floorCount >= 7 ? windStrength * 0.28 : 0;
  const trolleyX = sinP * maxTravel + windShift;
  // Subtle inertia lag opposite trolley velocity (max ~0.16 units) + tiny damped container sway
  const lag = -cosP * 0.16 + sinP * 0.04;
  const x = trolleyX + lag;
  // Subtle, heavy-load tilt (~±2 degrees max) aligned with cable pull direction
  const tilt = clampAngle(-lag * 0.16, -0.038, 0.038);
  const arcDrop = Math.abs(lag) * 0.08;
  return { trolleyX, x, tilt, arcDrop };
}

function clampAngle(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function land(x: number, width: number, below: Load): Load | null {
  const overlap =
    Math.min(x + width / 2, below.x + below.width / 2) -
    Math.max(x - width / 2, below.x - below.width / 2);
  if (overlap < width * 0.52) return null;
  const perfect = Math.abs(x - below.x) <= 0.24;
  return { width, x: perfect ? below.x : x, perfect };
}
