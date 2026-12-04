import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialState,
  type BattleshipEvent,
  type ProjectedBattleshipState,
} from '@one-games/battleship-shared';
import {
  STRIKE_DURATION_MS,
  STRIKE_FLIGHT_MS,
} from '../src/games/battleship/components/shotPresentation.js';
import { createShotPlayback } from '../src/games/battleship/hooks/shotPlayback.js';

function setup() {
  const state = createInitialState([
    { id: 'a', name: 'A', isBot: false },
    { id: 'b', name: 'B', isBot: true },
  ]);
  state.phase = 'BATTLE';
  const events: string[] = [];
  const playback = createShotPlayback({
    showState: (s) => events.push(`chart:${s?.turnNumber}`),
    showStrike: (s) => events.push(s ? `flight:${s.id}` : 'clear'),
    impact: (outcome) => events.push(outcome),
    result: (winner) => events.push(`winner:${winner}`),
  });
  playback.restore(state);
  events.length = 0;
  return { state, events, playback };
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
