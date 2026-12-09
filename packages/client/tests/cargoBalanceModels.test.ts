import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Mesh, Vector3 } from 'three';
import { CARGO, type CargoType } from '../src/games/cargo-balance/spec.js';
import { createCargoModels } from '../src/games/cargo-balance/cargoModels.js';
import { createBalanceVessel } from '../src/games/cargo-balance/vessel.js';

test('each visual cargo fits the Cannon box before and after a quarter turn', () => {
  const models = createCargoModels();
  try {
    for (const type of Object.keys(CARGO) as CargoType[]) {
      const { width, length, height } = CARGO[type];
      const piece = models.make(type), twin = models.make(type);
      const mesh = piece.children[0] as Mesh, other = twin.children[0] as Mesh;
      assert.notEqual(mesh, other);
      assert.equal(mesh.geometry, other.geometry);
      assert.equal(mesh.material, other.material);
      for (const rotated of [false, true]) {
        piece.rotation.y = rotated ? Math.PI / 2 : 0;
        const bounds = new Box3().setFromObject(piece);
        const expected = new Vector3(rotated ? length : width, height, rotated ? width : length);
        assert.ok(bounds.getSize(new Vector3()).distanceTo(expected) < 0.0001, type);
        assert.ok(bounds.getCenter(new Vector3()).length() < 0.0001, type);
      }
    }
  } finally { models.dispose(); }
});

test('radar honors reduced motion and the foam stays on the water as the hull heels and sinks', () => {
  const vessel = createBalanceVessel('magenta');
  try {
    const radar = vessel.group.getObjectByName('Rotating navigation radar')!;
    vessel.update(1, false); const start = radar.rotation.y;
    vessel.update(2, false); assert.notEqual(radar.rotation.y, start);
    vessel.update(3, true); const steady = radar.rotation.y;
    vessel.update(5, true); assert.equal(radar.rotation.y, steady);

    vessel.group.position.y = -.58;
    vessel.group.rotation.set(.09, 0, -.23);
    vessel.update(4, false, .75);
    vessel.group.updateMatrixWorld(true);
    const foam = vessel.group.getObjectByName('Hull foam') as Mesh;
    const position = foam.geometry.getAttribute('position'), point = new Vector3();
    for (let i = 0; i < position.count; i++) {
      foam.localToWorld(point.fromBufferAttribute(position, i));
      assert.ok(Math.abs(point.y) < .25);
    }
  } finally { vessel.dispose(); }
});
