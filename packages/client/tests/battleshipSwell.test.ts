import assert from 'node:assert/strict';
import { it } from 'node:test';
import { Object3D, Vector3 } from 'three';
import {
  applyHullSwell, createHullResponse, FLEET_WATERLINE, sampleOceanHeight,
} from '../src/games/battleship/components/ocean/swell.js';

it('follows the traveling swell and damps the larger hull without drifting off its cells', () => {
  for (const horizontal of [false, true]) {
    const fleet = [2, 5].map(length => {
      const model = new Object3D();
      model.position.set(1.5, FLEET_WATERLINE, -2.5);
      return { model, response: createHullResponse(length, horizontal, false), heave: 0, pitch: 0, roll: 0, correlation: 0 };
    });
    for (let time = 0; time < 60; time += .23) {
      const water = sampleOceanHeight(1.5, -2.5, time);
      for (const vessel of fleet) {
        const { model, response } = vessel;
        applyHullSwell(model, response, time, false);
        const height = model.position.y - FLEET_WATERLINE;
        vessel.heave += height ** 2;
        vessel.pitch += model.rotation.z ** 2;
        vessel.roll += model.rotation.x ** 2;
        vessel.correlation += height * water;
        assert.equal(model.position.x, 1.5);
        assert.equal(model.position.z, -2.5);
        assert.equal(model.rotation.y, horizontal ? 0 : -Math.PI / 2);
      }
    }
    const [pilotBoat, freighter] = fleet;
    assert.ok(pilotBoat.correlation > 0 && freighter.correlation > 0);
    assert.ok(pilotBoat.heave > freighter.heave * 1.1 && freighter.heave > .1);
    assert.ok(pilotBoat.pitch > freighter.pitch * 1.35 && freighter.pitch > .01);
    assert.ok(pilotBoat.roll > freighter.roll * 1.35 && freighter.roll > .01);
  }
});

it('keeps decks clear of the surface and targeting plane across the swell cycle', () => {
  const model = new Object3D();
  const point = new Vector3();
  for (const length of [2, 3, 4, 5]) for (const horizontal of [true, false]) {
    const response = createHullResponse(length, horizontal, false);
    for (const [x, z] of [[-3, -.5], [0, 0], [2, 3.5]]) {
      model.position.set(x, 0, z);
      for (let time = 0; time < 40; time += .31) {
        applyHullSwell(model, response, time, false);
        // The extremities and midships share a single rigid-body transform.
        for (const along of [-.49, 0, .49]) for (const across of [-.43, .43]) {
          point.set(length * along, .22, across).applyQuaternion(model.quaternion).add(model.position);
          assert.ok(point.y > .03);
          assert.ok(point.y > sampleOceanHeight(point.x, point.z, time) + .055);
        }
      }
    }
  }
});

it('rests upright for reduced motion and leaves a settled wreck almost still', () => {
  const afloat = new Object3D();
  const wreck = new Object3D();
  const afloatResponse = createHullResponse(4, false, false);
  const wreckResponse = createHullResponse(4, false, true);
  for (const time of [0, .7, 3.5, 12]) {
    applyHullSwell(afloat, afloatResponse, time, false);
    applyHullSwell(wreck, wreckResponse, time, false);
    assert.ok(Math.abs(wreck.position.y - FLEET_WATERLINE) < .02);
    assert.ok(Math.abs(wreck.rotation.x) <= .13 * Math.abs(afloat.rotation.x));
    assert.ok(Math.abs(wreck.rotation.z) <= .13 * Math.abs(afloat.rotation.z));
    applyHullSwell(afloat, afloatResponse, time, true);
    assert.equal(afloat.position.y, FLEET_WATERLINE);
    assert.equal(Math.abs(afloat.rotation.x) + Math.abs(afloat.rotation.z), 0);
    assert.equal(afloat.rotation.y, -Math.PI / 2);
  }
});

it('raises the end and side facing higher water for either placement heading', () => {
  for (const horizontal of [true, false]) {
    const model = new Object3D();
    model.position.set(-1, 0, 2.5);
    const response = createHullResponse(2, horizontal, false);
    const bow = new Vector3();
    const stern = new Vector3();
    const starboard = new Vector3();
    const port = new Vector3();
    let foreCorrelation = 0;
    let beamCorrelation = 0;
    for (let time = 0; time < 40; time += .42) {
      applyHullSwell(model, response, time, false);
      model.updateMatrixWorld();
      bow.set(.8, 0, 0).applyMatrix4(model.matrixWorld);
      stern.set(-.8, 0, 0).applyMatrix4(model.matrixWorld);
      starboard.set(0, 0, .3).applyMatrix4(model.matrixWorld);
      port.set(0, 0, -.3).applyMatrix4(model.matrixWorld);
      const heightAt = (point: Vector3) => sampleOceanHeight(point.x, point.z, time);
      foreCorrelation += (bow.y - stern.y) * (heightAt(bow) - heightAt(stern));
      beamCorrelation += (starboard.y - port.y) * (heightAt(starboard) - heightAt(port));
    }
    assert.ok(foreCorrelation > .1);
    assert.ok(beamCorrelation > .01);
  }
});
