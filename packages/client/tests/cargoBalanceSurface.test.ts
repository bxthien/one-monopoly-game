import { strict as assert } from 'node:assert';
import test from 'node:test';
import { Body, Box, Vec3 } from 'cannon-es';
import { LandingProbe } from '../src/games/cargo-balance/landingSurface.js';

test('the spreader clears a tipped load at its local height and ignores empty corners of its bounding box', () => {
  const load = new Body({ mass: 18 });
  load.addShape(new Box(new Vec3(1, 1, 4)));
  const probe = new LandingProbe();
  assert.equal(probe.top(load, 0, 0, 0, 1, 1), 1);

  load.quaternion.setFromEuler(0, Math.PI / 4, 0);
  assert.equal(probe.top(load, 0, 2.5, -2.5, 0.25, 0.25), -Infinity);

  const tilt = Math.PI / 6;
  load.quaternion.setFromEuler(0, 0, tilt);
  const localTop = 1 / Math.cos(tilt) + 0.05 * Math.tan(tilt);
  assert.ok(Math.abs(probe.top(load, 0, 0, 0, 0.05, 0.05) - localTop) < 1e-9);
});

test('the probe follows collider offsets on a moving hull', () => {
  const hull = new Body({ type: Body.KINEMATIC });
  hull.addShape(new Box(new Vec3(3, 0.1, 6)), new Vec3(0, 1.5, 0));
  hull.addShape(new Box(new Vec3(0.05, 0.07, 6)), new Vec3(2.95, 1.67, 0));
  hull.position.y = -0.2;
  const probe = new LandingProbe();
  assert.equal(probe.top(hull, 1, 0, 0, 1, 1), -Infinity);
  assert.ok(Math.abs(probe.top(hull, 1, 2.7, 0, 0.5, 1) - 1.54) < 1e-9);
});
