import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialState,
  type AircraftType,
  type BattleshipEvent,
  type ProjectedBattleshipState,
  type ShotStyle,
} from '@one-games/battleship-shared';
import {
  STRIKE_DURATION_MS,
  STRIKE_FLIGHT_MS,
  strikeTiming,
} from '../src/games/battleship/components/shotPresentation.js';
import { createShotPlayback } from '../src/games/battleship/hooks/shotPlayback.js';

function setup() {
  const state = createInitialState([
    { id: 'a', name: 'A', isBot: false },
    { id: 'b', name: 'B', isBot: true },
  ]);
  state.phase = 'BATTLE';
  const events: string[] = [];
  const styles: (ShotStyle | undefined)[] = [];
  const aircraft: (AircraftType | undefined)[] = [];
  const playback = createShotPlayback({
    showState: (s) => events.push(`chart:${s?.turnNumber}`),
    showStrike: (s) => {
      events.push(s ? `flight:${s.id}` : 'clear');
      if (s) {
        styles.push(s.style);
        aircraft.push(s.aircraft);
      }
    },
    impact: (outcome) => events.push(outcome),
    result: (winner) => events.push(`winner:${winner}`),
  });
  playback.restore(state);
  events.length = 0;
  return { state, events, styles, aircraft, playback };
}

function fire(previous: ProjectedBattleshipState, col: number, final = false) {
  const next = structuredClone(previous);
  const shot: BattleshipEvent = {
    type: 'SHOT_FIRED',
    shooterId: 'a',
    targetId: 'b',
    row: 0,
    col,
    outcome: final ? 'sunk' : 'hit',
  };
  next.players[1].incomingShots.push({
    row: 0,
    col,
    turnNumber: next.turnNumber,
    outcome: shot.outcome,
  });
  next.turnNumber++;
  if (final) {
    next.phase = 'GAME_OVER';
    next.winnerId = 'a';
  }
  return { next, shot };
}

test('rapid shots resolve in order and a duplicate final event cannot cut off the sinking animation', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { state, events, playback } = setup();
  const first = fire(state, 2);
  const last = fire(first.next, 3, true);
  playback.update(first.next, [first.shot], false);
  playback.update(last.next, [last.shot], false);
  playback.update(last.next, [last.shot], false);
  assert.deepEqual(events, ['flight:b/0/2']);
  t.mock.timers.tick(STRIKE_FLIGHT_MS);
  assert.deepEqual(events.splice(0), ['flight:b/0/2', 'chart:2', 'hit']);
  t.mock.timers.tick(STRIKE_DURATION_MS - STRIKE_FLIGHT_MS);
  assert.deepEqual(events.splice(0), ['flight:b/0/3']);
  t.mock.timers.tick(STRIKE_FLIGHT_MS);
  assert.deepEqual(events.splice(0), ['chart:3', 'sunk']);
  t.mock.timers.tick(STRIKE_DURATION_MS - STRIKE_FLIGHT_MS);
  assert.deepEqual(events, ['winner:a', 'clear']);
});

test('a restored snapshot or a hidden tab cancels pending effects and their sounds', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { state, events, playback } = setup();
  const first = fire(state, 2);
  playback.update(first.next, [first.shot], false);
  playback.catchUp();
  events.length = 0;
  t.mock.timers.tick(STRIKE_DURATION_MS);
  playback.update(first.next, [first.shot], false);
  assert.deepEqual(events, []);
  const second = fire(first.next, 3);
  playback.update(second.next, [second.shot], true);
  assert.deepEqual(events, ['clear', 'chart:3']);
  playback.restore(state);
  events.length = 0;
  playback.update(first.next, [first.shot], false);
  assert.deepEqual(events, ['flight:b/0/2']);
  playback.cancel();
});

test('queued shots keep the shooter’s choice and reveal each result at its own contact time', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { state, playback, events, styles } = setup();
  const iceberg = fire(state, 0);
  const orca = fire(iceberg.next, 1, true);
  playback.update(iceberg.next, [{ ...iceberg.shot, shotStyle: 'iceberg' }], false);
  playback.update(orca.next, [{ ...orca.shot, shotStyle: 'orca' }], false);
  const iceTime = strikeTiming('iceberg');
  t.mock.timers.tick(iceTime.impact - 1);
  assert.deepEqual(events, ['flight:b/0/0']);
  t.mock.timers.tick(1);
  assert.deepEqual(events.splice(0), ['flight:b/0/0', 'chart:2', 'hit']);
  t.mock.timers.tick(iceTime.duration - iceTime.impact);
  assert.deepEqual(styles, ['iceberg', 'orca']);
  const whaleTime = strikeTiming('orca');
  t.mock.timers.tick(whaleTime.impact);
  assert.deepEqual(events.splice(0), ['flight:b/0/1', 'chart:3', 'sunk']);
  t.mock.timers.tick(whaleTime.duration - whaleTime.impact);
  assert.deepEqual(events, ['winner:a', 'clear']);
});

test('queued plane shots retain their aircraft, including a stable legacy default', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { state, aircraft, playback } = setup();
  const first = fire(state, 0);
  const second = fire(first.next, 1);
  const legacy = fire(second.next, 2);
  const shark = fire(legacy.next, 3);
  playback.update(first.next, [{ ...first.shot, shotStyle: 'plane', aircraft: 'mig-21' }], false);
  playback.update(second.next, [{ ...second.shot, shotStyle: 'plane', aircraft: 'su-30' }], false);
  playback.update(legacy.next, [{ ...legacy.shot, shotStyle: 'plane' }], false);
  playback.update(shark.next, [{ ...shark.shot, shotStyle: 'megalodon' }], false);
  for (let i = 0; i < 3; i++) t.mock.timers.tick(strikeTiming('plane').duration);
  assert.deepEqual(aircraft, ['mig-21', 'su-30', 'b-52', undefined]);
  playback.cancel();
});
