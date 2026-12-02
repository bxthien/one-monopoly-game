import assert from 'node:assert/strict';
import test from 'node:test';
import { BOARD_SIDES, OneMonopolyEngine } from '../src/index.js';

function createClassicState(enableMonopolyWin) {
  const players = [
    { id: 'p1', name: 'Alice', token: 'ONE_APUS' },
    { id: 'p2', name: 'Bob', token: 'ONE_MAGENTA' },
  ];
  const state = OneMonopolyEngine.createGame(
    'TEST-MONO',
    players,
    'classic',
    enableMonopolyWin === undefined ? undefined : { enableMonopolyWin },
  );
  state.gameStarted = true;
  return state;
}

test('Monopoly win does NOT trigger when enableMonopolyWin is false or omitted', () => {
  for (const setting of [false, undefined]) {
    const state = createClassicState(setting);
    // Give p1 4 of 5 tiles on Side 1 ([1, 3, 4, 5, 7])
    for (const id of [1, 3, 4, 5]) state.properties[id].ownerId = 'p1';
    state.players[0].position = 7;
    state.phase = 'AWAITING_BUY_DECISION';

    const res = OneMonopolyEngine.dispatch(state, { type: 'BUY_PROPERTY' });
    assert.equal(res.state.properties[7].ownerId, 'p1');
    assert.equal(res.state.winnerId, null);
    assert.equal(res.events.some((e) => e.type === 'GAME_OVER'), false);
  }
});

test('Full Board Side win triggers immediately on owning all ownable tiles of 1 side', () => {
  const state = createClassicState(true);
  const side1 = BOARD_SIDES[0]; // [1, 3, 4, 5, 7]
  // Own 4 of 5 tiles on Side 1; buy the 5th (tile 7)
  for (const id of side1.tileIds.slice(0, -1)) {
    state.properties[id].ownerId = 'p1';
  }
  state.players[0].position = side1.tileIds[side1.tileIds.length - 1];
  state.phase = 'AWAITING_BUY_DECISION';

  const res = OneMonopolyEngine.dispatch(state, { type: 'BUY_PROPERTY' });
  assert.equal(res.state.winnerId, 'p1');
  assert.equal(res.state.winReason?.type, 'MONOPOLY_LINE');
  assert.equal(res.state.winReason?.sideIndex, 1);
  const gameOver = res.events.find((e) => e.type === 'GAME_OVER');
  assert.ok(gameOver);
  assert.equal(gameOver.winnerId, 'p1');
  assert.equal(gameOver.reason?.type, 'MONOPOLY_LINE');
});

test('2 complete color sets do NOT trigger win; 3rd complete color set triggers MONOPOLY_TRIPLE_COLOR', () => {
  const state = createClassicState(true);
  // INTRA_ASIA [1, 3] + NORTH_EUROPE [14, 15] + half of GLOBAL_HUB [30]
  for (const id of [1, 3, 14, 15, 30]) {
    state.properties[id].ownerId = 'p1';
  }
  // Check 2 color sets does not win on an unrelated action (END_TURN)
  state.phase = 'END_OF_TURN';
  const mid = OneMonopolyEngine.dispatch(state, { type: 'END_TURN' });
  assert.equal(mid.state.winnerId, null);

  // Now p1 buys tile 31 to complete GLOBAL_HUB (3rd color set)
  state.players[0].position = 31;
  state.phase = 'AWAITING_BUY_DECISION';
  const win = OneMonopolyEngine.dispatch(state, { type: 'BUY_PROPERTY' });
  assert.equal(win.state.winnerId, 'p1');
  assert.equal(win.state.winReason?.type, 'MONOPOLY_TRIPLE_COLOR');
  assert.deepEqual(
    [...win.state.winReason.groups].sort(),
    ['GLOBAL_HUB', 'INTRA_ASIA', 'NORTH_EUROPE'],
  );
  assert.ok(win.events.some((e) => e.type === 'GAME_OVER' && e.winnerId === 'p1'));
});

test('Monopoly win triggers when completing 3rd color set via accepted Trade Offer', () => {
  const state = createClassicState(true);
  // p2 owns INTRA_ASIA [1, 3], NORTH_EUROPE [14, 15], and tile 30; p1 owns tile 31
  for (const id of [1, 3, 14, 15, 30]) state.properties[id].ownerId = 'p2';
  state.properties[31].ownerId = 'p1';
  state.phase = 'WAIT_FOR_ROLL';

  const offerRes = OneMonopolyEngine.dispatch(
    state,
    { type: 'OFFER_TRADE', tileId: 31, sellerId: 'p1', price: 400 },
    'p2',
  );
  const offerId = offerRes.state.tradeOffers?.[0]?.id;
  assert.ok(offerId);

  const acceptRes = OneMonopolyEngine.dispatch(
    offerRes.state,
    { type: 'RESPOND_TRADE', offerId, accept: true },
    'p1',
  );
  assert.equal(acceptRes.state.winnerId, 'p2');
  assert.equal(acceptRes.state.winReason?.type, 'MONOPOLY_TRIPLE_COLOR');
});
