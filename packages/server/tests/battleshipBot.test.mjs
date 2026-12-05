import test from 'node:test';
import assert from 'node:assert/strict';
import {
  botShotStyle,
  createInitialState,
  dispatch,
  generateRandomFleet,
  getShipCells,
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
  const occupied = state.players[0].ships.flatMap(ship =>
    getShipCells(ship.origin, ship.length, ship.orientation)
  );
  const water = [];
  for (let row = 0; row < state.gridSize; row++) {
    for (let col = 0; col < state.gridSize; col++) {
      if (!occupied.some(cell => cell.row === row && cell.col === col)) water.push({ row, col });
    }
  }

  const observedStyles = new Set();
  let shots = 0;
  while (state.phase === 'BATTLE' && shots < 100) {
    if (state.activePlayerIndex === 0) {
      const view = projectStateForPlayer(state, 'bot');
      // Break ties by taking the first equally ranked target.
      const shot = chooseBotShot(view, 'bot', 'captain', () => 0);
      const result = dispatch(state, { type: 'FIRE_SHOT', playerId: 'bot', ...shot, shotStyle: botShotStyle(shots) });
      assert.equal(result.ok, true);
      observedStyles.add(result.events.find(event => event.type === 'SHOT_FIRED').shotStyle);
      state = result.state;
      shots++;
    } else {
      const shot = water.pop();
      assert.ok(shot, 'Expected an unused water cell for the dummy shot');
      state = dispatch(state, { type: 'FIRE_SHOT', playerId: 'human', ...shot }).state;
      assert.equal(state.lastShot.outcome, 'miss');
    }
  }
  assert.ok(observedStyles.has('octopus') && observedStyles.has('pirate'));
  assert.equal(state.phase, 'GAME_OVER');
  assert.equal(state.winnerId, 'bot');
  assert.ok(shots < 75, `Expected < 75 shots, took ${shots}`);
});
