import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  dispatch,
  generateRandomFleet,
  projectStateForPlayer,
} from '@one-games/battleship-shared';
import { chooseBotShot } from '../dist/battleship/bot.js';

function createBattleWithFixedTarget() {
  let state = createInitialState([
    { id: 'bot', name: 'Captain Bot', isBot: true },
    { id: 'human', name: 'Human', isBot: false },
  ]);
  state = dispatch(state, {
    type: 'PLACE_FLEET',
    playerId: 'bot',
    ships: generateRandomFleet(10),
  }).state;
  state = dispatch(state, {
    type: 'PLACE_FLEET',
    playerId: 'human',
    ships: [
      { id: 'ONE_INNOVATION', origin: { row: 4, col: 3 }, orientation: 'H' },
      { id: 'ONE_APUS', origin: { row: 0, col: 0 }, orientation: 'H' },
      { id: 'FEEDER_VESSEL', origin: { row: 1, col: 0 }, orientation: 'H' },
      { id: 'BUNKER_BARGE', origin: { row: 2, col: 0 }, orientation: 'H' },
      { id: 'PILOT_BOAT', origin: { row: 3, col: 0 }, orientation: 'H' },
    ],
  }).state;
  return state;
}

test('chooseBotShot never picks an already-fired cell', () => {
  let state = createBattleWithFixedTarget();
  for (let i = 0; i < 25; i++) {
    if (state.phase !== 'BATTLE') break;
    const view = projectStateForPlayer(state, 'bot');
    const shot = chooseBotShot(view, 'bot', 'cadet');
    const alreadyFired = view.players[1].incomingShots.some(
      (s) => s.row === shot.row && s.col === shot.col
    );
    assert.equal(alreadyFired, false);
    const res = dispatch(state, { type: 'FIRE_SHOT', playerId: 'bot', row: shot.row, col: shot.col });
    assert.equal(res.ok, true);
    state = res.state;
    while (state.phase === 'BATTLE' && state.activePlayerIndex === 1) {
      // human fires dummy shot until miss
      const hShot = chooseBotShot(projectStateForPlayer(state, 'human'), 'human', 'cadet');
      state = dispatch(state, { type: 'FIRE_SHOT', playerId: 'human', row: hShot.row, col: hShot.col }).state;
    }
  }
});

test('captain targets along the line when two adjacent hits belong to an un-sunk ship', () => {
  let state = createBattleWithFixedTarget();
  state = dispatch(state, { type: 'FIRE_SHOT', playerId: 'bot', row: 4, col: 4 }).state;
  state = dispatch(state, { type: 'FIRE_SHOT', playerId: 'bot', row: 4, col: 5 }).state;

  const view = projectStateForPlayer(state, 'bot');
  const shot = chooseBotShot(view, 'bot', 'captain');
  const isLineExtension =
    (shot.row === 4 && shot.col === 3) || (shot.row === 4 && shot.col === 6);
  assert.equal(isLineExtension, true, `Expected (4,3) or (4,6), got (${shot.row},${shot.col})`);
});

test('captain finishes a full 10x10 game against a fleet in under 75 shots', () => {
  let state = createBattleWithFixedTarget();
  let shots = 0;
  while (state.phase === 'BATTLE' && shots < 100) {
    if (state.activePlayerIndex === 0) {
      const view = projectStateForPlayer(state, 'bot');
      const shot = chooseBotShot(view, 'bot', 'captain');
      state = dispatch(state, { type: 'FIRE_SHOT', playerId: 'bot', row: shot.row, col: shot.col }).state;
      shots++;
    } else {
      // Human misses on purpose in corner
      const view = projectStateForPlayer(state, 'human');
      const shot = chooseBotShot(view, 'human', 'cadet');
      state = dispatch(state, { type: 'FIRE_SHOT', playerId: 'human', row: shot.row, col: shot.col }).state;
    }
  }
  assert.equal(state.phase, 'GAME_OVER');
  assert.equal(state.winnerId, 'bot');
  assert.ok(shots < 75, `Expected < 75 shots, took ${shots}`);
});
