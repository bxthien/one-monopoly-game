import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceTrip,
  chooseTrip,
  connects,
  firstTrip,
  nextRoutes,
  regionLevel,
  restoreJourney,
  stages,
  tripContract,
  tripReward,
  type Journey,
} from '../src/games/intermodal-dispatch/guided.js';
import {
  contracts,
  rates,
  regions,
} from '../src/games/intermodal-dispatch/network.js';
function finish(s: Journey) {
  for (const step of stages.slice(0, 3)) s = advanceTrip(s, step);
  return s;
}
test('first delivery waits for each action and pays once when the box returns', () => {
  const first = firstTrip(),
    loaded = advanceTrip(first, 'pickup');
  assert.equal(loaded.stage, 'haul');
  assert.equal(loaded.earnings, 0);
  assert.equal(advanceTrip(loaded, 'pickup'), loaded);
  assert.equal(chooseTrip(loaded, 'south'), loaded);
  assert.deepEqual(nextRoutes(loaded), []);
  const arrived = advanceTrip(loaded, 'haul');
  assert.equal(arrived.earnings, 0);
  assert.deepEqual(restoreJourney(JSON.stringify(arrived)), arrived);
  const done = advanceTrip(arrived, 'return');
  assert.equal(done.earnings, tripContract(first).freight);
  assert.equal(done.completed, 1);
  assert.equal(advanceTrip(done, 'return'), done);
});
test('next trip can earn the advertised return bonus and unlock offers in all four regions', () => {
  let s = finish(firstTrip());
  const first = tripContract(s);
  const offers = nextRoutes(s);
  assert.equal(offers.length, 2);
  assert.notEqual(offers[0].id, offers[1].id);
  assert.ok(connects(first, offers[0]));
  const second = chooseTrip(s, offers[0].id);
  assert.equal(second.linked, true);
  assert.equal(tripReward(second), offers[0].freight + rates.reuseBonus);
  for (let i = 2; i <= 8; i++) {
    s = finish(i === 2 ? second : chooseTrip(s, nextRoutes(s)[1].id));
    assert.equal(s.completed, i);
    assert.equal(nextRoutes(s).length, 2);
    assert.ok(
      nextRoutes(s).every((c) => regions.indexOf(c.region) <= regionLevel(i)),
    );
    if (rates.unlockAt.includes(i))
      assert.ok(
        nextRoutes(s).some((c) => c.region === regions[regionLevel(i)]),
      );
  }
});
test('each available branch continues and old desk saves cannot be loaded as guided games', () => {
  for (const c of contracts) {
    const s: Journey = {
      ...firstTrip(),
      contract: c.id,
      completed: 10,
      stage: 'delivered',
    };
    const choices = nextRoutes(s);
    assert.equal(new Set(choices.map((c) => c.id)).size, 2);
    assert.ok(choices.every((o) => o.id !== c.id));
    assert.equal(chooseTrip(s, 'absent'), s);
  }
  for (const raw of [
    null,
    'null',
    '{',
    '{"version":1,"orders":[]}',
    JSON.stringify({ ...firstTrip(), contract: 'missing' }),
  ])
    assert.deepEqual(restoreJourney(raw), firstTrip());
});
