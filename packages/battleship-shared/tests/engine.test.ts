import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  AIRCRAFT_TYPES,
  SHOT_STYLES,
  botShotStyle,
  normalizeAircraftChoice,
  normalizeShotStyle,
  projectStateForPlayer,
  dispatch,
  type BattleshipState,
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

function setupBattleState(bonusTurnOnHit = true): BattleshipState {
  let state = createInitialState(
    [
      { id: 'p1', name: 'Alice', isBot: false },
      { id: 'p2', name: 'Bob', isBot: false },
    ],
    { bonusTurnOnHit }
  );
  const r1 = dispatch(state, { type: 'PLACE_FLEET', playerId: 'p1', ships: FLEET_A });
  assert.equal(r1.ok, true);
  if (!r1.ok) throw new Error(r1.error);
  const r2 = dispatch(r1.state, { type: 'PLACE_FLEET', playerId: 'p2', ships: FLEET_B });
  assert.equal(r2.ok, true);
  if (!r2.ok) throw new Error(r2.error);
  return r2.state;
}

test('transitions from PLACEMENT to BATTLE when both players place valid fleets', () => {
  const initial = createInitialState([
    { id: 'p1', name: 'Alice', isBot: false },
    { id: 'p2', name: 'Bob', isBot: false },
  ]);
  assert.equal(initial.phase, 'PLACEMENT');

  const afterP1 = dispatch(initial, { type: 'PLACE_FLEET', playerId: 'p1', ships: FLEET_A });
  assert.equal(afterP1.ok, true);
  if (afterP1.ok) {
    assert.equal(afterP1.state.phase, 'PLACEMENT');
    assert.equal(afterP1.events[0].type, 'FLEET_PLACED');

    const afterP2 = dispatch(afterP1.state, { type: 'PLACE_FLEET', playerId: 'p2', ships: FLEET_B });
    assert.equal(afterP2.ok, true);
    if (afterP2.ok) {
      assert.equal(afterP2.state.phase, 'BATTLE');
      assert.equal(afterP2.events.some((e) => e.type === 'BATTLE_STARTED'), true);
    }
  }
});

test('rejects FIRE_SHOT during PLACEMENT or from non-active player', () => {
  const initial = createInitialState([
    { id: 'p1', name: 'Alice', isBot: false },
    { id: 'p2', name: 'Bob', isBot: false },
  ]);
  const inPlacement = dispatch(initial, { type: 'FIRE_SHOT', playerId: 'p1', row: 0, col: 0 });
  assert.equal(inPlacement.ok, false);

  const battle = setupBattleState();
  const wrongTurn = dispatch(battle, { type: 'FIRE_SHOT', playerId: 'p2', row: 0, col: 0 });
  assert.equal(wrongTurn.ok, false);
});

test('switches turn on miss and keeps turn on hit when bonusTurnOnHit is true', () => {
  const battle = setupBattleState(true);

  const hit = dispatch(battle, { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0 });
  assert.equal(hit.ok, true);
  if (!hit.ok) throw new Error(hit.error);
  assert.equal(hit.state.activePlayerIndex, 0);
  assert.equal(hit.state.lastShot?.outcome, 'hit');
  assert.equal(hit.state.players[0].stats.shotsFired, 1);
  assert.equal(hit.state.players[0].stats.shotsHit, 1);

  const miss = dispatch(hit.state, { type: 'FIRE_SHOT', playerId: 'p1', row: 0, col: 0 });
  assert.equal(miss.ok, true);
  if (!miss.ok) throw new Error(miss.error);
  assert.equal(miss.state.activePlayerIndex, 1);
  assert.equal(miss.state.lastShot?.outcome, 'miss');
});

test('the bot cycles through every live shot style using its existing shot count', () => {
  const cycle = Array.from({ length: SHOT_STYLES.length }, (_, priorShots) => botShotStyle(priorShots));
  assert.deepEqual(cycle, ['plane', 'iceberg', 'tsunami', 'orca', 'megalodon', 'missile', 'octopus', 'pirate']);
  assert.deepEqual(new Set(cycle), new Set(SHOT_STYLES));
  assert.equal(botShotStyle(cycle.length), cycle[0]);
});

test('Random draws one concrete cosmetic effect for each accepted shot', () => {
  const battle = setupBattleState(true);
  const shot = { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0 } as const;
  for (const [index, expected] of SHOT_STYLES.entries()) {
    let calls = 0;
    const rng = () => {
      calls++;
      return (index + .5) / SHOT_STYLES.length;
    };
    const fired = dispatch(battle, { ...shot, shotStyle: 'random' }, rng);
    if (!fired.ok) throw new Error(fired.error);
    const event = fired.events.find(event => event.type === 'SHOT_FIRED');
    assert.ok(event);
    assert.equal(event.shotStyle, expected);
    const draws = expected === 'plane' ? 2 : 1;
    assert.equal(calls, draws);
    if (expected === 'plane') assert.ok(AIRCRAFT_TYPES.includes(event.aircraft!));
    else assert.ok(!('aircraft' in event));

    // A recorded concrete effect and aircraft replay without further random draws.
    assert.deepEqual(dispatch(battle, { ...shot, shotStyle: expected, aircraft: event.aircraft }, rng), fired);
    assert.equal(dispatch(fired.state, { ...shot, shotStyle: 'random' }, rng).ok, false);
    assert.equal(calls, draws, 'neither concrete replays nor rejected repeats should draw');
  }
});

test('explicit aircraft, Auto, and older plane shots use the same plane-only event contract', () => {
  const battle = setupBattleState(true);
  const action = { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0, shotStyle: 'plane' } as const;
  for (const [index, aircraft] of AIRCRAFT_TYPES.entries()) {
    const manual = dispatch(battle, { ...action, aircraft }, () => assert.fail('explicit aircraft should not draw'));
    if (!manual.ok) throw new Error(manual.error);
    assert.equal(manual.events.find(event => event.type === 'SHOT_FIRED')?.aircraft, aircraft);
    for (const choice of [undefined, 'auto'] as const) {
      const auto = dispatch(battle, { ...action, aircraft: choice }, () => (index + .5) / AIRCRAFT_TYPES.length);
      assert.deepEqual(auto, manual);
    }
    assert.ok(!('aircraft' in manual.state.lastShot!));
    assert.ok(!('aircraft' in manual.state.players[1].incomingShots[0]));
  }
  for (const invalid of [undefined, null, '', 'Airbus', ['su-30'], { aircraft: 'mig-21' }]) {
    assert.equal(normalizeAircraftChoice(invalid), 'auto');
  }
});

test('a cosmetic shot style changes only the live event', () => {
  const battle = setupBattleState(true);
  const action = { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0 } as const;
  const classic = dispatch(battle, action);
  if (!classic.ok) throw new Error(classic.error);
  assert.equal(classic.events.find(event => event.type === 'SHOT_FIRED')?.shotStyle, 'missile');
  assert.ok(!('shotStyle' in classic.state.lastShot!));
  assert.ok(!('shotStyle' in classic.state.players[1].incomingShots[0]));

  for (const shotStyle of SHOT_STYLES) {
    const styled = dispatch(battle, { ...action, shotStyle, aircraft: 'su-30' });
    if (!styled.ok) throw new Error(styled.error);
    assert.deepEqual(styled.state, classic.state);
    assert.deepEqual(styled.events, classic.events.map(event =>
      event.type === 'SHOT_FIRED' ? { ...event, shotStyle, ...(shotStyle === 'plane' ? { aircraft: 'su-30' } : {}) } : event
    ));
  }
  for (const unknown of [undefined, null, '', 'whirlpool', 'animals', ['plane'], { shotStyle: 'orca' }]) {
    assert.equal(normalizeShotStyle(unknown), 'missile');
  }
});

test('Octopus and Pirate score one cell and reveal only vessels actually sunk', () => {
  const cases = [
    { row: 9, col: 0, outcome: 'hit' },
    { row: 9, col: 1, outcome: 'sunk' },
    { row: 0, col: 9, outcome: 'miss' },
  ] as const;

  for (const shotStyle of ['octopus', 'pirate'] as const) {
    let state = setupBattleState(true);
    for (const { row, col, outcome } of cases) {
      const action = { type: 'FIRE_SHOT', playerId: 'p1', row, col } as const;
      const classic = dispatch(state, action);
      const styled = dispatch(state, { ...action, shotStyle, aircraft: 'mig-21' });
      if (!classic.ok || !styled.ok) assert.fail('Expected a legal shot');
      assert.deepEqual(styled.state, classic.state);
      assert.deepEqual(styled.events, classic.events.map(event =>
        event.type === 'SHOT_FIRED' ? { ...event, shotStyle } : event
      ));
      assert.equal(styled.state.lastShot?.outcome, outcome);
      const target = projectStateForPlayer(styled.state, 'p1').players[1];
      assert.deepEqual(target.ships.map(ship => ship.id), outcome === 'hit' ? [] : ['PILOT_BOAT']);
      assert.ok(target.incomingShots.every(shot => !('shotStyle' in shot) && !('aircraft' in shot)));
      state = styled.state;
    }
  }
});

test('switches turn on hit when bonusTurnOnHit is false', () => {
  const battle = setupBattleState(false);
  const hit = dispatch(battle, { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0 });
  assert.equal(hit.ok, true);
  if (hit.ok) {
    assert.equal(hit.state.activePlayerIndex, 1);
    assert.equal(hit.state.lastShot?.outcome, 'hit');
  }
});

test('rejects firing twice at the same coordinate without changing turn', () => {
  const battle = setupBattleState(true);
  const first = dispatch(battle, { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0 });
  assert.equal(first.ok, true);
  if (!first.ok) throw new Error(first.error);

  const repeat = dispatch(first.state, { type: 'FIRE_SHOT', playerId: 'p1', row: 5, col: 0 });
  assert.equal(repeat.ok, false);
  assert.equal(first.state.activePlayerIndex, 0);
  assert.equal(first.state.turnNumber, 2);
});

test('marks ship sunk when all cells hit and ends game with ALL_SHIPS_SUNK when last ship sinks', () => {
  let state = setupBattleState(true);
  const allTargets: Array<[number, number]> = [
    // ONE_INNOVATION (5)
    [5, 0], [5, 1], [5, 2], [5, 3], [5, 4],
    // ONE_APUS (4)
    [6, 0], [6, 1], [6, 2], [6, 3],
    // FEEDER_VESSEL (3)
    [7, 0], [7, 1], [7, 2],
    // BUNKER_BARGE (3)
    [8, 0], [8, 1], [8, 2],
    // PILOT_BOAT (2)
    [9, 0], [9, 1],
  ];

  for (let i = 0; i < allTargets.length; i++) {
    const [row, col] = allTargets[i];
    const res = dispatch(state, { type: 'FIRE_SHOT', playerId: 'p1', row, col });
    assert.equal(res.ok, true);
    if (!res.ok) throw new Error(res.error);
    state = res.state;
    if (i === 4) {
      assert.equal(res.events.some((e) => e.type === 'SHIP_SUNK' && e.shipId === 'ONE_INNOVATION'), true);
    }
  }

  assert.equal(state.phase, 'GAME_OVER');
  assert.equal(state.winnerId, 'p1');
  assert.equal(state.winReason, 'ALL_SHIPS_SUNK');
});

test('ends game with SURRENDER when a player surrenders', () => {
  const battle = setupBattleState(true);
  const res = dispatch(battle, { type: 'SURRENDER', playerId: 'p2' });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.state.phase, 'GAME_OVER');
    assert.equal(res.state.winnerId, 'p1');
    assert.equal(res.state.winReason, 'SURRENDER');
    assert.equal(res.events.some((e) => e.type === 'GAME_OVER' && e.reason === 'SURRENDER'), true);
  }
});
