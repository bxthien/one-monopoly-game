import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {
  CAPTURE_STYLES,
  DEFAULT_OPTIONS,
  moveRace,
  rollRace,
  progressCell,
  type RaceEvent,
  type RaceState,
} from '@one-games/harbor-race-shared';
import { raceSteps, createRacePlayback } from '../src/games/harbor-race/scene/racePlayback.js';
import { blockadeCells, createRaceBlockades } from '../src/games/harbor-race/scene/raceBlockades.js';
import { createRaceEffects } from '../src/games/harbor-race/scene/effects.js';

function frame(revision: number, events: RaceEvent[] = []): RaceState {
  return {
    revision,
    events,
    options: DEFAULT_OPTIONS,
    turn: 1,
    activeIndex: 0,
    phase: 'roll',
    dice: [],
    winnerId: null,
    consecutiveSixes: 0,
    players: [
      { id: 'a', team: 'magenta' as const },
      { id: 'b', team: 'amber' as const },
    ].map(({ id, team }) => ({
      id,
      team,
      name: id,
      isBot: false,
      stats: { knockouts: 0, currents: 0, storms: 0 },
      ships: [{ id: 'ship-' + id, slot: 0, progress: -1, shield: false }],
    })),
  };
}
const move: RaceEvent = {
  type: 'move',
  playerId: 'a',
  shipId: 'ship-a',
  from: 55,
  to: 56,
  path: [56, 57, 56].map((n) => progressCell('magenta', n)),
};
function tracking() {
  const snapshots: number[] = [],
    began: string[] = [],
    poses: number[] = [];
  const player = createRacePlayback({
    settle: (s) => snapshots.push(s.revision),
    begin: (s) => began.push(s.kind),
    pose: (_, p) => poses.push(p),
  });
  return { snapshots, began, poses, player };
}

test('the ship visits each authoritative tile in order, including both sides of a bounce', () => {
  const steps = raceSteps(frame(1, [move]));
  assert.deepEqual(
    steps.flatMap((s) => ('from' in s ? [[s.from, s.to]] : [])),
    [
      [55, 56],
      [56, 57],
      [57, 56],
    ].map((pair) => pair.map((n) => progressCell('magenta', n))),
  );
});
test('initial, stale, duplicate and missing revisions do not replay old effects', () => {
  const { began, player, snapshots } = tracking();
  player.sync(frame(4, [move]));
  player.sync(frame(4, [move]));
  player.sync(frame(3, [move]));
  player.tick(1000, false, false);
  assert.deepEqual(snapshots, [4]);
  assert.deepEqual(began, []);
  player.sync(frame(8, [move]));
  player.tick(1000, false, false);
  assert.deepEqual(snapshots, [4, 8]);
  assert.deepEqual(began, []);
});
test('back-to-back turns queue behind the current trip and Fast accelerates a trip already playing', () => {
  const { player, began, snapshots, poses } = tracking();
  player.sync(frame(0));
  player.sync(frame(1, [move]));
  player.tick(100, false, false);
  assert.deepEqual(began, ['sail']);
  assert.ok(poses[0] > 0.45 && poses[0] < 0.55);
  player.sync(frame(2, [{ ...move, type: 'current' }]));
  player.sync(frame(2, [{ ...move, type: 'current' }]));
  player.tick(120, true, false);
  assert.deepEqual(began.slice(0, 4), ['sail', 'sail', 'sail', 'current']);
  player.tick(1000, true, false);
  assert.deepEqual(began, ['sail', 'sail', 'sail', 'current', 'current', 'current']);
  assert.deepEqual(snapshots, [0, 1, 2]);
  assert.equal(player.busy(), false);
});
test('each concrete knockout, including server-resolved Random, returns the captured ship to its own berth', () => {
  for (const style of CAPTURE_STYLES) {
    const cell = progressCell('magenta', 9);
    const capture: RaceEvent = {
      type: 'capture',
      playerId: 'a',
      shipId: 'ship-a',
      targetPlayerId: 'b',
      targetShipId: 'ship-b',
      cell,
      style,
    };
    const [step] = raceSteps(frame(1, [capture]));
    assert.equal(step.kind, 'capture');
    if (step.kind !== 'capture') continue;
    assert.equal(step.targetId, 'ship-b');
    assert.equal(step.style, style);
    assert.deepEqual(step.home, progressCell('amber', -1, 0));
    const scene = new T.Scene();
    const fx = createRaceEffects(scene);
    fx.play(style, new T.Vector3(), 0, '#be165e', false);
    fx.pose(0.39);
    fx.pose(0.73);
    assert.ok(scene.getObjectByName('Harbor Race ' + style));
    fx.dispose();
    assert.equal(scene.children.length, 0);
  }
});
test('launch, shield, dock and win preserve order in reduced motion', () => {
  const cell = progressCell('magenta', 0),
    { player, began } = tracking();
  player.sync(frame(0));
  player.sync(
    frame(1, [
      { type: 'launch', playerId: 'a', shipId: 'ship-a', from: -1, to: 0, path: [cell] },
      { type: 'shield', playerId: 'a', shipId: 'ship-a', cell },
      { type: 'dock', playerId: 'a', shipId: 'ship-a', cell },
      { type: 'win', playerId: 'a' },
    ]),
  );
  player.tick(200, false, true);
  assert.deepEqual(began, ['launch', 'shield', 'dock', 'win']);
  assert.equal(player.busy(), false);
});

test('only allied ring stacks raise buoy barriers, including at the start and safe buoys', () => {
  const state = frame(0),
    [a, b] = state.players;
  a.ships = [0, 1, 2, 3].map((slot) => ({
    id: 'a' + slot,
    slot,
    shield: false,
    progress: [0, 0, 6, 6][slot],
  }));
  b.ships = [0, 1, 2, 3].map((slot) => ({
    id: 'b' + slot,
    slot,
    shield: false,
    progress: [52, 52, 57, 57][slot],
  }));
  assert.deepEqual(blockadeCells(state), [
    { index: 0, team: 'magenta' },
    { index: 6, team: 'magenta' },
  ]);
  const scene = new T.Scene(),
    barriers = createRaceBlockades(scene);
  barriers.sync(state);
  assert.equal(scene.children.length, 2);
  const first = scene.children[0];
  barriers.sync(state);
  assert.equal(scene.children[0], first);
  // The same global safe tile now holds one ship from each side.
  a.ships[1].progress = -1;
  a.ships[3].progress = -1;
  b.ships[0].progress = 32;
  assert.deepEqual(blockadeCells(state), []);
  barriers.sync(state);
  assert.equal(scene.children.length, 0);
  barriers.dispose();
});

test('the Random control plays the concrete style from the authoritative capture event', () => {
  const pre = frame(0);
  pre.players[0].ships[0].progress = 0;
  pre.players[1].ships[0].progress = 27;
  const moved = moveRace(rollRace(pre, [1]), 'ship-a', 'random');
  const event = moved.events.find((e) => e.type === 'capture');
  const step = raceSteps(moved).find((s) => s.kind === 'capture');
  assert.ok(event && step);
  assert.ok(CAPTURE_STYLES.includes(event.style));
  assert.equal(step.style, event.style);
});
