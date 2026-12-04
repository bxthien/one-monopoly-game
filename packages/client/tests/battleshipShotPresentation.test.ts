import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlacedShip, ShotRecord } from '@one-games/battleship-shared';
import {
  chartBeforeImpact,
  resolveChartStrike,
  strikeProgress,
  STRIKE_DURATION_MS,
  STRIKE_FLIGHT_MS,
  type ChartStrike,
} from '../src/games/battleship/components/shotPresentation.js';

const vessel: PlacedShip = {
  id: 'ONE_INNOVATION',
  length: 5,
  orientation: 'V',
  origin: { row: 1, col: 3 },
  hits: 5,
  isSunk: true,
};
const strike: ChartStrike = { id: 'match/23', startedAt: 12345, row: 4, col: 3, outcome: 'sunk' };
const records: ShotRecord[] = [
  { row: 3, col: 3, outcome: 'hit', turnNumber: 21 },
  { row: 4, col: 3, outcome: 'sunk', sunkShipId: vessel.id, turnNumber: 23 },
];
const chart = { mode: 'enemy' as const, ships: [vessel], shots: records, lastShot: { row: 4, col: 3 } };

test('presentation samples its original timestamp across mounts and at both boundaries', () => {
  assert.deepEqual(strikeProgress(strike, strike.startedAt - 1), { phase: 'waiting', progress: 0 });
  assert.deepEqual(strikeProgress(strike, strike.startedAt + STRIKE_FLIGHT_MS / 2), {
    phase: 'flight',
    progress: 0.5,
  });
  assert.deepEqual(strikeProgress(strike, strike.startedAt + STRIKE_FLIGHT_MS), {
    phase: 'impact',
    progress: 0,
  });
  assert.deepEqual(
    strikeProgress(strike, strike.startedAt + (STRIKE_DURATION_MS + STRIKE_FLIGHT_MS) / 2),
    { phase: 'impact', progress: 0.5 },
  );
  assert.deepEqual(strikeProgress(strike, strike.startedAt + STRIKE_DURATION_MS), {
    phase: 'done',
    progress: 1,
  });
});

test('a newly revealed sunken hull and final peg remain visually pending until impact', () => {
  const enemy = chartBeforeImpact(chart, strike, true);
  assert.deepEqual(enemy.ships, []);
  assert.deepEqual(enemy.shots, [records[0]]);
  assert.equal(enemy.lastShot, null);
  const own = chartBeforeImpact({ ...chart, mode: 'own' }, strike, true);
  assert.equal(own.ships[0].isSunk, false);
  assert.equal(vessel.isSunk, true);
  assert.equal(chart.shots.length, 2);
  assert.equal(chartBeforeImpact(chart, strike, false), chart);
});

test('only revealed hulls containing the shot may supply a missing sink footprint', () => {
  assert.deepEqual(resolveChartStrike(strike, [vessel]), { ...strike, ship: vessel });
  assert.equal(resolveChartStrike(strike, []), strike);
  assert.equal(resolveChartStrike(strike, [{ ...vessel, isSunk: false }]), strike);
  assert.equal(resolveChartStrike(strike, [{ ...vessel, orientation: 'H' }]), strike);
});
