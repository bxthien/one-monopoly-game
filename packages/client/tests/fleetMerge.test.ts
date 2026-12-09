import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUOY,
  currentBerth,
  mergeValue,
  move,
  newGame,
  restore,
  reverseMove,
  salvage,
  slide,
  status,
  type Direction,
  type Game,
  type Mode,
} from '../src/games/fleet-merge/engine.js';

function board(...rows: number[][]) {
  return [...rows.flat(), ...Array(16 - rows.flat().length).fill(0)];
}
function match(cells: number[], mode: Mode = 'classic', moves = 0): Game {
  const game = newGame(mode, 854);
  return { ...game, voyage: { ...game.voyage, cells, peak: Math.max(2, ...cells), moves } };
}
test('new voyages reproduce both initial draws, use distinct berths and obey the 90/10 threshold', () => {
  const values = new Map<number, number>();
  for (let seed = 1; seed <= 1000; seed++) {
    const game = newGame('classic', seed);
    assert.deepEqual(game, newGame('classic', seed));
    const occupied = game.voyage.cells.filter(Boolean);
    assert.equal(occupied.length, 2);
    for (const v of occupied) {
      assert.ok(v === 2 || v === 4);
      values.set(v, (values.get(v) ?? 0) + 1);
    }
  }
  assert.ok(values.get(4)! > 150 && values.get(4)! < 245);
});
test('each slide is ordered from its leading edge in all four directions', () => {
  const input = board([0, 2, 0, 2], [0, 2, 0, 0]);
  const expected: Record<Direction, number[]> = {
    left: board([4, 0, 0, 0], [2, 0, 0, 0]),
    right: board([0, 0, 0, 4], [0, 0, 0, 2]),
    up: board([0, 4, 0, 2]),
    down: board([0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 4, 0, 2]),
  };
  for (const d of Object.keys(expected) as Direction[]) {
    assert.deepEqual(slide(input, d).cells, expected[d]);
    assert.equal(slide(input, d).merges[0].points, 4);
  }
});
test('merges once per source and tracks independent destinations and animation origins', () => {
  const four = slide(board([2, 2, 2, 2]), 'left');
  assert.deepEqual(four.cells, board([4, 4, 0, 0]));
  assert.deepEqual(
    four.merges.map((m) => m.at),
    [0, 1],
  );
  assert.deepEqual(
    four.travel.map((t) => t.to),
    [0, 0, 1, 1],
  );
  assert.deepEqual(slide(board([2, 2, 4, 0]), 'left').cells, board([4, 4, 0, 0]));
  assert.deepEqual(slide(board([4, 4, 4, 0]), 'right').cells, board([0, 0, 4, 8]));
});
test('a blocked slide leaves score, PRNG, moves, history and spawn untouched', () => {
  const g = match(board([2, 4, 8, 0]));
  const saved = JSON.stringify(g);
  assert.equal(move(g, 'left'), null);
  assert.equal(JSON.stringify(g), saved);
  const r = move(g, 'down')!;
  assert.equal(r.game.voyage.moves, 1);
  assert.equal(r.game.voyage.cells.filter(Boolean).length, 4);
});
test('undo restores board, score and RNG exactly; three charges cannot be replenished by replay', () => {
  const first = match(board([2, 2, 0, 0], [4, 4, 0, 0]));
  let game = first;
  for (let remaining = 2; remaining >= 0; remaining--) {
    const r = move(game, 'left')!;
    assert.equal(r.game.voyage.score, 12);
    assert.equal(r.game.best, 12);
    const undone = salvage(r.game)!;
    assert.equal(undone.undos, remaining);
    assert.deepEqual(undone.voyage, first.voyage);
    assert.equal(undone.best, 12);
    assert.ok(undone.discovered.includes(8));
    assert.deepEqual(reverseMove(r.game, undone), { ...r.animation, reverse: true });
    assert.deepEqual(move(undone, 'left')!.game.voyage, r.game.voyage);
    game = undone;
  }
  assert.equal(salvage(move(game, 'left')!.game), null);
});
test('the 2048 modal blocks moves until endless; 4096 and higher remain playable', () => {
  const { game } = move(match(board([1024, 1024, 0, 0])), 'left')!;
  assert.equal(status(game), 'victory');
  assert.equal(move(game, 'down'), null);
  const g = match(board([2048, 2048, 4096, 0]));
  g.voyage.endless = true;
  const r = move(g, 'left')!.game;
  assert.equal(r.voyage.peak, 4096);
  assert.equal(status(r), 'active');
  assert.equal(move(r, 'left')!.game.voyage.peak, 8192);
});
test('full grid loses only when neither axis can merge, including compatible salvage buoys', () => {
  const full = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
  assert.equal(status(match(full)), 'over');
  const vertical = full.slice();
  vertical[0] = 4;
  assert.equal(status(match(vertical)), 'active');
  const wild = full.slice();
  wild[0] = BUOY;
  assert.equal(status(match(wild, 'surge')), 'active');
});
test('Surge doubles only a merge at the marked berth on the tenth move', () => {
  assert.equal(currentBerth('classic', 9), -1);
  assert.equal(currentBerth('surge', 8), -1);
  const target = currentBerth('surge', 9);
  assert.equal(target, 12);
  const g = match(board([2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [4, 4, 0, 0]), 'surge', 9);
  const r = move(g, 'left')!;
  assert.deepEqual(
    r.animation.merges.map((m) => m.points),
    [4, 16],
  );
  assert.equal(r.game.voyage.score, 20);
});
test('Surge replaces the 25th spawn with a buoy, can double a 128 in either order, and cannot merge two buoys', () => {
  const r = move(match(board([2, 2, 0, 0]), 'surge', 24), 'left')!;
  assert.equal(r.game.voyage.cells[r.animation.spawn], BUOY);
  assert.equal(mergeValue(BUOY, 128), 256);
  assert.equal(mergeValue(128, BUOY), 256);
  assert.equal(mergeValue(BUOY, 256), 0);
  assert.equal(mergeValue(BUOY, BUOY), 0);
  assert.deepEqual(slide(board([BUOY, 2, 4, 0]), 'left').cells, board([4, 4, 0, 0]));
});
test('save round trip preserves pending victory, undo history and permanent logbook across voyages', () => {
  const r = move(match(board([1024, 1024, 0, 0])), 'left')!.game;
  assert.deepEqual(restore(JSON.stringify(r)), r);
  assert.equal(restore('{'), null);
  assert.equal(restore(JSON.stringify({ ...r, undos: 9 })), null);
  assert.equal(restore(JSON.stringify({ ...r, voyage: { ...r.voyage, cells: [2] } })), null);
  const next = newGame('surge', 42, r);
  assert.equal(next.undos, 3);
  assert.equal(next.best, 2048);
  assert.ok(next.discovered.includes(2048));
  assert.deepEqual(next.history, []);
});
