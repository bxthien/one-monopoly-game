import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import type { PlacedShip, ShotRecord } from '@one-games/battleship-shared';
import { createSignals } from '../src/games/battleship/components/ocean/signals.js';

test('revealing a hit ship keeps its impact footprint on the original chart square', () => {
  const signals = createSignals(10);
  try {
    const shots: ShotRecord[] = [
      { row: 0, col: 8, outcome: 'hit', turnNumber: 1 },
      { row: 1, col: 9, outcome: 'miss', turnNumber: 2 },
    ];
    const vessel: PlacedShip = {
      id: 'PILOT_BOAT', length: 2, orientation: 'H', origin: shots[0], hits: 2, isSunk: true,
    };
    const location = (index: number) => {
      const footprints = signals.group.getObjectByName('Impact footprints');
      assert.ok(footprints instanceof InstancedMesh);
      const matrix = new Matrix4();
      footprints.getMatrixAt(index, matrix);
      return new Vector3().setFromMatrixPosition(matrix).toArray();
    };
    signals.update(shots, shots[1], [], []);
    assert.deepEqual(location(0), [3.5, 0, -4.5]);
    shots.push({ row: 0, col: 9, outcome: 'sunk', sunkShipId: vessel.id, turnNumber: 3 });
    signals.update(shots, shots[2], [], [vessel]);
    assert.deepEqual(location(0), [3.5, 0, -4.5]);
    assert.deepEqual(location(1), [4.5, 0, -4.5]);
    signals.update([], null, [], []);
    assert.equal(signals.group.getObjectByName('Impact footprints'), undefined);
  } finally {
    signals.dispose();
  }
});
