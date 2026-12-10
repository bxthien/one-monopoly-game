import test from 'node:test';
import assert from 'node:assert/strict';
import {
  colors,
  defaultRules,
  createDeck,
  dealGame,
  getPlayableCardIds,
  applyMove,
  project,
  botMove,
  computeStandings,
  type CardKind,
  type CardColor,
  type ManifestState,
} from '../src/index.js';
const card = (kind: CardKind, color: CardColor | null = 'magenta', copy = 0) =>
  createDeck().filter((c) => c.kind === kind && c.color === color)[copy];
function fixture(n = 2): ManifestState {
  const s = dealGame(n, defaultRules, 8);
  s.pending = 0;
  s.openingWild = false;
  s.turn = 0;
  s.direction = 1;
  s.color = 'magenta';
  s.discard = [card(3)];
  s.hands = Array.from({ length: n }, (_, i) => [
    card(5, colors[i]),
    card(9, colors[i]),
  ]);
  return s;
}
test('108 distinct cards, colors and frequencies; deterministic seven-card deal', () => {
  const deck = createDeck();
  assert.equal(new Set(deck.map((c) => c.id)).size, 108);
  for (const c of colors) {
    assert.equal(deck.filter((x) => x.color === c).length, 25);
    assert.equal(deck.filter((x) => x.color === c && x.kind === 0).length, 1);
  }
  for (let seed = 0; seed < 30; seed++) {
    const s = dealGame(6, defaultRules, seed);
    assert(s.hands.every((h) => h.length === 7));
    assert.notEqual(s.discard[0].kind, 'four');
    assert.equal(s.stock.length, 65);
    assert.deepEqual(s, dealGame(6, defaultRules, seed));
  }
});
test('heads-up Reverse plays like Skip; ONE before playing prevents a catch', () => {
  let s = fixture();
  s.hands[0][0] = card('reverse');
  s = applyMove(s, 0, { type: 'one' });
  s = applyMove(s, 0, { type: 'play', card: card('reverse').id });
  assert.equal(s.turn, 0);
  assert.equal(s.direction, -1);
  assert.equal(s.vulnerable, null);
  assert.throws(() => applyMove(s, 1, { type: 'catch' }));
});
test('stack only matching penalties; catch before next action; final penalty precedes scoring', () => {
  let s = fixture(3);
  s.hands[0][0] = card('two');
  s.hands[1][0] = card('two', 'amber');
  s = applyMove(s, 0, { type: 'play', card: card('two').id });
  assert.equal(s.vulnerable, 0);
  s = applyMove(s, 2, { type: 'catch' });
  assert.equal(s.hands[0].length, 3);
  assert.deepEqual(getPlayableCardIds(s, 1), [card('two', 'amber').id]);
  s = applyMove(s, 1, { type: 'play', card: card('two', 'amber').id });
  assert.equal(s.pending, 4);
  s = applyMove(s, 2, { type: 'draw' });
  assert.equal(s.hands[2].length, 6);
  assert.equal(s.turn, 0);
  assert.equal(s.vulnerable, null);
  s = fixture();
  s.hands[0] = [card('two')];
  s = applyMove(s, 0, { type: 'play', card: card('two').id });
  assert.equal(s.phase, 'finished');
  assert.equal(s.hands[1].length, 4);
});
test('wild challenge checks previous color and redacts the bluff', () => {
  for (const bluff of [true, false]) {
    let s = fixture();
    s.rules = { ...s.rules, stacking: false };
    s.hands[0] = [card('four', null), card(1, bluff ? 'magenta' : 'amber')];
    s = applyMove(s, 0, {
      type: 'play',
      card: s.hands[0][0].id,
      color: 'teal',
    });
    const v = project(s, 1);
    assert(v.canChallenge);
    for (const key of ['seed', 'stock', 'discard', 'challenged', 'hands'])
      assert(!(key in v));
    assert.deepEqual(v.hand, s.hands[1]);
    s = applyMove(s, 1, { type: 'challenge' });
    assert.equal(s.turn, bluff ? 1 : 0);
    assert.equal(s.hands[bluff ? 0 : 1].length, bluff ? 5 : 8);
  }
});
test('recycle discards, chaos draws, play-drawn-only and pass', () => {
  let s = fixture();
  s.hands[0] = [card(5, 'teal')];
  s.stock = [];
  s.discard = [card(7), card(3)];
  s = applyMove(s, 0, { type: 'draw' });
  assert.equal(s.discard.length, 1);
  assert.deepEqual(getPlayableCardIds(s, 0), [card(7).id]);
  s = applyMove(s, 0, { type: 'pass' });
  assert.equal(s.turn, 1);
  s = fixture();
  s.hands[0] = [card(5, 'teal')];
  s.rules = { ...s.rules, chaos: true };
  s.stock = [card(4), card(1, 'amber'), card(2, 'cobalt')];
  s = applyMove(s, 0, { type: 'draw' });
  assert.equal(s.event.amount, 3);
  assert.equal(s.drawn, card(4).id);
});
test('jump in requires exact color and symbol; seven trades; zero rotates', () => {
  let s = fixture(3);
  s.rules = { ...s.rules, jump: true, sevenZero: true };
  s.hands[1][0] = card(3, 'magenta', 1);
  assert.deepEqual(getPlayableCardIds(s, 1), [s.hands[1][0].id]);
  s = applyMove(s, 1, { type: 'play', card: s.hands[1][0].id });
  assert.equal(s.turn, 2);
  s.hands[2] = [card(7), card(1)];
  const other = s.hands[0].slice();
  assert.throws(() =>
    applyMove(s, 2, { type: 'play', card: card(7).id, target: 2 }),
  );
  s = applyMove(s, 2, { type: 'play', card: card(7).id, target: 0 });
  assert.deepEqual(s.hands[2], other);
  s.hands[0] = [card(0), card(8)];
  s = applyMove(s, 0, { type: 'play', card: card(0).id });
  assert.deepEqual(s.hands[1], [card(8)]);
});
test('race carries scores, ends at 200; bots conserve the deck through 60 matches', () => {
  let r = fixture();
  r.rules = { ...r.rules, race: true };
  r.hands[0] = [card(3)];
  r.scores[0] = 195;
  r = applyMove(r, 0, { type: 'play', card: card(3).id });
  assert.equal(r.phase, 'finished');
  assert.equal(computeStandings(r)[0], 0);
  for (let seed = 1; seed <= 60; seed++) {
    let s = dealGame(
        2 + (seed % 5),
        {
          ...defaultRules,
          stacking: !!(seed % 2),
          sevenZero: !!(seed % 3),
          chaos: seed % 7 === 0,
        },
        seed,
      ),
      n = 0;
    while (s.phase === 'play') {
      assert(++n < 1800);
      s = applyMove(
        s,
        s.turn,
        botMove(s, s.turn, 'admiral', () => 0.71),
      );
      const all = [...s.hands.flat(), ...s.stock, ...s.discard];
      assert.equal(all.length, 108);
      assert.equal(new Set(all.map((c) => c.id)).size, 108);
    }
    assert.equal(s.hands[s.winner!].length, 0);
  }
});

test('opening Reroute lets the first captain choose, and the shot clock releases a stalled turn', () => {
  let s = fixture();
  s.openingWild = true;
  s.discard = [card('wild', null)];
  assert.deepEqual(getPlayableCardIds(s, 0), []);
  assert.throws(() => applyMove(s, 1, { type: 'lane', color: 'teal' }));
  s = applyMove(s, 0, { type: 'lane', color: 'magenta' });
  assert.equal(s.turn, 0);
  assert.equal(s.color, 'magenta');
  assert.throws(() => applyMove(s, 0, { type: 'draw' }));
  s = applyMove(s, 0, { type: 'timeout' });
  assert.equal(s.turn, 1);
  assert.equal(s.hands[0].length, 3);
});

test('a race round pays remaining hands and redeals without losing the cumulative score', () => {
  let s = fixture();
  s.rules = { ...s.rules, race: true };
  s.hands = [
    [card(3)],
    [card('wild', null), card('two', 'teal'), card(9, 'amber')],
  ];
  s = applyMove(s, 0, { type: 'play', card: s.hands[0][0].id });
  assert.equal(s.phase, 'round');
  assert.equal(s.scores[0], 79);
  const next = dealGame(2, s.rules, 19, s);
  assert.equal(next.round, 2);
  assert.deepEqual(next.scores, [79, 0]);
  assert(next.hands.every((h) => h.length === 7));
});
