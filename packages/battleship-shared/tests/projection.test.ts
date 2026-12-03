import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  dispatch,
  projectStateForPlayer,
  type ShipPlacementInput,
} from '../src/index.js';

const FLEET_A: ShipPlacementInput[] = [
  { id: 'ONE_INNOVATION', origin: { row: 0, col: 0 }, orientation: 'H' },
  { id: 'ONE_APUS', origin: { row: 1, col: 0 }, orientation: 'H' },
  { id: 'FEEDER_VESSEL', origin: { row: 2, col: 0 }, orientation: 'H' },
  { id: 'BUNKER_BARGE', origin: { row: 3, col: 0 }, orientation: 'H' },
  { id: 'PILOT_BOAT', origin: { row: 4, col: 0 }, orientation: 'H' },
];

const FLEET_B: ShipPlacementInput[] = [
  { id: 'ONE_INNOVATION', origin: { row: 5, col: 0 }, orientation: 'H' },
  { id: 'ONE_APUS', origin: { row: 6, col: 0 }, orientation: 'H' },
  { id: 'FEEDER_VESSEL', origin: { row: 7, col: 0 }, orientation: 'H' },
  { id: 'BUNKER_BARGE', origin: { row: 8, col: 0 }, orientation: 'H' },
  { id: 'PILOT_BOAT', origin: { row: 9, col: 0 }, orientation: 'H' },
];

test('hides un-sunk enemy ships during PLACEMENT and BATTLE while keeping enemyFleetSummary', () => {
  let state = createInitialState([
    { id: 'p1', name: 'Alice', isBot: false },
    { id: 'p2', name: 'Bob', isBot: false },
  ]);
  const r1 = dispatch(state, { type: 'PLACE_FLEET', playerId: 'p1', ships: FLEET_A });
  assert.equal(r1.ok, true);
  if (!r1.ok) throw new Error(r1.error);
  const r2 = dispatch(r1.state, { type: 'PLACE_FLEET', playerId: 'p2', ships: FLEET_B });
  assert.equal(r2.ok, true);
  if (!r2.ok) throw new Error(r2.error);
  state = r2.state;

  const p1View = projectStateForPlayer(state, 'p1');
  assert.equal(p1View.players[0].ships.length, 5);
  assert.equal(p1View.players[1].ships.length, 0);
  assert.equal(p1View.players[1].enemyFleetSummary?.length, 5);
  assert.equal(p1View.players[1].enemyFleetSummary?.every((s) => !s.isSunk), true);
});

test('reveals sunk enemy ships during BATTLE and all enemy ships during GAME_OVER', () => {
  let state = createInitialState([
    { id: 'p1', name: 'Alice', isBot: false },
    { id: 'p2', name: 'Bob', isBot: false },
  ]);
  state = (dispatch(state, { type: 'PLACE_FLEET', playerId: 'p1', ships: FLEET_A }) as any).state;
  state = (dispatch(state, { type: 'PLACE_FLEET', playerId: 'p2', ships: FLEET_B }) as any).state;

  // Sink p2's PILOT_BOAT at (9,0) and (9,1)
  state = (dispatch(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 9, col: 0 }) as any).state;
  state = (dispatch(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 9, col: 1 }) as any).state;

  const battleView = projectStateForPlayer(state, 'p1');
  assert.equal(battleView.players[1].ships.length, 1);
  assert.equal(battleView.players[1].ships[0].id, 'PILOT_BOAT');
  assert.equal(
    battleView.players[1].enemyFleetSummary?.find((s) => s.id === 'PILOT_BOAT')?.isSunk,
    true
  );

  // Surrender -> GAME_OVER reveals all 5 ships
  state = (dispatch(state, { type: 'SURRENDER', playerId: 'p2' }) as any).state;
  const endView = projectStateForPlayer(state, 'p1');
  assert.equal(endView.players[1].ships.length, 5);
});
