import assert from 'node:assert/strict';
import test from 'node:test';
import {
  act,
  available,
  dispatch,
  inventory,
  level,
  newDesk,
  quote,
  reuseCandidates,
  tick,
  type Desk,
  type BookingOrder,
} from '../src/games/intermodal-dispatch/engine.js';
import {
  contracts,
  depots,
  edge,
  rates,
  regions,
  routeEdges,
  type Contract,
} from '../src/games/intermodal-dispatch/network.js';
import { resolveAppRoute } from '../src/routes.js';
function start(s = newDesk(), b = s.orders[0]) {
  return dispatch(s, b.id, { pickup: b.pickup, drop: b.drop, route: b.route });
}
function advance(
  s: Desk,
  id: number,
  until: (s: Desk, b: BookingOrder) => boolean,
  auto = false,
) {
  for (let sec = 0; sec < 1500; sec++) {
    const b = s.orders.find((o) => o.id === id)!;
    if (until(s, b)) return { s, sec };
    if (auto && available(s, b, 'lift')) s = act(s, id, 'lift');
    if (auto && available(s, b, 'return')) s = act(s, id, 'return');
    s = tick(s, 1);
  }
  throw Error('Timed out for ' + id);
}
function runTemplate(c: Contract, route: number) {
  const s = newDesk(),
    b = s.orders[0];
  Object.assign(b, {
    contract: c.id,
    route,
    pickup: depots(c.origin)[0].id,
    drop: depots(c.destination)[0].id,
    deadline: 1e8,
    freight: c.freight,
  });
  return advance(start(s), b.id, (_, o) => o.status === 'closed', true);
}
test('all configured contracts have connected truck and linehaul legs in both directions', () => {
  assert.equal(resolveAppRoute('/intermodal-dispatch/', '').kind, 'game');
  for (const c of contracts) {
    for (const [i, path] of c.routes.entries()) {
      for (const origin of depots(c.origin)) {
        for (const drop of depots(c.destination)) {
          const legs = routeEdges([
            origin.id,
            c.origin,
            ...path,
            c.destination,
            drop.id,
          ]);
          assert.equal(legs[0].mode, 'Truck');
          assert.equal(legs.at(-1)!.mode, 'Truck');
          for (const e of legs) assert.ok(edge(e.target, e.origin).minutes > 0);
          const q = quote(c, i, origin.id, drop.id, 0);
          assert.ok(q.close > q.eta);
          assert.ok(q.cost < c.freight);
        }
      }
    }
  }
});
test('reserve one actual box, attach it to truck, yard and carrier, pay only after empty return', () => {
  const idle = newDesk();
  assert.equal(tick(idle, 10), idle);
  const initial = idle.orders[0],
    startStock = inventory(idle, initial.pickup, initial.spec);
  let s = start(idle);
  const b = s.orders[0],
    id = b.id,
    box = b.unit;
  assert.equal(start(s, b), s);
  assert.equal(inventory(s, b.pickup, b.spec), startStock - 1);
  assert.equal(s.units.find((u) => u.id === box)!.parent.kind, 'Vehicle');
  s = advance(s, id, (s, o) => available(s, o, 'lift')).s;
  assert.equal(s.units.find((u) => u.id === box)!.parent.kind, 'YardSlot');
  s = act(s, id, 'lift');
  s = advance(s, id, (_, o) => o.work === 'loaded').s;
  assert.equal(s.units.find((u) => u.id === box)!.parent.kind, 'Vehicle');
  s = advance(s, id, (s, o) => available(s, o, 'return')).s;
  assert.equal(s.orders[0].paid, 0);
  const prior = inventory(s, b.drop, b.spec);
  s = act(s, id, 'return');
  s = advance(s, id, (_, o) => o.status === 'closed').s;
  const done = s.orders[0];
  assert.equal(s.completed, 1);
  assert.equal(inventory(s, b.drop, b.spec), prior + 1);
  assert.ok(done.paid > done.freight);
  assert.ok(
    Math.abs(s.funds - (idle.funds + done.paid - done.fees - done.cost)) <
      0.001,
  );
  assert.equal(Object.keys(s.vehicles).length, 0);
});
test('a missed cut-off slows the clock, incurs fees and can be rescued with a charter', () => {
  let s = start();
  const id = s.orders[0].id;
  s = advance(s, id, (s, b) => available(s, b, 'lift')).s;
  s.speed = 3;
  s = advance(s, id, (_, o) => o.warned).s;
  assert.equal(s.speed, 1);
  s = advance(s, id, (_, o) => o.rolled === 1).s;
  const next = s.orders[0].departure,
    original = s.funds;
  s = act(s, id, 'charter');
  assert.equal(original - s.funds, rates.charter);
  assert.ok(s.orders[0].departure < next);
  assert.equal(act(s, id, 'charter'), s);
  const rep = s.rep;
  s = act(s, id, 'reassure');
  assert.equal(s.rep, rep - rates.reassureRep);
  assert.equal(act(s, id, 'reassure'), s);
  s = advance(s, id, (_, o) => o.status === 'closed', true).s;
  assert.ok(s.orders[0].logs.some((l) => l.key === 'charter'));
  assert.ok(s.orders[0].fees > 0);
});
test('a cancelled booking must be recovered, destuffed and returned at operator cost', () => {
  const idle = newDesk();
  let s = start(idle);
  const id = s.orders[0].id;
  s = advance(s, id, (_, o) => o.status === 'recovery').s;
  assert.equal(s.completed, 0);
  assert.ok(s.orders[0].fees > 0);
  assert.equal(s.orders[0].paid, 0);
  const cancelledFunds = s.funds;
  s = advance(s, id, (_, o) => o.status === 'cancelled').s;
  const b = s.orders[0],
    u = s.units.find((u) => u.id === b.unit)!;
  assert.ok(s.funds < cancelledFunds);
  assert.equal(u.owner, null);
  assert.equal(u.loaded, false);
  assert.equal(u.node, b.pickup);
  assert.equal(inventory(s, u.node, b.spec), inventory(idle, u.node, b.spec));
  assert.equal(s.completed, 0);
});
test('a matched export takes the same empty and pays the import plus the reuse bonus once', () => {
  let s = start();
  s = advance(s, 1, (s, o) => available(s, o, 'return'), true).s;
  const old = s.orders[0],
    box = old.unit,
    match = s.orders.find(
      (o) =>
        o.status === 'offer' &&
        reuseCandidates(s, o).some((x) => x.id === old.id),
    )!;
  assert.ok(match);
  const prior = inventory(s, match.pickup, match.spec),
    plan = {
      pickup: match.pickup,
      drop: match.drop,
      route: match.route,
      reuse: old.id,
    };
  s = dispatch(s, match.id, plan);
  assert.equal(s.completed, 1);
  assert.equal(
    s.orders[0].paid,
    old.freight * (1 + rates.tipRate) + rates.reuseBonus,
  );
  assert.equal(inventory(s, match.pickup, match.spec), prior);
  assert.equal(s.units.find((u) => u.id === box)!.owner, match.id);
  assert.equal(s.orders.find((o) => o.id === match.id)!.phase, 'STUFFING');
  assert.equal(dispatch(s, match.id, plan), s);
});
test('orders queued for the same crane never lift simultaneously', () => {
  let s = start();
  s = start(s, s.orders.find((o) => o.id === 2)!);
  let simultaneous = false,
    finished = false;
  for (let i = 0; i < 250; i++) {
    for (const b of s.orders.filter((o) => o.id <= 2)) {
      if (available(s, b, 'lift')) s = act(s, b.id, 'lift');
      if (available(s, b, 'return')) s = act(s, b.id, 'return');
    }
    s = tick(s, 1);
    const lifting = s.orders.filter(
      (b) =>
        b.work === 'lifting' &&
        b.phase === 'IN_YARD_WAITING' &&
        s.units.find((u) => u.id === b.unit)?.node === 'GB',
    );
    simultaneous ||= lifting.length > 1;
    if (s.completed === 2) {
      finished = true;
      break;
    }
  }
  assert.equal(simultaneous, false);
  assert.equal(finished, true);
  assert.equal(level(s), 1);
  assert.ok(
    s.orders.some(
      (b) =>
        b.status === 'offer' &&
        contracts.find((c) => c.id === b.contract)?.region === 'CN',
    ),
  );
});
test('territories unlock at 2, 4 and 6 settled bookings', () => {
  let s = newDesk();
  for (let i = 1; i <= 6; i++) {
    const b =
      s.orders.find(
        (o) =>
          o.status === 'offer' &&
          inventory(s, o.pickup, o.spec) > 0 &&
          o.deadline >
            quote(
              contracts.find((c) => c.id === o.contract)!,
              o.route,
              o.pickup,
              o.drop,
              s.now,
            ).eta,
      ) ??
      s.orders.find(
        (o) => o.status === 'offer' && inventory(s, o.pickup, o.spec) > 0,
      )!;
    assert.ok(b);
    s = start(s, b);
    s = advance(s, b.id, (_, o) => o.status === 'closed', true).s;
    assert.equal(level(s), Math.floor(i / 2));
    if (i % 2 === 0)
      assert.ok(
        s.orders.some(
          (o) =>
            o.status === 'offer' &&
            contracts.find((c) => c.id === o.contract)?.region ===
              regions[i / 2],
        ),
      );
  }
});
test('representative on-time bookings play at the requested 1× pacing', () => {
  for (const [key, min, max] of [
    ['central', 90, 120],
    ['south', 150, 210],
    ['feeder', 210, 270],
    ['eur', 270, 360],
    ['pacific', 270, 360],
    ['atlantic', 270, 360],
  ] as const) {
    const result = runTemplate(contracts.find((c) => c.id === key)!, 0);
    assert.ok(result.sec >= min && result.sec <= max, key + ': ' + result.sec);
  }
});
test('holding a delivered empty starts detention after its free period', () => {
  let s = advance(start(), 1, (s, o) => available(s, o, 'return'), true).s;
  const free = s.orders[0].fees;
  s = tick(s, Math.floor(rates.freeReturn / rates.operatingRate) - 1);
  assert.equal(s.orders[0].fees, free);
  s = tick(s, 5);
  assert.ok(s.orders[0].fees > free);
  assert.equal(s.orders[0].paid, 0);
});
