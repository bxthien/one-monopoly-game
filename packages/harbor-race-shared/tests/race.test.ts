import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CAPTURE_STYLES,
  DEFAULT_OPTIONS,
  DOCKS,
  FINISH,
  HARBORS,
  LIGHTHOUSE,
  PIERS,
  STARTS,
  TEAMS,
  TRACK,
  TRACK_KINDS,
  chooseBotMove,
  createRace,
  legalMoves,
  moveRace,
  progressCell,
  raceAwards,
  rollRace,
  shipCell,
  teamsForCount,
  trackIndex,
  type Cell,
  type RaceOptions,
  type RaceState,
} from '../src/index.js';

const captains = ['A', 'B', 'C', 'D'].map((id) => ({ id, name: `Captain ${id}` }));
const start = (options: Partial<RaceOptions> = {}, count = 2) => createRace(captains.slice(0, count), options);
const cellKey = (c: Cell) => `${c.row},${c.col}`;
const eventTypes = (s: RaceState) => s.events.map((e) => e.type);
const mover = (s: RaceState, slot = 0) => s.players[s.activeIndex].ships[slot].id;
const sail = (s: RaceState, dice: number[], slot = 0) => moveRace(rollRace(s, dice), mover(s, slot));
function setTile(state: RaceState, captain: number, slot: number, index: number) {
  const player = state.players[captain];
  player.ships[slot].progress = (index - STARTS[player.team] + TRACK.length) % TRACK.length;
}

describe('course and fleets', () => {
  it('connects all 52 unique ring spaces to all four private five-space approaches', () => {
    assert.equal(TRACK.length, 52);
    assert.equal(new Set(TRACK.map(cellKey)).size, 52);
    for (const team of TEAMS) {
      const route = Array.from({ length: FINISH + 1 }, (_, i) => progressCell(team, i));
      assert.deepEqual(route[0], TRACK[STARTS[team]]);
      assert.deepEqual(route.slice(52, 57), PIERS[team]);
      assert.deepEqual(route[FINISH], DOCKS[team]);
      assert.equal(HARBORS[team].length, 4);
      assert.equal(new Set([...HARBORS[team], ...route].map(cellKey)).size, 62);
      for (const [i, c] of route.entries()) {
        assert(c.row >= 0 && c.col >= 0 && c.row < 15 && c.col < 15);
        if (i) assert(Math.max(Math.abs(c.row - route[i - 1].row), Math.abs(c.col - route[i - 1].col)) === 1);
      }
      assert.equal(
        Math.abs(route[FINISH].row - LIGHTHOUSE.row) + Math.abs(route[FINISH].col - LIGHTHOUSE.col),
        1,
      );
    }
    assert.equal(TRACK_KINDS.filter((k) => k === 'gate').length, 4);
    assert.equal(TRACK_KINDS.filter((k) => k === 'safe').length, 4);
    assert.throws(() => progressCell('teal', 9.5));
    assert.throws(() => progressCell('teal', -1, 7));
  });
  it('creates independent Quick or Classic fleets, reserving requested colors and opposite two-player seats', () => {
    assert.deepEqual(teamsForCount(2), ['magenta', 'amber']);
    assert.equal(start({}, 4).players[3].ships.length, 4);
    const s = createRace(
      [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B', team: 'magenta', isBot: true },
      ],
      { mode: 'quick' },
    );
    assert.deepEqual(
      s.players.map((p) => p.team),
      ['amber', 'magenta'],
    );
    assert.equal(s.players[1].isBot, true);
    const teal = createRace([{ ...captains[0], team: 'teal' }, captains[1]]);
    assert.deepEqual(
      teal.players.map((player) => player.team),
      ['teal', 'navy'],
    );
    assert.equal(s.players[0].ships.length, 2);
    assert.deepEqual(shipCell('amber', s.players[0].ships[1]), HARBORS.amber[1]);
    assert.deepEqual(start().options, DEFAULT_OPTIONS);
    assert.throws(() => createRace([captains[0]]));
    assert.throws(() => createRace([captains[0], captains[0]]));
    assert.throws(() => createRace(captains.slice(0, 2).map((p) => ({ ...p, team: 'navy' }))));
    assert.throws(() => createRace(captains, { diceCount: 3 as 2 }));
  });
});
describe('roll, launch and docking', () => {
  it('passes when all ships are in port with no six, and rejects invalid commands without mutation', () => {
    const s = start();
    for (const dice of [[], [0], [7], [1.5], [NaN], [1, 2], new Array(1)])
      assert.throws(() => rollRace(s, dice));
    assert.throws(() => moveRace(s, mover(s)));
    const noMove = rollRace(s, [3]);
    assert.deepEqual(eventTypes(noMove), ['roll', 'pass']);
    assert.equal(noMove.activeIndex, 1);
    assert.equal(s.revision, 0);
    const rolled = rollRace(s, [6]);
    assert.throws(() => rollRace(rolled, [6]));
    assert.throws(() => moveRace(rolled, noMove.players[1].ships[0].id));
    const immutable = JSON.stringify(rolled);
    const launched = moveRace(rolled, mover(s));
    assert.equal(JSON.stringify(rolled), immutable);
    assert.equal(launched.players[0].ships[0].progress, 0);
    assert.deepEqual(eventTypes(launched), ['launch', 'bonus-roll']);
    assert.equal(launched.turn, 2);
  });
  it('uses both dice together, permits launch on either six, and forfeits only the third consecutive six-bearing roll', () => {
    let s = start({ diceCount: 2, mode: 'quick' });
    s = sail(s, [3, 6]);
    s = sail(s, [6, 6], 1);
    const prev = s.players[0].ships.map((ship) => ship.progress);
    s = rollRace(s, [1, 6]);
    assert.deepEqual(eventTypes(s), ['roll', 'three-sixes']);
    assert.deepEqual(
      s.players[0].ships.map((ship) => ship.progress),
      prev,
    );
    assert.equal(s.activeIndex, 1);
    assert.equal(s.consecutiveSixes, 0);
    setTile(s, 1, 0, 29);
    s = sail(s, [2, 2]);
    assert.equal(s.activeIndex, 0);
    assert.equal(s.players[1].ships[0].progress, 7);
    assert.equal(s.events[0].type, 'move');
  });
  it('requires an exact final roll, docks only the last step, and unlocks the won match only once', () => {
    const s = start({ mode: 'quick' });
    s.players[0].ships[0].progress = FINISH - 2;
    s.players[0].ships[1].progress = FINISH;
    assert.deepEqual(eventTypes(rollRace(s, [3])), ['roll', 'pass']);
    const done = sail(s, [2]);
    assert.equal(done.winnerId, 'A');
    assert.equal(done.phase, 'finished');
    assert.deepEqual(eventTypes(done), ['move', 'dock', 'win']);
    assert.equal(legalMoves(done).length, 0);
    assert.equal(chooseBotMove(done), null);
    assert.throws(() => rollRace(done, [2]));
    assert.throws(() => moveRace(done, mover(done)));
  });
  it('can finish one pip or any exact matching single die with a two-dice total that overshoots', () => {
    const s = start({ diceCount: 2, mode: 'quick' });
    s.players[0].ships[0].progress = FINISH - 1;
    s.players[0].ships[1].progress = FINISH;
    assert.deepEqual(eventTypes(rollRace(s, [2, 2])), ['roll', 'pass']);
    assert.equal(sail(s, [5, 1]).phase, 'finished');
    s.players[0].ships[0].progress = FINISH - 4;
    assert.equal(sail(s, [4, 3]).phase, 'finished');
    assert.equal(rollRace(s, [2, 3]).phase, 'roll');
  });
  it('bounces along the same private lane and does not mark an overshoot as docked', () => {
    const s = start({ finish: 'bounce' });
    s.players[0].ships[0].progress = FINISH - 2;
    const rolled = rollRace(s, [5]),
      m = legalMoves(rolled)[0];
    assert.deepEqual(
      m.path,
      [56, 57, 56, 55, 54].map((i) => progressCell('magenta', i)),
    );
    const n = moveRace(rolled, m.id);
    assert.equal(n.players[0].ships[0].progress, 54);
    assert(!eventTypes(n).includes('dock'));
  });
});
describe('traffic and terrain', () => {
  it('captures on a shared water square and carries the exact target and resolved style in its event', () => {
    const s = start();
    setTile(s, 0, 0, 12);
    setTile(s, 1, 0, 14);
    const rolled = rollRace(s, [2]);
    for (const style of [...CAPTURE_STYLES, 'random'] as const) {
      const n = moveRace(rolled, mover(s), style);
      const c = n.events.find((e) => e.type === 'capture');
      assert(c);
      assert.equal(c.targetPlayerId, 'B');
      assert.equal(c.targetShipId, s.players[1].ships[0].id);
      assert.deepEqual(c.cell, TRACK[14]);
      assert(CAPTURE_STYLES.includes(c.style));
      if (style !== 'random') assert.equal(c.style, style);
      assert.equal(n.players[1].ships[0].progress, -1);
      assert.equal(n.players[0].stats.knockouts, 1);
      assert.deepEqual(n, moveRace(rolled, mover(s), style));
    }
  });
  it('protects anchors and all launch gates even from other teams, but a rival blockade still stops passage', () => {
    for (const target of [6, 13]) {
      const s = start();
      setTile(s, 0, 0, target - 1);
      setTile(s, 1, 0, target);
      assert(!eventTypes(sail(s, [1])).includes('capture'));
      setTile(s, 1, 1, target);
      assert.equal(rollRace(s, [1]).phase, 'roll');
      assert.equal(rollRace(s, [2]).phase, 'roll');
    }
    const s = start();
    setTile(s, 1, 0, 0);
    setTile(s, 1, 1, 0);
    const stalled = rollRace(s, [6]);
    assert.deepEqual(eventTypes(stalled), ['roll', 'pass', 'bonus-roll']);
    assert.equal(stalled.activeIndex, 0);
    setTile(s, 1, 1, 1);
    assert(!eventTypes(sail(s, [6])).includes('capture'));
  });
  it('treats friendly stacks as passable and does not combine ships of different rivals into a blockade', () => {
    const s = start({}, 3);
    setTile(s, 0, 0, 1);
    setTile(s, 0, 1, 2);
    setTile(s, 0, 2, 2);
    for (const c of [1, 2]) setTile(s, c, 0, 4);
    const n = sail(s, [3]);
    assert.equal(n.players[0].stats.knockouts, 2);
    assert.equal(n.players[0].ships[0].progress, 4);
  });
  it('surges and retreats along paths, recording both effects at a corner and stopping early at a blockade', () => {
    const s = start();
    setTile(s, 0, 0, 2);
    let n = sail(s, [1]);
    assert.deepEqual(eventTypes(n), ['move', 'current']);
    assert.equal(n.players[0].ships[0].progress, 6);
    let e = n.events[1];
    assert(e.type === 'current');
    assert.deepEqual(e.path, TRACK.slice(4, 7));
    assert.equal(n.players[0].stats.currents, 1);
    setTile(s, 1, 0, 5);
    setTile(s, 1, 1, 5);
    n = sail(s, [1]);
    assert.equal(n.players[0].ships[0].progress, 4);
    setTile(s, 0, 0, 7);
    n = sail(s, [1]);
    assert.equal(n.players[0].ships[0].progress, 6);
    e = n.events[1];
    assert(e.type === 'whirlpool');
    assert.deepEqual(e.path, [TRACK[7], TRACK[6]]);
    assert.equal(n.players[0].stats.storms, 1);
  });
  it('a tailwind shield is acquired once, absorbs a capture, and leaves the protected ship on its square', () => {
    let s = start();
    setTile(s, 0, 0, 9);
    s = sail(s, [1]);
    assert.equal(s.players[0].ships[0].shield, true);
    assert(eventTypes(s).includes('shield'));
    // B approaches the buoy carrying A's ship.
    setTile(s, 1, 0, 9);
    const n = sail(s, [1]);
    assert.equal(n.players[0].ships[0].progress, 10);
    assert.equal(n.players[0].ships[0].shield, false);
    assert.equal(n.players[1].stats.knockouts, 0);
    assert.deepEqual(eventTypes(n), ['move', 'shield-break', 'shield']);
    assert.equal(n.players[1].ships[0].shield, true);
  });
});
describe('strategy and awards', () => {
  it('prioritizes victory, captures, tailwinds and previously exposed ships over ordinary sailing', () => {
    const s = start({ mode: 'quick' });
    setTile(s, 0, 0, 1);
    setTile(s, 0, 1, 13);
    setTile(s, 1, 0, 15);
    let rolled = rollRace(s, [2]);
    assert.equal(chooseBotMove(rolled)?.shipId, s.players[0].ships[1].id);
    s.players[0].ships[1].progress = FINISH - 2;
    rolled = rollRace(s, [2]);
    assert.equal(chooseBotMove(rolled)?.shipId, s.players[0].ships[1].id);
    s.players[0].ships[0].progress = 9;
    s.players[0].ships[1].progress = 10;
    rolled = rollRace(s, [1]);
    assert.equal(chooseBotMove(rolled)?.shipId, s.players[0].ships[0].id);
  });
  it('keeps all tied qualifying captains and does not award an unused category', () => {
    const s = start({}, 3);
    s.players[0].stats.knockouts = 2;
    s.players[2].stats.knockouts = 2;
    s.players[1].stats.currents = 3;
    assert.deepEqual(raceAwards(s), [
      { id: 'most-knockouts', score: 2, playerIds: ['A', 'C'] },
      { id: 'wave-rider', score: 3, playerIds: ['B'] },
      { id: 'storm-survivor', score: 0, playerIds: [] },
    ]);
  });
  it('replays complete seeded races of every fleet size, dice count and finish mode', () => {
    for (const mode of ['quick', 'classic'] as const)
      for (const diceCount of [1, 2] as const)
        for (const finish of ['exact', 'bounce'] as const) {
          const simulate = () => {
            let s = start({ mode, diceCount, finish }, mode === 'quick' ? 2 : 4),
              seed = 2701;
            const die = () => {
              seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
              return Math.floor((seed / 4294967296) * 6) + 1;
            };
            while (s.phase !== 'finished' && s.revision < 4500) {
              const old = s.revision;
              s =
                s.phase === 'roll'
                  ? rollRace(s, Array.from({ length: diceCount }, die))
                  : moveRace(s, chooseBotMove(s)!.id);
              assert.equal(s.revision, old + 1);
              assert(
                s.players.every((p) => p.ships.every((ship) => ship.progress >= -1 && ship.progress <= FINISH)),
              );
            }
            assert.equal(s.phase, 'finished', JSON.stringify(s.options));
            assert(s.players.find((p) => p.id === s.winnerId)?.ships.every((ship) => ship.progress === FINISH));
            return s;
          };
          assert.deepEqual(simulate(), simulate());
        }
  });
});
