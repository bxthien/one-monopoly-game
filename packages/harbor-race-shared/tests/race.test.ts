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
  hasAllShipsDocked,
  isShipSettled,
  legalMoves,
  moveRace,
  progressCell,
  raceAwards,
  rollRace,
  shipCell,
  teamsForCount,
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
  it('connects all 52 unique ring spaces to all four private 6-slot finish piers (slots 1..6)', () => {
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

  it('creates Classic or Quick fleets with default 1-or-6 launch, knockout bonus, and optional board events', () => {
    assert.deepEqual(teamsForCount(2), ['magenta', 'amber']);
    assert.equal(start({}, 4).players[3].ships.length, 4);
    assert.deepEqual(start().options, DEFAULT_OPTIONS);
    assert.equal(DEFAULT_OPTIONS.launchRule, 'one-six');
    assert.equal(DEFAULT_OPTIONS.boardEvents, false);
    assert.equal(DEFAULT_OPTIONS.knockoutBonus, true);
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
    assert.equal(s.players[0].ships.length, 2);
    assert.deepEqual(shipCell('amber', s.players[0].ships[1]), HARBORS.amber[1]);
    assert.throws(() => createRace([captains[0]]));
    assert.throws(() => createRace([captains[0], captains[0]]));
    assert.throws(() => createRace(captains, { diceCount: 3 as 2 }));
  });
});

describe('roll, 1-or-6 launch, and 6-5-4-3 unique pier docking', () => {
  it('launches on BOTH 1 and 6 by default (and only 6 when launchRule is six)', () => {
    const s = start();
    assert.deepEqual(eventTypes(rollRace(s, [3])), ['roll', 'pass']);

    // Roll 1 -> launches ship 0 and grants bonus roll
    const launchedOnOne = sail(s, [1], 0);
    assert.equal(launchedOnOne.players[0].ships[0].progress, 0);
    assert.deepEqual(eventTypes(launchedOnOne), ['launch', 'bonus-roll']);
    assert.equal(launchedOnOne.activeIndex, 0);

    // Cannot launch ship 1 onto the same occupied gate (progress 0)
    const blockedGate = rollRace(launchedOnOne, [6]);
    assert.deepEqual(
      legalMoves(blockedGate).map((m) => m.shipId),
      [launchedOnOne.players[0].ships[0].id],
    );

    // Six-only mode does NOT launch on 1
    const sixOnly = start({ launchRule: 'six' });
    assert.deepEqual(eventTypes(rollRace(sixOnly, [1])), ['roll', 'pass']);
    const launchedOnSix = sail(sixOnly, [6], 0);
    assert.equal(launchedOnSix.players[0].ships[0].progress, 0);
  });

  it('forfeits turn on third consecutive bonus roll', () => {
    let s = start({ mode: 'quick' });
    s = sail(s, [1], 0); // 1st bonus
    s = sail(s, [6], 0); // 2nd bonus -> moves ship 0 to 6
    const prev = s.players[0].ships.map((ship) => ship.progress);
    s = rollRace(s, [1]); // 3rd consecutive bonus -> forfeited!
    assert.deepEqual(eventTypes(s), ['roll', 'three-sixes']);
    assert.deepEqual(
      s.players[0].ships.map((ship) => ship.progress),
      prev,
    );
    assert.equal(s.activeIndex, 1);
  });

  it('enforces 1-ship-per-slot docking in slots 6, 5, 4, 3 for 4-ship Classic mode', () => {
    const s = start({ mode: 'classic' });
    // Place 3 ships already in top 3 slots: 6 (57), 5 (56), 4 (55)
    s.players[0].ships[0].progress = 57;
    s.players[0].ships[1].progress = 56;
    s.players[0].ships[2].progress = 55;
    s.players[0].ships[3].progress = 52; // slot 1

    assert.equal(isShipSettled(s.players[0].ships, s.players[0].ships[0]), true);
    assert.equal(isShipSettled(s.players[0].ships, s.players[0].ships[1]), true);
    assert.equal(isShipSettled(s.players[0].ships, s.players[0].ships[2]), true);
    assert.equal(isShipSettled(s.players[0].ships, s.players[0].ships[3]), false);

    // Rolling 3 would hit occupied slot 4 (55) -> illegal!
    assert.deepEqual(eventTypes(rollRace(s, [3])), ['roll', 'pass']);
    // Rolling 4 would jump over slot 4 (55) -> illegal!
    assert.deepEqual(eventTypes(rollRace(s, [4])), ['roll', 'pass']);

    // Rolling 2 lands cleanly into slot 3 (54) -> ALL 4 ships occupy {6, 5, 4, 3} -> VICTORY!
    const done = sail(s, [2], 3);
    assert.equal(done.winnerId, 'A');
    assert.equal(done.phase, 'finished');
    assert.equal(hasAllShipsDocked(done.players[0].ships), true);
    assert.deepEqual(eventTypes(done), ['move', 'dock', 'win']);
  });

  it('does not lock a ship at slot 5 while slot 6 is still empty', () => {
    const s = start({ mode: 'quick' });
    s.players[0].ships[0].progress = 56; // slot 5
    s.players[0].ships[1].progress = 54; // slot 3
    assert.equal(isShipSettled(s.players[0].ships, s.players[0].ships[0]), false);
    // Ship 0 can roll 1 to move from slot 5 -> slot 6!
    const moved = sail(s, [1], 0);
    assert.equal(moved.players[0].ships[0].progress, 57);
    assert.equal(isShipSettled(moved.players[0].ships, moved.players[0].ships[0]), true);
    // Ship 1 still cannot jump over nothing, rolls 2 to enter slot 5 (56) -> wins Quick mode!
    const won = sail(moved, [2], 1);
    assert.equal(won.winnerId, 'A');
    assert.equal(won.phase, 'finished');
  });
});

describe('strict blocking, captures, and optional maritime events', () => {
  it('blocks passing through BOTH rival and allied ships, but allows exact landing capture on rivals', () => {
    const s = start();
    setTile(s, 0, 0, 10);
    setTile(s, 1, 0, 12); // Rival blocking 2 steps ahead

    // Rolling 3 tries to jump OVER rival at 12 -> BLOCKED!
    assert.deepEqual(eventTypes(rollRace(s, [3])), ['roll', 'pass']);

    // Rolling 2 lands EXACTLY on rival at 12 -> CAPTURE + knockout bonus roll!
    const rolled = rollRace(s, [2]);
    const move = legalMoves(rolled)[0];
    assert.equal(move.willCapture, true);
    for (const style of [...CAPTURE_STYLES, 'random'] as const) {
      const n = moveRace(rolled, move.id, style);
      const c = n.events.find((e) => e.type === 'capture');
      assert(c);
      assert.equal(c.targetPlayerId, 'B');
      assert.equal(n.players[1].ships[0].progress, -1);
      assert.equal(n.players[0].stats.knockouts, 1);
      assert.equal(n.activeIndex, 0, 'knockout grants bonus roll');
      assert(eventTypes(n).includes('bonus-roll'));
    }

    // Allied ship blocking 2 steps ahead ALSO prevents jumping over AND landing on it!
    const allyTest = start();
    setTile(allyTest, 0, 0, 10);
    setTile(allyTest, 0, 1, 12);
    const rolled3 = rollRace(allyTest, [3]);
    assert.deepEqual(
      legalMoves(rolled3).map((m) => m.shipId),
      [allyTest.players[0].ships[1].id],
      'ship 0 cannot jump over ally ship 1',
    );
    const rolled2 = rollRace(allyTest, [2]);
    assert.deepEqual(
      legalMoves(rolled2).map((m) => m.shipId),
      [allyTest.players[0].ships[1].id],
      'ship 0 cannot land on ally ship 1',
    );
  });

  it('captures a rival sitting on your launch gate when launching', () => {
    const s = start();
    setTile(s, 1, 0, 0); // Rival sitting on Magenta's gate (track index 0)
    const launched = sail(s, [6], 0);
    assert.equal(launched.players[0].ships[0].progress, 0);
    assert.equal(launched.players[1].ships[0].progress, -1);
    assert(eventTypes(launched).includes('capture'));
  });

  it('activates current (+3), whirlpool (-2), and safe anchorage protection only when boardEvents is enabled', () => {
    // Classic (boardEvents: false): tile 3 (current) does NOT surge, tile 6 (safe) does NOT protect
    const classic = start({ boardEvents: false });
    setTile(classic, 0, 0, 2);
    const noSurge = sail(classic, [1], 0);
    assert.equal(noSurge.players[0].ships[0].progress, 3);
    assert(!eventTypes(noSurge).includes('current'));

    const classicSafe = start({ boardEvents: false });
    setTile(classicSafe, 0, 0, 4);
    setTile(classicSafe, 1, 0, 6);
    const captured = sail(classicSafe, [2], 0);
    assert.equal(captured.players[1].ships[0].progress, -1);

    // Events mode (boardEvents: true): current surges +3, whirlpool retreats -2, safe star protects
    const events = start({ boardEvents: true });
    setTile(events, 0, 0, 2);
    const surged = sail(events, [1], 0);
    assert.equal(surged.players[0].ships[0].progress, 6);
    assert(eventTypes(surged).includes('current'));

    const eventsWhirl = start({ boardEvents: true });
    setTile(eventsWhirl, 0, 0, 7);
    const pulled = sail(eventsWhirl, [1], 0);
    assert.equal(pulled.players[0].ships[0].progress, 6);
    assert(eventTypes(pulled).includes('whirlpool'));

    const eventsSafe = start({ boardEvents: true });
    setTile(eventsSafe, 0, 0, 4);
    setTile(eventsSafe, 1, 0, 6);
    assert.deepEqual(eventTypes(rollRace(eventsSafe, [2])), ['roll', 'pass']);
  });
});

describe('strategy, awards, and full seeded simulations', () => {
  it('replays complete seeded races across Classic/Quick, 1/2 dice, Exact/Bounce, and Events on/off', () => {
    for (const mode of ['quick', 'classic'] as const) {
      for (const diceCount of [1, 2] as const) {
        for (const finish of ['exact', 'bounce'] as const) {
          for (const boardEvents of [false, true]) {
            const simulate = () => {
              let s = start({ mode, diceCount, finish, boardEvents }, mode === 'quick' ? 2 : 4);
              let seed = 2701;
              const die = () => {
                seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
                return Math.floor((seed / 4294967296) * 6) + 1;
              };
              while (s.phase !== 'finished' && s.revision < 5500) {
                const old = s.revision;
                s =
                  s.phase === 'roll'
                    ? rollRace(s, Array.from({ length: diceCount }, die))
                    : moveRace(s, chooseBotMove(s)!.id);
                assert.equal(s.revision, old + 1);
                assert(
                  s.players.every((p) =>
                    p.ships.every((ship) => ship.progress >= -1 && ship.progress <= FINISH),
                  ),
                );
              }
              assert.equal(s.phase, 'finished', JSON.stringify(s.options));
              const winner = s.players.find((p) => p.id === s.winnerId)!;
              assert.equal(hasAllShipsDocked(winner.ships), true);
              return s;
            };
            assert.deepEqual(simulate(), simulate());
          }
        }
      }
    }
  });

  it('computes awards accurately', () => {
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
});
