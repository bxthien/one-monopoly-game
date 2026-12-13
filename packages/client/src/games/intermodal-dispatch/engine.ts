import {
  rates as R,
  contracts,
  places,
  depots,
  edge,
  routeEdges,
  shortest,
  regions,
  type Contract,
  type Edge,
  type Mode,
} from './network.js';
export const specs = [
  '20FT_DRY',
  '40FT_HC',
  '40FT_REEFER',
  '20FT_HEAVY',
] as const;
export type Spec = (typeof specs)[number];
export type Phase =
  | 'EMPTY_AT_DEPOT'
  | 'MOVING_TO_STUFF'
  | 'STUFFING'
  | 'MOVING_TO_TERMINAL'
  | 'IN_YARD_WAITING'
  | 'CUSTOMS_CHECK'
  | 'ON_TRANSIT_LINEHAUL'
  | 'AT_DEST_TERMINAL'
  | 'DELIVERING_TO_CONSIGNEE'
  | 'RETURNING_EMPTY'
  | 'COMPLETED'
  | 'CANCELLED_RECOVERY';
export interface ContainerUnit {
  id: string;
  spec: Spec;
  node: string;
  phase: Phase;
  owner: number | null;
  parent: { kind: 'Vehicle' | 'YardSlot' | 'Facility'; id: string };
  loaded: boolean;
  reused: boolean;
}
export interface Vehicle {
  id: string;
  mode: Mode;
  from: string;
  to: string;
  start: number;
  end: number;
}
export type Status = 'offer' | 'active' | 'recovery' | 'closed' | 'cancelled';
export type Message =
  | 'congestion'
  | 'received'
  | 'accepted'
  | 'sealed'
  | 'inYard'
  | 'customs'
  | 'loaded'
  | 'departed'
  | 'delivered'
  | 'returned'
  | 'anxious'
  | 'frustrated'
  | 'furious'
  | 'critical'
  | 'rolled'
  | 'cutoff'
  | 'cancelled'
  | 'recovered'
  | 'priority'
  | 'charter'
  | 'calmed'
  | 'reused'
  | 'detention'
  | 'demurrage'
  | 'queued';
export interface BookingOrder {
  id: number;
  contract: string;
  spec: Spec;
  status: Status;
  phase: Phase;
  customer: string;
  unit: string | null;
  pickup: string;
  drop: string;
  route: number;
  leg: number;
  emotion: number;
  deadline: number;
  freight: number;
  cost: number;
  fees: number;
  paid: number;
  start: number;
  end: number;
  at: number;
  cutoff: number;
  departure: number;
  yardAt: number;
  released: number | null;
  work: 'idle' | 'queue' | 'lifting' | 'loaded';
  priority: boolean;
  charteredRoll: number;
  calm: number;
  rolled: number;
  warned: boolean;
  bands: number[];
  logs: { time: number; key: Message }[];
  destuff: boolean;
  recoveryPath: string[];
}
export interface Desk {
  version: 1;
  now: number;
  speed: number;
  funds: number;
  rep: number;
  completed: number;
  serial: number;
  orders: BookingOrder[];
  units: ContainerUnit[];
  vehicles: Record<string, Vehicle>;
  alert: { key: Message; id: number; time: number } | null;
}
export const contractOf = (b: BookingOrder) =>
  contracts.find((c) => c.id === b.contract)!;
export const level = (s: Desk) =>
  R.unlockAt.filter((n) => s.completed >= n).length - 1;
export const inventory = (s: Desk, id: string, spec: Spec) =>
  s.units.filter((u) => u.node === id && u.owner === null && u.spec === spec)
    .length;
export const pathOf = (b: BookingOrder) => {
  const c = contractOf(b);
  return [b.pickup, c.origin, ...c.routes[b.route], c.destination, b.drop];
};
export const money = (n: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
export function stamp(minutes: number) {
  return new Date(Date.UTC(2026, 0, 5, 8) + minutes * 60000)
    .toISOString()
    .slice(5, 16)
    .replace('T', ' · ');
}
function customs(e: Edge) {
  return (
    (places[e.origin].region !== places[e.target].region ? R.customs : 0) +
    (places[e.origin].kind === 'BorderGate' ? R.gauge : 0)
  );
}
function departureTime(arrival: number, e: Edge, transfer: boolean) {
  const clock = transfer ? R.transferHeadway : R.headway;
  const ready =
    arrival +
    (transfer ? R.transferYard : R.yard) +
    customs(e) +
    (transfer ? R.transferCrane : R.crane);
  return Math.ceil((ready + R.gateLead + 35) / clock) * clock;
}
function gateDelay(e: Edge, start: number) {
  const minute = (start + 480) % 1440;
  return places[e.target].kind === 'Seaport' &&
    e.mode === 'Truck' &&
    minute >= R.gatePeakStart &&
    minute < R.gatePeakEnd
    ? R.gateQueue
    : 0;
}
function terminalETA(t: number, e: Edge, index: number, last: boolean) {
  return (
    departureTime(t, e, index > 0) +
    e.minutes +
    (last ? R.unload : R.transferUnload)
  );
}
export function quote(
  c: Contract,
  route: number,
  pickup: string,
  drop: string,
  now: number,
  direct = false,
) {
  const path = c.routes[route],
    first = edge(c.origin, path[0]),
    last = edge(path.at(-1)!, c.destination),
    back = edge(c.destination, drop);
  const empty = direct ? null : edge(pickup, c.origin);
  const gateStart = now + (empty?.minutes ?? 0) + R.stuff;
  let eta = gateStart + first.minutes + gateDelay(first, gateStart);
  for (const [i, e] of routeEdges(path).entries())
    eta = terminalETA(eta, e, i, i === path.length - 2);
  return {
    eta: eta + last.minutes + R.destuff,
    close: eta + last.minutes + R.destuff + back.minutes,
    cost:
      (empty?.cost ?? 0) +
      first.cost +
      last.cost +
      back.cost +
      routeEdges(path).reduce((n, e) => n + e.cost, 0),
  };
}
function offer(s: Desk, c: Contract, required?: Spec) {
  const id = ++s.serial;
  const spec =
    required ??
    (c.cargo === 'Produce'
      ? '40FT_REEFER'
      : c.cargo === 'Machinery'
        ? '20FT_HEAVY'
        : c.cargo === 'Textiles'
          ? '20FT_DRY'
          : '40FT_HC');
  const pickup = depots(c.origin)[0].id,
    drop = depots(c.destination)[0].id;
  // Quote the deadline from the time the customer submits the request.
  const estimates = c.routes.map(
    (_, i) => quote(c, i, pickup, drop, s.now).eta,
  );
  const promised =
    id % 3 === 0 ? Math.min(...estimates) : Math.max(...estimates);
  const b: BookingOrder = {
    id,
    contract: c.id,
    spec,
    status: 'offer',
    phase: 'EMPTY_AT_DEPOT',
    customer: [
      'Lotus Trading',
      'Kite Logistics',
      'Meridian Foods',
      'Atlas Industries',
    ][(id - 1) % 4],
    unit: null,
    pickup,
    drop,
    route: 0,
    leg: 0,
    emotion: 100,
    deadline: promised + Math.max(R.deadlineBuffer, (promised - s.now) * 0.35),
    freight: c.freight,
    cost: 0,
    fees: 0,
    paid: 0,
    start: s.now,
    end: 0,
    at: s.now,
    cutoff: 0,
    departure: 0,
    yardAt: 0,
    released: null,
    work: 'idle',
    priority: false,
    charteredRoll: 0,
    calm: 0,
    rolled: 0,
    warned: false,
    bands: [],
    logs: [{ time: s.now, key: 'received' }],
    destuff: false,
    recoveryPath: [],
  };
  s.orders.push(b);
}
function replenish(s: Desk, unlocked = false) {
  const pool = contracts.filter((c) => regions.indexOf(c.region) <= level(s)),
    offers = () => s.orders.filter((b) => b.status === 'offer');
  if (unlocked) {
    offer(s, pool.find((c) => c.region === regions[level(s)])!);
  }
  while (offers().length < 3) {
    const candidates = pool.filter(
      (c) => !offers().some((b) => b.contract === c.id),
    );
    offer(s, candidates[s.serial % candidates.length] ?? pool[0]);
  }
}
export function newDesk(): Desk {
  const s: Desk = {
    version: 1,
    now: 0,
    speed: 0,
    funds: R.openingFunds,
    rep: R.openingRep,
    completed: 0,
    serial: 0,
    orders: [],
    units: [],
    vehicles: {},
    alert: null,
  };
  for (const n of Object.values(places).filter((n) => n.kind === 'Depot'))
    for (const spec of specs)
      for (let i = 1; i <= R.inventoryPerType; i++)
        s.units.push({
          id: n.id + '-' + spec + '-' + i,
          spec,
          node: n.id,
          phase: 'EMPTY_AT_DEPOT',
          owner: null,
          parent: { kind: 'Facility', id: n.id },
          loaded: false,
          reused: false,
        });
  for (const c of contracts.slice(0, 3)) offer(s, c);
  return s;
}
function log(s: Desk, b: BookingOrder, key: Message, alarm = false) {
  b.logs.push({ time: s.now, key });
  if (b.logs.length > 18) b.logs.shift();
  if (alarm) {
    s.alert = { key, id: b.id, time: s.now };
    if (s.speed > 1) s.speed = 1;
  }
}
const unit = (s: Desk, b: BookingOrder) =>
  s.units.find((u) => u.id === b.unit)!;
function spend(s: Desk, b: BookingOrder, n: number) {
  s.funds -= n;
  b.cost += n;
}
function phase(s: Desk, b: BookingOrder, p: Phase, minutes = 0) {
  b.phase = p;
  b.at = s.now;
  b.end = s.now + minutes;
  unit(s, b).phase = p;
}
function travel(s: Desk, b: BookingOrder, p: Phase, e: Edge) {
  const delay = gateDelay(e, s.now);
  if (delay) log(s, b, 'congestion');
  phase(s, b, p, e.minutes + delay);
  const u = unit(s, b);
  const id = b.id + '/' + e.mode;
  s.vehicles[id] = {
    id,
    from: e.origin,
    to: e.target,
    mode: e.mode,
    start: s.now,
    end: b.end,
  };
  u.parent = { kind: 'Vehicle', id };
  u.node = e.origin;
  spend(s, b, e.cost);
}
function arrive(s: Desk, b: BookingOrder) {
  const u = unit(s, b);
  if (u.parent.kind === 'Vehicle') {
    const v = s.vehicles[u.parent.id];
    u.node = v.to;
    delete s.vehicles[v.id];
  }
  u.parent = { kind: 'Facility', id: u.node };
}
function yard(s: Desk, b: BookingOrder) {
  const u = unit(s, b),
    p = contractOf(b).routes[b.route],
    e = edge(p[b.leg], p[b.leg + 1]);
  phase(s, b, 'IN_YARD_WAITING', b.leg ? R.transferYard : R.yard);
  b.work = 'idle';
  b.yardAt = s.now;
  b.rolled = 0;
  b.charteredRoll = 0;
  b.priority = false;
  b.warned = false;
  b.departure = departureTime(s.now, e, b.leg > 0);
  b.cutoff = b.departure - R.gateLead;
  u.parent = { kind: 'YardSlot', id: u.node + '/' + u.id };
  log(s, b, 'inYard');
}
function settle(s: Desk, b: BookingOrder, reuse = false) {
  const prev = level(s),
    u = unit(s, b);
  b.status = 'closed';
  b.phase = 'COMPLETED';
  b.paid =
    b.freight *
      (1 +
        (b.emotion >= 80 && b.released !== null && b.released <= b.deadline
          ? R.tipRate
          : 0)) +
    (reuse ? R.reuseBonus : 0);
  s.funds += b.paid;
  s.rep = Math.min(100, s.rep + (b.emotion >= 80 ? 5 : 2));
  s.completed++;
  u.owner = null;
  u.phase = 'EMPTY_AT_DEPOT';
  u.reused = reuse;
  log(s, b, reuse ? 'reused' : 'returned');
  replenish(s, level(s) > prev);
}
export function reuseCandidates(s: Desk, b: BookingOrder) {
  return s.orders.filter(
    (o) =>
      o.status === 'active' &&
      o.phase === 'RETURNING_EMPTY' &&
      o.released !== null &&
      unit(s, o).parent.kind === 'Facility' &&
      o.spec === b.spec &&
      contractOf(o).destination === contractOf(b).origin,
  );
}
export interface Plan {
  route: number;
  pickup: string;
  drop: string;
  reuse?: number;
}
export function dispatch(state: Desk, id: number, plan: Plan): Desk {
  const s = structuredClone(state),
    b = s.orders.find((b) => b.id === id);
  if (!b || b.status !== 'offer' || b.deadline <= s.now) return state;
  const c = contractOf(b);
  if (
    !c.routes[plan.route] ||
    !depots(c.origin).some((n) => n.id === plan.pickup) ||
    !depots(c.destination).some((n) => n.id === plan.drop)
  )
    return state;
  const previous =
    plan.reuse !== undefined
      ? reuseCandidates(s, b).find((x) => x.id === plan.reuse)
      : undefined;
  if (plan.reuse !== undefined && !previous) return state;
  const u = previous
    ? unit(s, previous)
    : s.units.find(
        (u) => u.owner === null && u.node === plan.pickup && u.spec === b.spec,
      );
  if (!u) return state;
  if (previous) settle(s, previous, true);
  Object.assign(b, {
    status: 'active',
    pickup: plan.pickup,
    drop: plan.drop,
    route: plan.route,
    unit: u.id,
    start: s.now,
  });
  u.owner = b.id;
  log(s, b, 'accepted');
  if (previous) {
    phase(s, b, 'STUFFING', R.stuff);
    log(s, b, 'reused');
  } else travel(s, b, 'MOVING_TO_STUFF', edge(b.pickup, c.origin));
  replenish(s);
  if (!s.speed) s.speed = 1;
  return s;
}
export type Action = 'lift' | 'express' | 'reassure' | 'charter' | 'return';
export function available(s: Desk, b: BookingOrder, a: Action) {
  if (b.status !== 'active') return false;
  const inYard = ['IN_YARD_WAITING', 'CUSTOMS_CHECK'].includes(b.phase);
  switch (a) {
    case 'lift':
      return inYard && b.work === 'idle';
    case 'express':
      return (
        inYard && !b.priority && b.work !== 'loaded' && s.funds >= R.express
      );
    case 'reassure':
      return b.calm <= s.now && b.emotion < 100 && s.rep >= R.reassureRep;
    case 'charter':
      return (
        inYard &&
        b.rolled > (b.charteredRoll ?? 0) &&
        b.departure - s.now > R.expressCrane + 35 &&
        b.work !== 'loaded' &&
        s.funds >= R.charter
      );
    case 'return':
      return (
        b.phase === 'RETURNING_EMPTY' && unit(s, b).parent.kind === 'Facility'
      );
  }
}
export function act(state: Desk, id: number, a: Action, drop?: string): Desk {
  const s = structuredClone(state),
    b = s.orders.find((o) => o.id === id);
  if (!b || !available(s, b, a)) return state;
  if (a === 'reassure') {
    s.rep -= R.reassureRep;
    b.calm = s.now + R.reassureMinutes;
    b.emotion = Math.min(100, b.emotion + 12);
    log(s, b, 'calmed');
  }
  if (a === 'lift') {
    b.work = 'queue';
    log(s, b, 'queued');
  }
  if (a === 'express' || a === 'charter') {
    spend(s, b, a === 'express' ? R.express : R.charter);
    b.priority = true;
    if (b.work === 'idle') b.work = 'queue';
    if (b.work === 'lifting') b.end = Math.min(b.end, s.now + R.expressCrane);
    if (a === 'charter') {
      b.charteredRoll = b.rolled;
      const p = contractOf(b).routes[b.route];
      const ready =
        b.phase === 'CUSTOMS_CHECK'
          ? Math.max(0, b.end - s.now)
          : Math.max(0, b.end - s.now) +
            (b.at === b.yardAt ? customs(edge(p[b.leg], p[b.leg + 1])) : 0);
      b.cutoff = s.now + ready + R.expressCrane + 20;
      b.departure = b.cutoff + 15;
      b.warned = false;
    }
    log(s, b, a === 'express' ? 'priority' : 'charter');
  }
  if (a === 'return') {
    const c = contractOf(b);
    if (drop && !depots(c.destination).some((n) => n.id === drop)) return state;
    b.drop = drop ?? b.drop;
    travel(s, b, 'RETURNING_EMPTY', edge(c.destination, b.drop));
  }
  return s;
}
function recover(s: Desk, b: BookingOrder) {
  const u = unit(s, b),
    c = contractOf(b);
  b.status = 'recovery';
  s.rep = Math.max(0, s.rep - 6);
  spend(s, b, R.recoveryCost);
  b.work = 'idle';
  log(s, b, 'cancelled', true);
  let current = u.parent.kind === 'Vehicle' ? s.vehicles[u.parent.id] : null;
  if (current && current.start > s.now) {
    delete s.vehicles[current.id];
    current = null;
    u.parent = { kind: 'Facility', id: u.node };
  }
  b.recoveryPath = shortest(current?.to ?? u.node, c.origin).slice(1);
  b.destuff = false;
  phase(
    s,
    b,
    'CANCELLED_RECOVERY',
    current ? Math.max(0, current.end - s.now) : 0,
  );
}
function operate(s: Desk, b: BookingOrder) {
  const u = unit(s, b),
    c = contractOf(b),
    p = c.routes[b.route];
  if (b.status === 'recovery') {
    if (s.now < b.end) return;
    arrive(s, b);
    if (b.recoveryPath.length) {
      travel(s, b, 'CANCELLED_RECOVERY', edge(u.node, b.recoveryPath.shift()!));
      return;
    }
    if (u.loaded && !b.destuff) {
      b.destuff = true;
      phase(s, b, 'CANCELLED_RECOVERY', R.destuff);
      return;
    }
    u.loaded = false;
    if (u.node !== b.pickup) {
      travel(s, b, 'CANCELLED_RECOVERY', edge(u.node, b.pickup));
      return;
    }
    u.phase = 'EMPTY_AT_DEPOT';
    u.owner = null;
    b.status = 'cancelled';
    log(s, b, 'recovered');
    return;
  }
  if (b.phase === 'IN_YARD_WAITING' || b.phase === 'CUSTOMS_CHECK') {
    if (!b.warned && b.work !== 'loaded' && s.now >= b.cutoff - R.gateWarning) {
      b.warned = true;
      log(s, b, 'cutoff', true);
    }
    const finishedOnTime = b.work === 'lifting' && b.end <= b.cutoff;
    if (b.work !== 'loaded' && !finishedOnTime && s.now > b.cutoff) {
      b.rolled++;
      const interval = b.leg ? R.transferHeadway : R.headway;
      b.cutoff += interval;
      b.departure += interval;
      b.warned = false;
      b.emotion = Math.max(0, b.emotion - R.rollLoss);
      log(s, b, 'rolled', true);
    }
  }
  if (s.now < b.end) return;
  switch (b.phase) {
    case 'MOVING_TO_STUFF':
      arrive(s, b);
      phase(s, b, 'STUFFING', R.stuff);
      break;
    case 'STUFFING':
      u.loaded = true;
      log(s, b, 'sealed');
      travel(s, b, 'MOVING_TO_TERMINAL', edge(c.origin, p[0]));
      break;
    case 'MOVING_TO_TERMINAL':
      arrive(s, b);
      yard(s, b);
      break;
    case 'CUSTOMS_CHECK':
      phase(s, b, 'IN_YARD_WAITING');
      break;
    case 'IN_YARD_WAITING': {
      const e = edge(p[b.leg], p[b.leg + 1]);
      if (b.work === 'loaded') {
        if (s.now >= b.departure) {
          travel(s, b, 'ON_TRANSIT_LINEHAUL', e);
          log(s, b, 'departed');
        }
        break;
      }
      if (b.work === 'lifting') {
        b.work = 'loaded';
        const carrier = b.id + '/' + e.mode;
        s.vehicles[carrier] = {
          id: carrier,
          from: e.origin,
          to: e.target,
          mode: e.mode,
          start: b.departure,
          end: b.departure + e.minutes,
        };
        u.parent = { kind: 'Vehicle', id: carrier };
        log(s, b, 'loaded');
        break;
      }
      if (b.at === b.yardAt && customs(e)) {
        phase(s, b, 'CUSTOMS_CHECK', customs(e));
        log(s, b, 'customs');
        break;
      }
      if (b.work === 'queue') {
        const here = s.orders.filter(
          (o) =>
            o.status === 'active' &&
            o.phase === 'IN_YARD_WAITING' &&
            unit(s, o).node === u.node,
        );
        if (here.some((o) => o.work === 'lifting')) break;
        const first = here
          .filter((o) => o.work === 'queue' && o.end <= s.now)
          .sort(
            (a, b) =>
              Number(b.priority) - Number(a.priority) ||
              a.cutoff - b.cutoff ||
              a.id - b.id,
          )[0];
        if (first !== b) break;
        b.work = 'lifting';
        b.end =
          s.now +
          (b.priority ? R.expressCrane : b.leg ? R.transferCrane : R.crane);
      }
      break;
    }
    case 'ON_TRANSIT_LINEHAUL':
      arrive(s, b);
      b.leg++;
      phase(
        s,
        b,
        'AT_DEST_TERMINAL',
        b.leg === p.length - 1 ? R.unload : R.transferUnload,
      );
      u.parent = { kind: 'YardSlot', id: u.node + '/' + u.id };
      break;
    case 'AT_DEST_TERMINAL':
      if (b.leg < p.length - 1) yard(s, b);
      else {
        b.destuff = false;
        travel(s, b, 'DELIVERING_TO_CONSIGNEE', edge(u.node, c.destination));
      }
      break;
    case 'DELIVERING_TO_CONSIGNEE':
      if (!b.destuff) {
        arrive(s, b);
        b.destuff = true;
        phase(s, b, 'DELIVERING_TO_CONSIGNEE', R.destuff);
      } else {
        u.loaded = false;
        b.released = s.now;
        phase(s, b, 'RETURNING_EMPTY');
        log(s, b, 'delivered');
        const backhaul = contracts.find(
          (next) =>
            next.origin === c.destination &&
            regions.indexOf(next.region) <= level(s) &&
            next.cargo === c.cargo,
        );
        if (
          backhaul &&
          !s.orders.some(
            (o) =>
              o.status === 'offer' &&
              contractOf(o).origin === c.destination &&
              o.spec === b.spec,
          )
        )
          offer(s, backhaul, b.spec);
      }
      break;
    case 'RETURNING_EMPTY':
      if (u.parent.kind === 'Vehicle') {
        arrive(s, b);
        settle(s, b);
      }
      break;
  }
}
function activeRate(s: Desk, b: BookingOrder) {
  if (!b.unit) return R.operatingRate;
  const parent = unit(s, b).parent,
    v = parent.kind === 'Vehicle' ? s.vehicles[parent.id] : null;
  return v && !(b.phase === 'IN_YARD_WAITING' && b.work === 'loaded')
    ? edge(v.from, v.to).rate
    : R.operatingRate;
}
function billing(s: Desk, b: BookingOrder, dt: number) {
  const yard = [
    'IN_YARD_WAITING',
    'CUSTOMS_CHECK',
    'AT_DEST_TERMINAL',
  ].includes(b.phase);
  const yardStart = b.phase === 'AT_DEST_TERMINAL' ? b.at : b.yardAt;
  const fee = (key: 'demurrage' | 'detention', since: number, rate: number) => {
    const span = Math.min(dt, Math.max(0, s.now - since));
    if (!span) return;
    if (!b.logs.some((l) => l.key === key)) log(s, b, key);
    const n = (span * rate) / 60;
    b.fees += n;
    s.funds -= n;
  };
  if (yard && unit(s, b).parent.kind === 'YardSlot')
    fee(
      'demurrage',
      yardStart + R.freeYard,
      R.demPerHour *
        (places[unit(s, b).node].region === 'US' ? R.usFeeFactor : 1),
    );
  if (b.released !== null)
    fee('detention', b.released + R.freeReturn, R.detPerHour);
  if (s.now > b.calm) {
    const idle =
      (yard && b.work === 'idle' && s.now - yardStart > R.yard + R.crane) ||
      (b.released !== null && s.now - b.released > R.freeReturn);
    b.emotion = Math.max(
      0,
      b.emotion -
        (dt / 60) *
          ((idle ? R.impatiencePerHour : 0) +
            (s.now > b.deadline && b.released === null ? R.overduePerHour : 0)),
    );
  }
  if (b.emotion < 40) {
    const n = (R.frustratedPerHour * dt) / 60;
    b.fees += n;
    s.funds -= n;
  }
  for (const [threshold, key] of [
    [80, 'anxious'],
    [40, 'frustrated'],
    [20, 'critical'],
    [15, 'furious'],
  ] as const) {
    if (b.emotion < threshold && !b.bands.includes(threshold)) {
      b.bands.push(threshold);
      log(s, b, key, threshold === 20);
    }
  }
  if (b.emotion <= 0) recover(s, b);
}
export function tick(state: Desk, seconds: number): Desk {
  if (!state.speed || seconds <= 0) return state;
  const s = structuredClone(state);
  let left = seconds;
  while (left > 1e-7) {
    const live = s.orders.filter(
      (b) => b.status === 'active' || b.status === 'recovery',
    );
    const rate = live.length
      ? Math.min(...live.map((b) => activeRate(s, b)))
      : R.operatingRate;
    const dt = Math.min(5, left * rate * s.speed);
    left -= dt / (rate * s.speed);
    s.now += dt;
    for (const b of live) {
      if (b.status === 'active') billing(s, b, dt);
      operate(s, b);
    }
    if (s.orders.some((b) => b.status === 'offer' && b.deadline <= s.now)) {
      s.orders = s.orders.filter(
        (b) => b.status !== 'offer' || b.deadline > s.now,
      );
      replenish(s);
    }
  }
  return s;
}
export function eta(s: Desk, b: BookingOrder) {
  const c = contractOf(b),
    p = c.routes[b.route],
    last = () => edge(p.at(-1)!, c.destination).minutes + R.destuff;
  if (b.released !== null) return b.released;
  if (b.status === 'offer')
    return quote(c, b.route, b.pickup, b.drop, s.now).eta;
  const rest = Math.max(s.now, b.end);
  let t = rest,
    idx = b.leg;
  switch (b.phase) {
    case 'MOVING_TO_STUFF':
      t += R.stuff;
      t += edge(c.origin, p[0]).minutes + gateDelay(edge(c.origin, p[0]), t);
      break;
    case 'STUFFING':
      t += edge(c.origin, p[0]).minutes + gateDelay(edge(c.origin, p[0]), t);
      break;
    case 'IN_YARD_WAITING':
    case 'CUSTOMS_CHECK':
      t =
        Math.max(s.now, b.departure) +
        edge(p[idx], p[idx + 1]).minutes +
        (idx === p.length - 2 ? R.unload : R.transferUnload);
      idx++;
      break;
    case 'ON_TRANSIT_LINEHAUL':
      t += idx === p.length - 2 ? R.unload : R.transferUnload;
      idx++;
      break;
    case 'DELIVERING_TO_CONSIGNEE':
      return t + (b.destuff ? 0 : R.destuff);
    case 'CANCELLED_RECOVERY':
      return s.now;
  }
  for (; idx < p.length - 1; idx++)
    t = terminalETA(t, edge(p[idx], p[idx + 1]), idx, idx === p.length - 2);
  return t + last();
}
