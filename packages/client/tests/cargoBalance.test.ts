import assert from 'node:assert/strict';
import test from 'node:test';
import { Body, GSSolver, SAPBroadphase } from 'cannon-es';
import {
  CargoGame,
  FIXED_STEP,
  loadMoments,
  trimAward,
  weatherFor,
} from '../src/games/cargo-balance/physics.js';
import { CARGO, VESSELS, WATER_Y } from '../src/games/cargo-balance/spec.js';
import type { CargoType, VesselId, XYZ } from '../src/games/cargo-balance/spec.js';

function advance(game: CargoGame, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) game.tick(1 / 60);
}
function settle(game: CargoGame, x = 0, z = 0) {
  assert.equal(game.drop({ x, z, rotated: false }), true);
  for (let i = 0; i < 365 && game.snapshot().phase === 'settling'; i++) game.tick(1 / 60);
  const result = game.snapshot();
  assert.notEqual(result.phase, 'settling');
  return result;
}
const closeTo = (a: number, b: number, tolerance = 1e-7) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} expected within ${tolerance} of ${b}`);
const bodies = (game: CargoGame) => game.world.bodies.filter((body) => body.type === Body.DYNAMIC);
function hitWater(game: CargoGame) {
  const [body] = bodies(game);
  body.wakeUp();
  body.position.set(game.vessel.width + 4, WATER_Y, 0);
  body.aabbNeedsUpdate = true;
  game.tick(FIXED_STEP);
}

test('the same real Cannon rig drives every mode at a bounded fixed timestep', () => {
  for (const mode of ['solo', 'local', 'ai'] as const) {
    const g = new CargoGame({ mode, seed: 7 });
    assert.ok(g.world.solver instanceof GSSolver);
    assert.ok(g.world.broadphase instanceof SAPBroadphase);
    assert.equal(g.world.gravity.y, -14);
    assert.equal(g.world.solver.iterations, 14);
    assert.equal(g.world.solver.tolerance, 0.001);
    assert.equal(g.hull.type, Body.KINEMATIC);
    assert.equal(g.hull.shapes.length, 5);
    g.tick(2);
    closeTo(g.snapshot().elapsed, 5 * FIXED_STEP);
    assert.ok(g.drop());
    const [body] = bodies(g);
    assert.equal(body.mass, 18);
    assert.equal(body.sleepSpeedLimit, 0.09);
    assert.equal(body.sleepTimeLimit, 0.65);
    assert.equal(body.angularDamping, 0.34);
    assert.equal(g.drop(), false);
    assert.deepEqual(
      g.takeEvents().map((e) => e.kind),
      ['drop'],
    );
  }
});

test('four centered tiers settle level; seven centered tiers keep their mass on every hull in Calm Harbor', () => {
  for (const vessel of Object.keys(VESSELS) as VesselId[]) {
    const game = new CargoGame({ vessel, mode: 'local', seed: 2026 });
    let mass = 0;
    for (let i = 0; i < 7; i++) {
      mass += CARGO[game.snapshot().current].tonnes;
      const state = settle(game);
      assert.equal(state.phase, 'aiming', `${vessel} load ${i + 1}`);
      assert.equal(state.loaded, i + 1);
      assert.equal(state.tonnes, mass);
      if (i === 3) {
        assert.ok(Math.abs(state.roll) < 1);
        assert.ok(Math.abs(state.pitch) < 1);
      }
    }
    // A brief successful release is insufficient. The tower must stay upright
    // after its contact islands sleep and the opposite captain takes the helm.
    for (let i = 0; i < 18 * 60; i++) {
      game.tick(1 / 60);
      const s = game.snapshot();
      assert.equal(s.phase, 'aiming', vessel);
      assert.equal(s.tonnes, mass);
    }
    const s = game.snapshot();
    assert.ok(s.cargo[6].position.y > 13);
    assert.ok(Math.abs(s.roll) < 3);
  }
});

test('KG and roll/pitch moments increase when the exact same mass is hoisted higher', () => {
  const v = VESSELS.magenta;
  const low = loadMoments(v, [{ x: 1, y: 2, z: 1.4, tonnes: 42 }], 0.12, 0.08);
  const high = loadMoments(v, [{ x: 1, y: 10, z: 1.4, tonnes: 42 }], 0.12, 0.08);
  assert.ok(high.kg > low.kg);
  assert.ok(high.gm < low.gm);
  assert.ok(high.righting < low.righting);
  assert.ok(high.rollMoment > low.rollMoment);
  assert.ok(high.pitchMoment > low.pitchMoment);
  assert.equal(high.gm, v.km - high.kg);
});

test('settling waits for hull response, and a compensating captain can restore trim', () => {
  const game = new CargoGame({ seed: 0, mode: 'ai' });
  advance(game, 3);
  game.aimAt(3.25, -2.6);
  advance(game, 0.55);
  assert.ok(game.drop());
  advance(game, 1);
  assert.equal(game.snapshot().phase, 'settling');
  advance(game, 5.02);
  const list = game.takeEvents();
  const first = game.snapshot();
  assert.ok(first.roll > 3);
  assert.ok(!list.some((event) => event.kind === 'trim'));
  assert.equal(first.seat, 1);
  const aim = game.aiAim();
  assert.ok(aim.x < 0);
  assert.ok(aim.z >= 0);
  assert.ok(game.drop(aim));
  advance(game, 6.01);
  assert.ok(Math.abs(game.snapshot().roll) < Math.abs(first.roll));
  assert.equal(game.snapshot().seat, 0);
});

test('real off-center cargo can tumble into the water after repeated heavy edge placements', () => {
  const g = new CargoGame({ seed: 8, mode: 'local' });
  const manifest: CargoType[] = [];
  for (let i = 0; i < 8 && g.snapshot().phase === 'aiming'; i++) {
    manifest.push(g.snapshot().current);
    g.aimAt(100, Math.sin(i) * 2);
    assert.ok(g.drop());
    while (g.snapshot().phase === 'settling') g.tick(1 / 60);
  }
  const s = g.snapshot();
  assert.equal(s.phase, 'over');
  assert.equal(s.failure, 'overboard');
  assert.ok(s.drops >= 2);
  assert.ok(manifest.some((type) => CARGO[type].tonnes >= 27));
  assert.ok(Math.abs(s.roll) > 5);
});

test('the first waterline contact fires onSplash, and a passive collapse belongs to the preceding captain', () => {
  const splashes: { position: XYZ; seat: number }[] = [];
  const g = new CargoGame(
    { mode: 'local', seed: 2 },
    { onSplash: (position, seat) => splashes.push({ position, seat }) },
  );
  const before = settle(g);
  assert.equal(before.seat, 1);
  assert.equal(before.lastDropperSeat, 0);
  hitWater(g);
  const s = g.snapshot();
  assert.equal(s.failure, 'overboard');
  assert.equal(s.phase, 'over');
  assert.equal(s.loserSeat, 0);
  assert.equal(splashes.length, 1);
  assert.equal(splashes[0].seat, 0);
  assert.equal(splashes[0].position.y, WATER_Y);
  advance(g, 1);
  assert.equal(g.takeEvents().filter((e) => e.kind === 'splash').length, 1);
  assert.equal(splashes.length, 1);
  assert.equal(g.drop(), false);
});

test('cargo over open water or the bridge is refused, and spreader momentum is bounded', () => {
  const g = new CargoGame({ seed: 1 });
  const s = g.snapshot();
  assert.equal(g.drop({ x: 12, z: 0, rotated: false }), false);
  assert.equal(g.drop({ x: 0, z: VESSELS.magenta.length / 2, rotated: false }), false);
  g.aimAt(30, -20);
  const { guide } = g.snapshot();
  assert.equal(guide.legal, true);
  assert.equal(guide.risk, 'high');
  closeTo(guide.releaseY - guide.surfaceY, 1.8 + CARGO[s.current].height / 2);
  assert.ok(g.drop());
  assert.ok(bodies(g)[0].velocity.length() <= 0.35 + 1e-8);
});

test('alternating captains consume one seeded manifest and symmetrical weather bands', () => {
  const games = [
    new CargoGame({ mode: 'local', seed: 4, dynamicSwell: true }),
    new CargoGame({ mode: 'ai', seed: 4, dynamicSwell: true }),
  ];
  const queue = games[0].snapshot();
  assert.deepEqual(queue.next, games[1].snapshot().next);
  for (let i = 0; i < 4; i++) {
    for (const game of games) {
      const s = game.snapshot();
      assert.equal(s.seat, i % 2);
      assert.equal(s.weather.id, 'calm');
      const next = s.next[0];
      const after = settle(game);
      assert.equal(after.current, next);
    }
    assert.deepEqual(games[0].snapshot().next, games[1].snapshot().next);
  }
  assert.equal(games[0].snapshot().weather.id, 'trade');
  assert.deepEqual(
    [0, 5, 10, 15, 40].map((n) => weatherFor('solo', false, n).id),
    ['calm', 'trade', 'squall', 'typhoon', 'typhoon'],
  );
  assert.deepEqual(
    [0, 3, 4, 7, 8, 11, 12].map((n) => weatherFor('local', true, n).id),
    ['calm', 'calm', 'trade', 'trade', 'squall', 'squall', 'typhoon'],
  );
  assert.equal(weatherFor('ai', false, 30).id, 'calm');
  assert.equal(weatherFor('local', true, 8, 9).gustWarning, true);
  assert.equal(weatherFor('local', true, 8, 10.1).gust, true);
});

test('perfect trim scores +50 at both inclusive boundaries and streak is capped at 2.5×', () => {
  assert.deepEqual(trimAward(-3, 2.2, 0, 1), { perfect: true, streak: 1, multiplier: 1, points: 150 });
  assert.equal(trimAward(0, 0, 1, 1).multiplier, 1.25);
  assert.equal(trimAward(0, 0, 20, 1).multiplier, 2.5);
  assert.deepEqual(trimAward(0, 2.21, 12, 1.35), { perfect: false, streak: 0, multiplier: 1, points: 135 });
  assert.equal(trimAward(3.01, 0, 3, 1).perfect, false);
  assert.equal(trimAward(0, 0, 0, 1.15).points, 173);
});

test('the capsize hold uses each vessel’s roll and pitch limit and names the failed axis', () => {
  for (const axis of ['roll', 'pitch'] as const) {
    const game = new CargoGame({ mode: 'local', seed: 1 });
    settle(game);
    // Start a measured angular sweep above the appropriate vessel limit. Real
    // contact processing, hull integration, the hold and attribution still run.
    const sweep = game as unknown as { roll: number; pitch: number; rollRate: number; pitchRate: number };
    const angle = ((game.vessel[axis === 'roll' ? 'maxRoll' : 'maxPitch'] * Math.PI) / 180) * 1.43;
    sweep[axis] = angle;
    sweep[axis === 'roll' ? 'rollRate' : 'pitchRate'] = 0.22;
    game.hull.quaternion.setFromEuler(sweep.pitch, 0, -sweep.roll, 'XYZ');
    advance(game, 0.2);
    assert.equal(game.snapshot().reason, null);
    assert.ok(game.snapshot().capsizeHold > 0);
    advance(game, 0.54);
    const end = game.snapshot();
    assert.equal(end.failure, `capsize-${axis}`);
    assert.equal(end.loserSeat, 0);
    assert.equal(end.reason, 'capsize');
    assert.equal(game.takeEvents().filter((e) => e.kind === 'capsize').length, 1);
  }
});

test('a heeled narrow feeder whose beam cannot support a turned long box can still aim and rotate safely', () => {
  // Prepare the long-box manifest and measured heel without one-turn timing races.
  const game = new CargoGame({ vessel: 'feeder', seed: 0 });
  const setup = game as unknown as { roll: number; manifest: CargoType[] };
  for (const type of ['high-cube', 'flatrack'] as const)
    for (const heel of [18, 21, 23, -18, -23]) {
      setup.manifest[0] = type;
      setup.roll = (heel * Math.PI) / 180;
      game.hull.quaternion.setFromEuler(0, 0, -setup.roll, 'XYZ');
      game.aimAt(0, 0);
      game.rotate();
      const s = game.snapshot();
      assert.equal(s.guide.aim.rotated, false);
      assert.equal(s.guide.legal, true);
    }
});

test('a box cantilevered over a lower stack is risky and can physically tumble onto the deck', () => {
  const g = new CargoGame({ seed: 1, mode: 'local' });
  settle(g, 0, 0);
  g.aimAt(1.85, 0);
  const guide = g.snapshot().guide;
  assert.equal(guide.legal, true);
  assert.equal(guide.risk, 'high');
  assert.ok(g.drop());
  let tipped = false;
  for (let i = 0; i < 360; i++) {
    g.tick(1 / 60);
    const body = bodies(g)[1];
    if (Math.abs(body.quaternion.z) > 0.22) tipped = true;
  }
  assert.ok(tipped, 'the overhanging second load should tip around the real box contact');
});

test('a moving gunwale keeps the edge placement available without shifting interior crane targets', () => {
  const game = new CargoGame({ seed: 0 });
  game.aimAt(999, 0);
  for (let frame = 0; frame < 360; frame++) {
    game.tick(1 / 60);
    const { guide } = game.snapshot();
    assert.equal(guide.legal, true);
    assert.equal(guide.risk, 'high');
  }
  game.aimAt(0.8, 0.7);
  advance(game, 3);
  assert.deepEqual(game.snapshot().guide.aim, { x: 0.8, z: 0.7, rotated: false });
  assert.ok(game.drop());
});
