import {
  getShipCells,
  type Coord,
  type PlacedShip,
  type ShotOutcome,
  type ShotRecord,
} from '@one-games/battleship-shared';

export interface ChartStrike extends Coord {
  id: string;
  outcome: ShotOutcome;
  /** Timestamp on performance.now()'s clock, shared by either board view. */
  startedAt: number;
  ship?: PlacedShip;
}

export const STRIKE_FLIGHT_MS = 450;
export const STRIKE_DURATION_MS = 1350;

export interface StrikeProgress {
  phase: 'waiting' | 'flight' | 'impact' | 'done';
  progress: number;
}

export function strikeProgress(strike: ChartStrike, now: number): StrikeProgress {
  const elapsed = now - strike.startedAt;
  if (elapsed < 0) return { phase: 'waiting', progress: 0 };
  if (elapsed < STRIKE_FLIGHT_MS) return { phase: 'flight', progress: elapsed / STRIKE_FLIGHT_MS };
  if (elapsed < STRIKE_DURATION_MS) {
    return {
      phase: 'impact',
      progress: (elapsed - STRIKE_FLIGHT_MS) / (STRIKE_DURATION_MS - STRIKE_FLIGHT_MS),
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
