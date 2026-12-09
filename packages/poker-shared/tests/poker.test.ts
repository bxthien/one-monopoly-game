import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deck,
  categories,
  evaluate,
  equity,
  createTable,
  startHand,
  getLegalActions,
  applyAction,
  advanceStreet,
  computeSidePots,
  resolveShowdown,
  sanitizeStateForSeat,
  botAction,
  personalities,
  type Card,
  type Suit,
} from '../src/index.js';
const cards = (s: string): Card[] =>
  s.split(' ').map((x) => ({
    rank: '23456789TJQKA'.indexOf(x[0]) + 2,
    suit: x[1] as Suit,
  }));
function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}
const table = (n: number) =>
  createTable(
    Array.from({ length: n }, (_, i) => ({
      name: String(i),
      bot: personalities[i % 5],
    })),
  );
test('all ten hand ranks return the best five original indices', () => {
  const samples = [
    'As 9d 8c 4h 2s',
    'Ad Ah 3c 7d 4s',
    'As Ac 5h 5s 2d',
    'As Ah Ac 7s 6d',
    'As 2h 3s 4h 5d',
    '2h 4h 5h Th Kh',
    'As Ac Ah 3s 3d',
    'Ks Kd Kc Kh Ad',
    '5d 6d 7d 8d 9d',
    'Th Jh Qh Kh Ah',
  ];
  samples.forEach((v, j) => {
    const h = evaluate(cards(v));
    assert.equal(h.category, categories[j]);
    assert.equal(new Set(h.indices).size, 5);
  });
  const h = evaluate(cards('2s Ts 7d Js Qs Ks As'));
  assert.deepEqual(h.indices, [6, 5, 4, 3, 1]);
  assert(
    evaluate(cards('6d 5h 4s 3c 2s')).strength >
      evaluate(cards(samples[4])).strength,
  );
  assert(
    evaluate(cards('Ks Kd Kh Kc 2s 2c Ah')).strength >
      evaluate(cards('Ks Kd Kh Kc 3s 3c Qh')).strength,
  );
});
test('exact river tie, turn outs and bounded preflop sampling', () => {
  const h = [cards('As Ad'), cards('Ks Kd')];
  assert.deepEqual(equity(h, cards('Tc Jc Qc Kc Ac')), [
    { win: 0, tie: 1 },
    { win: 0, tie: 1 },
  ]);
  assert.equal(equity(h, cards('2s 3h 7d 9c'))[1].win, 2 / 44);
  assert(equity(h, [], seeded(1), 50)[0].win > 0.5);
});
test('heads up position, private cards and short all-in does not reopen betting', () => {
  let s = startHand(table(2));
  assert.equal(s.dealer, s.sb);
  assert.equal(s.actor, s.sb);
  const v = sanitizeStateForSeat(s, 0);
  assert.equal(v.seats[1].holeCards, null);
  assert(!('deck' in v));
  s = applyAction(s, s.actor, { type: 'call' });
  s = applyAction(s, s.actor, { type: 'check' });
  assert.equal(s.phase, 'flop');
  assert.equal(s.actor, s.bb);
  let t = table(3);
  t.seats[2].chips = 70;
  t = startHand(t);
  t = applyAction(t, t.actor, { type: 'raise', to: 60 });
  t = applyAction(t, t.actor, { type: 'call' });
  t = applyAction(t, t.actor, { type: 'allin' });
  assert.equal(t.lastFullRaiseSize, 40);
  assert.equal(getLegalActions(t, t.actor).canRaise, false);
  assert.throws(() => applyAction(t, t.actor, { type: 'raise', to: 110 }));
});
test('side pots with three and four contributors, folded dead money, split-pot odd chip', () => {
  const s = table(4);
  [10, 20, 40, 40].forEach((v, i) => (s.seats[i].total = v));
  s.seats[1].folded = true;
  assert.deepEqual(computeSidePots(s), [
    { amount: 40, eligible: [0, 2, 3] },
    { amount: 30, eligible: [2, 3] },
    { amount: 40, eligible: [2, 3] },
  ]);
  s.seats.pop();
  s.seats.forEach((p) => {
    p.chips = 0;
    p.total = 1;
  });
  s.board = cards('Tc Jc Qc Kc Ac');
  s.dealer = 0;
  assert.deepEqual(resolveShowdown(s).payouts, [1, 0, 2]);
});
test('100 seeded six-player bot hands finish and conserve every chip', () => {
  const rng = seeded(1024);
  let s = table(6),
    total = 15000;
  for (let n = 0; n < 100; n++) {
    if (s.seats.filter((p) => p.chips).length < 2) s = table(6);
    s = startHand(s, (n) => Math.floor(rng() * n));
    let turns = 0;
    while (s.phase !== 'showdown') {
      assert(++turns < 140);
      assert.equal(
        s.seats.reduce((v, p) => v + p.chips + p.total, 0),
        total,
      );
      assert(s.seats.every((p) => p.chips >= 0));
      s = s.allInRunout
        ? advanceStreet(s)
        : applyAction(s, s.actor, botAction(s, rng));
    }
    assert.equal(
      s.seats.reduce((v, p) => v + p.chips, 0),
      total,
    );
    assert(
      new Set(
        [...s.board, ...s.seats.flatMap((p) => p.holeCards)].map(
          (c) => c.rank + c.suit,
        ),
      ).size ===
        s.board.length + s.seats.flatMap((p) => p.holeCards).length,
    );
  }
  assert.equal(deck().length, 52);
});

test('short blind cannot create a phantom pot or expose the folded hand', () => {
  const original = table(2);
  original.seats[1].chips = 4;
  let state = startHand(original);
  assert(state.allInRunout);
  assert.deepEqual(
    state.seats.map((p) => p.total),
    [4, 4],
  );
  while (state.allInRunout) state = advanceStreet(state);
  assert.equal(
    state.payouts.reduce((sum, n) => sum + n, 0),
    8,
  );
  assert.equal(
    state.seats.reduce((sum, p) => sum + p.chips, 0),
    2504,
  );

  const pre = startHand(table(2));
  const folded = applyAction(pre, pre.actor, { type: 'fold' });
  assert.equal(sanitizeStateForSeat(folded, 0).seats[1].holeCards, null);
  assert.equal(sanitizeStateForSeat(folded, 1).seats[0].holeCards, null);
});
