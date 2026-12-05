import {
  getShipCells,
  type AircraftType,
  type Coord,
  type PlacedShip,
  type ShotOutcome,
  type ShotRecord,
  type ShotStyle,
} from '@one-games/battleship-shared';

export interface ChartStrike extends Coord {
  id: string;
  outcome: ShotOutcome;
  style?: ShotStyle;
  aircraft?: AircraftType;
  /** Timestamp on performance.now()'s clock, shared by either board view. */
  startedAt: number;
  ship?: PlacedShip;
}

export const STRIKE_FLIGHT_MS = 450;
export const STRIKE_DURATION_MS = 1350;

const timings = {
  missile: { impact: STRIKE_FLIGHT_MS, duration: STRIKE_DURATION_MS },
  plane: { impact: 1000, duration: 1900 },
  iceberg: { impact: 1150, duration: 2150 },
  tsunami: { impact: 1000, duration: 1950 },
  orca: { impact: 1100, duration: 2100 },
  megalodon: { impact: 1300, duration: 2350 },
  octopus: { impact: 1250, duration: 2450 },
  pirate: { impact: 1450, duration: 2650 },
} as const satisfies Record<ShotStyle, { impact: number; duration: number }>;

/** Milliseconds from launch to contact, and from launch to the end of the effect. */
export function strikeTiming(style: ShotStyle = 'missile') {
  return timings[style];
}

// Hold the burst while each miniature makes contact with the hull.
const burstDelays: Partial<Record<ShotStyle, number>> = { megalodon: 0.27, octopus: 0.30, pirate: 0.48 };

export function hullBurstProgress(style: ShotStyle | undefined, progress: number) {
  const delay = burstDelays[style ?? 'missile'] ?? 0;
  return (progress - delay) / (1 - delay);
}

export interface StrikeProgress {
  phase: 'waiting' | 'flight' | 'impact' | 'done';
  progress: number;
}

export function strikeProgress(strike: ChartStrike, now: number): StrikeProgress {
  const elapsed = now - strike.startedAt;
  const { impact, duration } = strikeTiming(strike.style);
  if (elapsed < 0) return { phase: 'waiting', progress: 0 };
  if (elapsed < impact) return { phase: 'flight', progress: elapsed / impact };
  if (elapsed < duration) {
    return {
      phase: 'impact',
      progress: (elapsed - impact) / (duration - impact),
    };
  }
  return { phase: 'done', progress: 1 };
}

type ChartSnapshot = {
  mode: 'own' | 'enemy' | 'placement';
  ships: PlacedShip[];
  shots: ShotRecord[];
  lastShot?: Coord | null;
};

/** A late projection can supply a sunk vessel that was absent from the earlier cue. */
export function resolveChartStrike(strike: ChartStrike | undefined, ships: PlacedShip[]) {
  if (!strike || strike.outcome !== 'sunk' || strike.ship) return strike;
  const ship = ships.find(
    (candidate) =>
      candidate.isSunk &&
      getShipCells(candidate.origin, candidate.length, candidate.orientation).some(
        (cell) => cell.row === strike.row && cell.col === strike.col,
      ),
  );
  return ship ? { ...strike, ship } : strike;
}

/** Hold visual evidence during flight while the input buttons use the complete shot list. */
export function chartBeforeImpact(
  chart: ChartSnapshot,
  strike: ChartStrike | undefined,
  pending: boolean,
) {
  if (!pending || !strike) return chart;
  const isTarget = (cell: Coord) => cell.row === strike.row && cell.col === strike.col;
  const sunkId =
    strike.outcome === 'sunk' ? (strike.ship?.id ?? chart.shots.find(isTarget)?.sunkShipId) : undefined;
  let ships = chart.ships;
  if (sunkId) {
    ships =
      chart.mode === 'enemy'
        ? ships.filter((ship) => ship.id !== sunkId)
        : ships.map((ship) => (ship.id === sunkId ? { ...ship, isSunk: false } : ship));
  }
  return {
    ships,
    shots: chart.shots.filter((shot) => !isTarget(shot)),
    lastShot: chart.lastShot && isTarget(chart.lastShot) ? null : chart.lastShot,
  };
}
