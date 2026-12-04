import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GRID_SIZE,
  FLEET_SPEC,
  generateRandomFleet,
  getShipCells,
  validateFleetPlacement,
  type ShipPlacementInput,
} from '../src/index.js';

const VALID_ADJACENT_FLEET: ShipPlacementInput[] = [
  { id: 'ONE_INNOVATION', origin: { row: 0, col: 0 }, orientation: 'H' },
  { id: 'ONE_APUS', origin: { row: 1, col: 0 }, orientation: 'H' },
  { id: 'FEEDER_VESSEL', origin: { row: 2, col: 0 }, orientation: 'H' },
  { id: 'BUNKER_BARGE', origin: { row: 3, col: 0 }, orientation: 'H' },
  { id: 'PILOT_BOAT', origin: { row: 4, col: 0 }, orientation: 'H' },
];

test('FLEET_SPEC has 5 ONE ships with total 17 cells and default grid size 10', () => {
  assert.equal(DEFAULT_GRID_SIZE, 10);
  assert.equal(FLEET_SPEC.length, 5);
  assert.equal(
    FLEET_SPEC.reduce((sum, s) => sum + s.length, 0),
    17
  );
});

test('getShipCells computes horizontal and vertical coordinates', () => {
  assert.deepEqual(getShipCells({ row: 2, col: 3 }, 3, 'H'), [
    { row: 2, col: 3 },
    { row: 2, col: 4 },
    { row: 2, col: 5 },
  ]);
  assert.deepEqual(getShipCells({ row: 2, col: 3 }, 2, 'V'), [
    { row: 2, col: 3 },
    { row: 3, col: 3 },
  ]);
});

test('validateFleetPlacement accepts valid 5-ship fleet including orthogonally adjacent ships', () => {
  const result = validateFleetPlacement(VALID_ADJACENT_FLEET, 10);
  assert.equal(result.valid, true);
  if (result.valid) {
    assert.equal(result.ships.length, 5);
    assert.equal(result.ships[0].length, 5);
    assert.equal(result.ships[0].hits, 0);
    assert.equal(result.ships[0].isSunk, false);
  }
});

test('validateFleetPlacement rejects missing or duplicate ship id', () => {
  const missing = validateFleetPlacement(VALID_ADJACENT_FLEET.slice(0, 4), 10);
  assert.equal(missing.valid, false);

  const duplicate = validateFleetPlacement(
    [
      ...VALID_ADJACENT_FLEET.slice(0, 4),
      { id: 'ONE_INNOVATION', origin: { row: 6, col: 0 }, orientation: 'H' },
    ],
    10
  );
  assert.equal(duplicate.valid, false);
});

test('validateFleetPlacement rejects ship extending outside 10x10 bounds', () => {
  const outOfBounds: ShipPlacementInput[] = [
    { id: 'ONE_INNOVATION', origin: { row: 0, col: 6 }, orientation: 'H' }, // col 6..10 -> out of bounds
    ...VALID_ADJACENT_FLEET.slice(1),
  ];
  const result = validateFleetPlacement(outOfBounds, 10);
  assert.equal(result.valid, false);
});

test('validateFleetPlacement rejects overlapping ships', () => {
  const overlapping: ShipPlacementInput[] = [
    { id: 'ONE_INNOVATION', origin: { row: 0, col: 0 }, orientation: 'H' },
    { id: 'ONE_APUS', origin: { row: 0, col: 2 }, orientation: 'V' }, // overlaps (0,2)
    ...VALID_ADJACENT_FLEET.slice(2),
  ];
  const result = validateFleetPlacement(overlapping, 10);
  assert.equal(result.valid, false);
});

test('generateRandomFleet produces 100 valid non-overlapping fleets', () => {
  for (let i = 0; i < 100; i++) {
    const fleet = generateRandomFleet(10);
    const validation = validateFleetPlacement(fleet, 10);
    assert.equal(validation.valid, true);
  }
});
