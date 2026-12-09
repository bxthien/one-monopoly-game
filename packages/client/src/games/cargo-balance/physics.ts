import { LandingProbe } from './landingSurface.js';
import { Body, Box, GSSolver, Quaternion, SAPBroadphase, Vec3, World } from 'cannon-es';
import { BAY_X, BAY_Z, CARGO, VESSELS, WATER_Y } from './spec.js';
import type {
  Aim,
  CargoEvent,
  CargoGuide,
  CargoOptions,
  CargoSnapshot,
  CargoType,
  Pose,
  VesselSpec,
  Weather,
  XYZ,
} from './spec.js';

export const FIXED_STEP = 1 / 120;
const GRAVITY = 14;
const TORQUE_SCALE = 0.106;
const DEG = 180 / Math.PI;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const up = new Vec3(0, 1, 0);
const xyz = ({ x, y, z }: XYZ): XYZ => ({ x, y, z });
const pose = (body: Body, center: XYZ = body.position): Pose => ({
  position: xyz(center),
  quaternion: { ...xyz(body.quaternion), w: body.quaternion.w },
});

export function weatherFor(mode: CargoOptions['mode'], dynamic: boolean, loaded: number, time = 0): Weather {
  const level = Math.min(
    3,
    Math.floor(loaded / (mode === 'solo' ? 5 : 4)) * (mode === 'solo' || dynamic ? 1 : 0),
  );
  const cycle = time % 15;
  const gust = level > 0 && cycle >= 10 && cycle < 12.15;
  return {
    id: (['calm', 'trade', 'squall', 'typhoon'] as const)[level],
    windDirection: 0.53 + level * 1.6,
    windKnots: [3, 11, 21, 33][level] + (gust ? 4 + level * 2 : 0),
    gust,
    gustWarning: level > 0 && cycle >= 8 && cycle < 10,
  };
}

export function trimAward(roll: number, pitch: number, previousStreak: number, vesselMultiplier: number) {
  const perfect = Math.abs(roll) <= 3 && Math.abs(pitch) <= 2.2;
  const streak = perfect ? previousStreak + 1 : 0;
  const multiplier = Math.min(2.5, 1 + Math.max(0, streak - 1) * 0.25);
  return {
    perfect,
    streak,
    multiplier,
    points: Math.round((100 + (perfect ? 50 : 0)) * multiplier * vesselMultiplier),
  };
}

export interface SupportedMass {
  x: number;
  y: number;
  z: number;
  tonnes: number;
}
export function loadMoments(
  vessel: VesselSpec,
  supported: readonly SupportedMass[],
  roll: number,
  pitch: number,
) {
  let mass = 0,
    verticalMass = 0,
    rollMoment = 0,
    pitchMoment = 0;
  for (const item of supported) {
    const height = Math.max(0, item.y);
    mass += item.tonnes;
    verticalMass += height * item.tonnes;
    rollMoment += item.tonnes * (item.x + height * Math.sin(roll));
    pitchMoment += item.tonnes * (item.z + height * Math.sin(pitch));
  }
  const lightshipKG = 0.65;
  const kg = (vessel.displacement * lightshipKG + verticalMass) / (vessel.displacement + mass);
  // Loading increases draft and the flared hull’s waterplane inertia. The
  // added restoring stiffness is reduced again by high KG and an immersed rail.
  return {
    mass,
    kg,
    gm: vessel.km - kg,
    righting: clamp(
      ((vessel.km - kg) / (vessel.km - lightshipKG)) * (1 + (3.5 * mass) / vessel.displacement) ** 2,
      0.08,
      4,
    ),
    rollMoment: rollMoment * GRAVITY * TORQUE_SCALE,
    pitchMoment: pitchMoment * GRAVITY * TORQUE_SCALE,
  };
}

interface Load {
  id: number;
  type: CargoType;
  seat: number;
  body: Body;
  supportedUntil: number;
}

export interface CargoHooks {
  onSplash?(position: XYZ, seat: number): void;
}

export class CargoGame {
  readonly world: World;
  readonly hull: Body;
  readonly options: Required<CargoOptions>;
  readonly vessel: VesselSpec;
  private randomState: number;
  private manifest: CargoType[] = ['dry'];
  private loads: Load[] = [];
  private events: CargoEvent[] = [];
  private phase: CargoSnapshot['phase'] = 'aiming';
  private seat = 0;
  private lastDropperSeat: number | null = null;
  private failure: CargoSnapshot['failure'] = null;
  private reason: CargoSnapshot['reason'] = null;
  private aim: Aim = { x: 0, z: 0, rotated: false };
  private sway = { x: 0, z: 0 };
  private elapsed = 0;
  private accumulator = 0;
  private roll = 0;
  private pitch = 0;
  private rollRate = 0;
  private pitchRate = 0;
  private capsizeHold = 0;
  private draft = 0;
  private loaded = 0;
  private score = 0;
  private streak = 0;
  private multiplier = 1;
  private dropTime = 0;
  private quietTime = 0;
  private wasGust = false;
  private lastImpactTime = -1;
  private readonly nextRotation = new Quaternion();
  private readonly inverse = new Quaternion();
  private readonly delta = new Quaternion();
  private readonly probe = new LandingProbe();
  private supportEdges = new Map<Body, Map<Body, Vec3>>();
  private readonly normal = new Vec3();
  private readonly local = new Vec3();
  private readonly center = new Vec3();

  constructor(
    options: CargoOptions = {},
    private readonly hooks: CargoHooks = {},
  ) {
    this.options = {
      mode: options.mode ?? 'solo',
      vessel: options.vessel ?? 'magenta',
      difficulty: options.difficulty ?? 'captain',
      dynamicSwell: options.dynamicSwell ?? false,
      seed: options.seed ?? Math.floor(Math.random() * 0x100000000),
    };
    this.randomState = this.options.seed >>> 0;
    this.refill();
    this.vessel = VESSELS[this.options.vessel];
    const solver = new GSSolver();
    solver.iterations = 14;
    solver.tolerance = 0.001;
    this.world = new World({ gravity: new Vec3(0, -GRAVITY, 0), allowSleep: true, solver });
    this.world.broadphase = new SAPBroadphase(this.world);
    this.world.defaultContactMaterial.friction = 0.79;
    this.world.defaultContactMaterial.restitution = 0.025;
    this.world.defaultContactMaterial.contactEquationStiffness = 5e7;
    this.world.defaultContactMaterial.contactEquationRelaxation = 4;
    this.hull = new Body({ type: Body.KINEMATIC, allowSleep: false });
    const { width, length, deckY, sternDepth } = this.vessel;
    const add = (x: number, y: number, z: number, w: number, h: number, l: number) =>
      this.hull.addShape(new Box(new Vec3(w / 2, h / 2, l / 2)), new Vec3(x, y, z));
    add(0, deckY - 0.35, 0, width, 0.7, length);
    for (const sign of [-1, 1]) add(sign * (width / 2 - 0.045), deckY + 0.07, 0, 0.09, 0.14, length);
    add(0, deckY + 0.07, -length / 2 + 0.045, width, 0.14, 0.09);
    add(0, deckY + 1.05, (length + sternDepth) / 2, width, 2.1, sternDepth);
    this.world.addBody(this.hull);
  }

  private random() {
    this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return this.randomState / 0x100000000;
  }
  private refill() {
    if (this.manifest.length >= 3) return;
    const bag = Object.keys(CARGO) as CargoType[];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    this.manifest.push(...bag);
  }
  private dimensions(aim: Aim) {
    const spec = CARGO[this.manifest[0]];
    return aim.rotated
      ? { width: spec.length, length: spec.width }
      : { width: spec.width, length: spec.length };
  }
  private limits(aim: Aim) {
    const { width, length } = this.dimensions(aim);
    const deck = this.vessel;
    // Horizontal projection of the actual moving deck. Near a limit our guide
    // also checks the local footprint, including the combined overhang at corners.
    const offsetX = deck.deckY * Math.sin(this.roll);
    const offsetZ = deck.deckY * Math.sin(this.pitch);
    const halfX = (deck.width / 2) * Math.cos(this.roll),
      halfZ = (deck.length / 2) * Math.cos(this.pitch);
    return {
      minX: offsetX - halfX + 0.15 * width,
      maxX: offsetX + halfX - 0.15 * width,
      minZ: offsetZ - halfZ + 0.15 * length,
      maxZ:
        offsetZ +
        halfZ -
        length / 2 -
        0.05 -
        (deck.width / 2) * Math.abs(Math.sin(this.roll) * Math.sin(this.pitch)) -
        deck.deckY * Math.abs(1 - Math.cos(this.roll)) * Math.abs(Math.sin(this.pitch)),
      deckX: offsetX,
      deckZ: offsetZ,
      halfX,
      halfZ,
      width,
      length,
    };
  }
  private overlap(aim: Aim) {
    const b = this.limits(aim);
    const x =
      Math.min(aim.x + b.width / 2, b.deckX + b.halfX) - Math.max(aim.x - b.width / 2, b.deckX - b.halfX);
    const z =
      Math.min(aim.z + b.length / 2, b.deckZ + b.halfZ) - Math.max(aim.z - b.length / 2, b.deckZ - b.halfZ);
    return clamp(x / b.width, 0, 1) * clamp(z / b.length, 0, 1);
  }
  private legal(aim: Aim) {
    if (!Number.isFinite(aim.x) || !Number.isFinite(aim.z)) return false;
    if (aim.rotated && CARGO[this.manifest[0]].length < BAY_Z) return false;
    const b = this.limits(aim),
      epsilon = 1e-5;
    return (
      aim.x >= b.minX - epsilon &&
      aim.x <= b.maxX + epsilon &&
      aim.z >= b.minZ - epsilon &&
      aim.z <= b.maxZ + epsilon &&
      this.overlap(aim) >= 0.65 - epsilon
    );
  }
  private constrained(aim: Aim): Aim {
    const b = this.limits(aim);
    const result = { x: clamp(aim.x, b.minX, b.maxX), z: clamp(aim.z, b.minZ, b.maxZ), rotated: aim.rotated };
    if (this.overlap(result) >= 0.65) return result;
    const center = { ...aim, x: b.deckX, z: clamp(b.deckZ, b.minZ, b.maxZ) };
    if (this.overlap(center) < 0.65) return center;
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 12; i++) {
      const fraction = (lo + hi) / 2;
      const sample = {
        ...result,
        x: center.x + (result.x - center.x) * fraction,
        z: center.z + (result.z - center.z) * fraction,
      };
      if (this.overlap(sample) >= 0.65) lo = fraction;
      else hi = fraction;
    }
    return { ...result, x: center.x + (result.x - center.x) * lo, z: center.z + (result.z - center.z) * lo };
  }
  aimAt(x: number, z: number) {
    if (this.phase !== 'aiming' || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const next = this.constrained({ x, z, rotated: this.aim.rotated });
    this.sway = {
      x: clamp(this.sway.x + (next.x - this.aim.x) * 0.07, -0.28, 0.28),
      z: clamp(this.sway.z + (next.z - this.aim.z) * 0.07, -0.28, 0.28),
    };
    this.aim = next;
  }
  nudge(dx: number, dz: number) {
    this.aimAt(this.aim.x + dx, this.aim.z + dz);
  }
  rotate() {
    if (this.phase === 'aiming' && CARGO[this.manifest[0]].length >= BAY_Z) {
      const proposed = this.constrained({ ...this.aim, rotated: !this.aim.rotated });
      if (this.legal(proposed)) this.aim = proposed;
    }
  }
  private surface(aim: Aim, centerOnly = false) {
    const { width, length } = this.dimensions(aim);
    this.hull.quaternion.vmult(up, this.normal);
    const deck =
      this.hull.position.y +
      (this.vessel.deckY - this.normal.x * aim.x - this.normal.z * aim.z) / this.normal.y;
    let top = deck;
    const halfX = centerOnly ? 0.01 : width / 2,
      halfZ = centerOnly ? 0.01 : length / 2;
    for (let i = 0; i < this.hull.shapes.length; i++)
      top = Math.max(top, this.probe.top(this.hull, i, aim.x, aim.z, halfX, halfZ));
    for (const { body } of this.loads)
      top = Math.max(top, this.probe.top(body, 0, aim.x, aim.z, halfX, halfZ));
    return top;
  }
  private unsupportedCenter(aim: Aim, top: number) {
    if (!this.loads.length || top < this.hull.position.y + this.vessel.deckY + 0.6) return false;
    const size = this.dimensions(aim);
    const slope =
      0.5 * (size.width * Math.abs(Math.tan(this.roll)) + size.length * Math.abs(Math.tan(this.pitch)));
    return top - this.surface(aim, true) > 0.58 + slope;
  }
  private guide(aim: Aim): CargoGuide {
    const legal = this.legal(aim),
      surfaceY = this.surface(aim),
      spec = CARGO[this.manifest[0]];
    const projectedRoll =
      Math.abs(
        this.roll * DEG + ((spec.tonnes * GRAVITY * TORQUE_SCALE * aim.x) / this.vessel.rollStiffness) * DEG,
      ) / this.vessel.maxRoll;
    const projectedPitch =
      Math.abs(
        this.pitch * DEG +
          ((spec.tonnes * GRAVITY * TORQUE_SCALE * aim.z) / this.vessel.pitchStiffness) * DEG,
      ) / this.vessel.maxPitch;
    const risk = Math.max(projectedRoll, projectedPitch);
    const overhang = 1 - this.overlap(aim);
    const speed = Math.hypot(this.sway.x, this.sway.z),
      scale = speed > 0.35 ? 0.35 / speed : 1;
    return {
      aim: { ...aim },
      legal,
      surfaceY,
      releaseY: surfaceY + 1.8 + spec.height / 2,
      risk:
        !legal || risk >= 0.74 || overhang > 0.1 || this.unsupportedCenter(aim, surfaceY)
          ? 'high'
          : risk > 0.36 || overhang > 0.025
            ? 'tilting'
            : 'balanced',
      velocity: { x: this.sway.x * scale, y: 0, z: this.sway.z * scale },
    };
  }
  drop(aim: Aim = this.aim) {
    if (this.phase !== 'aiming' || !this.legal(aim)) return false;
    this.aim = { ...aim };
    const guide = this.guide(aim),
      type = this.manifest[0],
      spec = CARGO[type];
    const body = new Body({
      mass: spec.tonnes,
      allowSleep: true,
      sleepSpeedLimit: 0.09,
      sleepTimeLimit: 0.65,
      position: new Vec3(aim.x, guide.releaseY + spec.comOffsetY, aim.z),
      linearDamping: 0.075,
      angularDamping: 0.34,
    });
    body.quaternion.setFromEuler(0, aim.rotated ? Math.PI / 2 : 0, 0);
    body.velocity.set(guide.velocity.x, 0, guide.velocity.z);
    body.addShape(
      new Box(new Vec3(spec.width / 2, spec.height / 2, spec.length / 2)),
      new Vec3(0, -spec.comOffsetY, 0),
    );
    body.addEventListener('collide', (e: { contact: { getImpactVelocityAlongNormal(): number } }) => {
      const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (speed > 0.65 && this.elapsed - this.lastImpactTime > 0.14) {
        this.events.push({ kind: 'impact', speed, position: xyz(body.position) });
        this.lastImpactTime = this.elapsed;
      }
    });
    this.wakeCargo();
    this.world.addBody(body);
    this.loads.push({ id: this.loads.length + 1, type, seat: this.seat, body, supportedUntil: -1 });
    this.lastDropperSeat = this.seat;
    this.phase = 'settling';
    this.dropTime = this.elapsed;
    this.quietTime = 0;
    this.events.push({ kind: 'drop', position: { x: aim.x, y: guide.releaseY, z: aim.z }, seat: this.seat });
    return true;
  }
  private wakeCargo() {
    for (const load of this.loads) load.body.wakeUp();
  }
  private supportedMass(): SupportedMass[] {
    const out: SupportedMass[] = [];
    for (const load of this.loads)
      if (load.supportedUntil >= this.elapsed) {
        this.hull.pointToLocalFrame(load.body.position, this.local);
        out.push({ ...xyz(this.local), tonnes: load.body.mass });
      }
    return out;
  }
  private trackContacts() {
    // Directed contact graph: weight only reaches the deck through an upward
    // support normal. An airborne box scraping a neighbour is not ballast.
    const edges = new Map<Body, Map<Body, Vec3>>();
    const connect = (lower: Body, upper: Body, anchor: Vec3) => {
      let above = edges.get(lower);
      if (!above) edges.set(lower, (above = new Map()));
      above.set(upper, anchor);
    };
    // Cannon omits sleeping pairs. Remember their last real supporting
    // contact in the lower body's frame. Wake sleepers as the deck recedes.
    for (const [lower, above] of this.supportEdges)
      for (const [upper, anchor] of above) {
        const relative = lower.pointToLocalFrame(upper.position, this.local);
        const shift = relative.distanceSquared(anchor);
        if (shift < 0.055 ** 2) connect(lower, upper, anchor);
        if (shift > 0.012 ** 2 && upper.sleepState === Body.SLEEPING) upper.wakeUp();
      }
    for (const c of this.world.contacts)
      if (c.enabled && Math.abs(c.ni.y) >= 0.48) {
        const lower = c.ni.y > 0 ? c.bi : c.bj,
          upper = lower === c.bi ? c.bj : c.bi;
        if (!edges.get(lower)?.has(upper)) connect(lower, upper, lower.pointToLocalFrame(upper.position));
      }
    this.supportEdges = edges;
    const supported = new Set<Body>([this.hull]);
    for (const lower of supported) for (const upper of edges.get(lower)?.keys() ?? []) supported.add(upper);
    for (const load of this.loads) if (supported.has(load.body)) load.supportedUntil = this.elapsed + 0.11;
  }
  private finish(reason: 'capsize' | 'overboard', position: XYZ) {
    this.phase = 'over';
    this.reason = reason;
    this.failure =
      reason === 'overboard'
        ? 'overboard'
        : Math.abs(this.roll) * this.vessel.maxPitch >= Math.abs(this.pitch) * this.vessel.maxRoll
          ? 'capsize-roll'
          : 'capsize-pitch';
    const seat = this.lastDropperSeat ?? this.seat;
    this.events.push({ kind: reason === 'overboard' ? 'splash' : 'capsize', seat, position: xyz(position) });
    if (reason === 'overboard') this.hooks.onSplash?.(xyz(position), seat);
  }
  private resolve() {
    this.loaded++;
    const award = trimAward(this.roll * DEG, this.pitch * DEG, this.streak, this.vessel.scoreMultiplier);
    this.score += award.points;
    this.streak = award.streak;
    this.multiplier = award.multiplier;
    this.events.push({ kind: 'settle', seat: this.seat });
    if (award.perfect) this.events.push({ kind: 'trim', seat: this.seat });
    if (this.options.mode !== 'solo') this.seat = 1 - this.seat;
    this.phase = 'aiming';
    this.manifest.shift();
    this.refill();
    this.aim = this.constrained({ ...this.aim, rotated: false });
  }
  private step() {
    const dt = FIXED_STEP;
    this.elapsed += dt;
    const weather = weatherFor(this.options.mode, this.options.dynamicSwell, this.loaded, this.elapsed);
    if (weather.gust && !this.wasGust) {
      this.wakeCargo();
      this.events.push({ kind: 'gust' });
    }
    this.wasGust = weather.gust;
    const loads = this.supportedMass();
    const m = loadMoments(this.vessel, loads, this.roll, this.pitch);
    const wave = weather.windKnots / 33;
    const t = this.elapsed;
    const rollSea =
      wave * (0.072 * Math.sin(t * 0.83) + 0.033 * Math.sin(t * 1.43 + 0.4)) +
      (weather.gust ? 0.06 * Math.cos(weather.windDirection) : 0);
    const pitchSea =
      wave * (0.034 * Math.sin(t * 0.71 + 0.2) + 0.018 * Math.sin(t * 1.19)) +
      (weather.gust ? 0.026 * Math.sin(weather.windDirection) : 0);
    for (const load of this.loads) {
      const slosh = CARGO[load.type].sloshFactor;
      if (slosh && load.supportedUntil >= t) {
        const lateral = slosh * wave * Math.sin(t * 1.61 + 0.4);
        m.rollMoment += load.body.mass * lateral * 2.8;
        load.body.force.x += load.body.mass * lateral * 0.18;
      }
    }
    const response = this.options.vessel === 'apus' ? 1.13 : this.options.vessel === 'feeder' ? 0.62 : 0.83;
    const scale = 1 / response ** 2,
      damping = 1.65 / response;
    // Once the deck edge immerses, the hull loses waterplane area and its
    // righting arm shortens. A balanced deeply laden vessel stays stiff at
    // small angles while a heavily eccentric stack can exceed the stability limit.
    const rollReserve = 1 / (1 + 0.82 * ((this.roll * DEG) / this.vessel.maxRoll) ** 2);
    const pitchReserve = 1 / (1 + 0.6 * ((this.pitch * DEG) / this.vessel.maxPitch) ** 2);
    const rollError =
      m.rollMoment / this.vessel.rollStiffness - m.righting * rollReserve * Math.sin(this.roll) + rollSea;
    const pitchError =
      m.pitchMoment / this.vessel.pitchStiffness -
      m.righting * pitchReserve * Math.sin(this.pitch) +
      pitchSea;
    this.rollRate += (scale * rollError - damping * this.rollRate) * dt;
    this.pitchRate += (scale * pitchError - damping * this.pitchRate) * dt;
    this.roll += this.rollRate * dt;
    this.pitch += this.pitchRate * dt;
    if (Math.abs(this.rollRate) > 0.08) this.wakeCargo();
    this.draft +=
      (Math.min(this.vessel.deckY * 0.51, (m.mass / this.vessel.displacement) * 0.78) - this.draft) *
      Math.min(1, dt * 2.2);
    const bob = wave * 0.18 * Math.sin(t * 0.93) - this.draft;
    this.nextRotation.setFromEuler(this.pitch, 0, -this.roll, 'XYZ');
    this.hull.quaternion.inverse(this.inverse);
    this.nextRotation.mult(this.inverse, this.delta);
    // Incremental world-space rotation over one 1/120 s step. The solver sees
    // the same moving contact velocities as the hull's future transform.
    const sign = this.delta.w < 0 ? -1 : 1;
    this.hull.angularVelocity.set(
      (this.delta.x * sign * 2) / dt,
      (this.delta.y * sign * 2) / dt,
      (this.delta.z * sign * 2) / dt,
    );
    this.hull.velocity.set(0, (bob - this.hull.position.y) / dt, 0);
    this.world.step(dt);
    this.hull.quaternion.copy(this.nextRotation);
    this.hull.position.y = bob;
    this.hull.aabbNeedsUpdate = true;
    this.trackContacts();
    let moving = false;
    for (const load of this.loads) {
      const b = load.body;
      b.updateAABB();
      if (b.aabb.lowerBound.y <= WATER_Y) {
        // The ripple originates at the lowest corner/edge that touched water.
        b.vectorToLocalFrame(up, this.local);
        const half = (b.shapes[0] as Box).halfExtents;
        const side = (component: number) => (Math.abs(component) < 1e-5 ? 0 : Math.sign(component));
        this.local.set(
          -side(this.local.x) * half.x,
          -side(this.local.y) * half.y,
          -side(this.local.z) * half.z,
        );
        this.local.vadd(b.shapeOffsets[0], this.local);
        b.pointToWorldFrame(this.local, this.center);
        this.finish('overboard', { x: this.center.x, y: WATER_Y, z: this.center.z });
        return;
      }
      if (
        load.supportedUntil < t ||
        b.velocity.lengthSquared() > 0.24 ** 2 ||
        b.angularVelocity.lengthSquared() > 0.15 ** 2
      )
        moving = true;
    }
    const tilt = Math.max(
      Math.abs(this.roll * DEG) / this.vessel.maxRoll,
      Math.abs(this.pitch * DEG) / this.vessel.maxPitch,
    );
    this.capsizeHold = clamp(this.capsizeHold + (tilt > 1 ? dt / 0.72 : -dt * 1.8), 0, 1);
    if (this.capsizeHold >= 1) {
      this.finish('capsize', this.hull.position);
      return;
    }
    this.sway.x *= Math.exp(-3.6 * dt);
    this.sway.z *= Math.exp(-3.6 * dt);
    if (this.phase === 'settling') {
      const trimSettled =
        Math.max(Math.abs(this.rollRate), Math.abs(this.pitchRate)) < 0.013 &&
        Math.max(Math.abs(rollError), Math.abs(pitchError)) < 0.011;
      this.quietTime = !moving && trimSettled && t - this.dropTime > 1.55 ? this.quietTime + dt : 0;
      if (this.quietTime > 0.48 || t - this.dropTime >= 6) this.resolve();
    }
  }
  tick(seconds: number) {
    if (!Number.isFinite(seconds) || seconds <= 0 || this.phase === 'over') return;
    this.accumulator = Math.min(this.accumulator + seconds, 5 * FIXED_STEP);
    while (this.accumulator + 1e-11 >= FIXED_STEP && this.reason === null) {
      this.accumulator -= FIXED_STEP;
      this.step();
    }
    // The quay holds its world-space target. Adjust the target inward only
    // when heel moves the gunwale past it between two operator inputs.
    if (this.phase === 'aiming' && !this.legal(this.aim)) {
      const edge = this.constrained(this.aim);
      if (this.legal(edge)) this.aim = edge;
    }
  }
  aiAim(): Aim {
    const spec = CARGO[this.manifest[0]],
      mass = spec.tonnes;
    const m = loadMoments(this.vessel, this.supportedMass(), this.roll, this.pitch);
    let best = { x: 0, z: 0, rotated: false },
      bestCost = Infinity;
    const cadet = this.options.difficulty === 'cadet';
    const orientations = spec.length >= BAY_Z ? [false, true] : [false];
    for (const rotated of orientations) {
      const limit = this.limits({ x: 0, z: 0, rotated });
      for (let xi = -4; xi <= 4; xi++)
        for (let zi = -5; zi <= 5; zi++) {
          const x = clamp((xi * BAY_X) / 2, limit.minX, limit.maxX),
            z = clamp((zi * BAY_Z) / 2, limit.minZ, limit.maxZ);
          const aim = { x, z, rotated };
          if (!this.legal(aim)) continue;
          const surface = this.surface(aim);
          const height = surface - this.vessel.deckY;
          const unsafeStack = this.unsupportedCenter(aim, surface) ? 0.65 : 0;
          const heel = Math.abs(m.rollMoment + mass * x * GRAVITY * TORQUE_SCALE) / this.vessel.rollStiffness;
          const trim =
            Math.abs(m.pitchMoment + mass * z * GRAVITY * TORQUE_SCALE) / this.vessel.pitchStiffness;
          const jitter = cadet ? Math.sin(this.loads.length * 3.13 + xi * 15.7 + zi * 2.1) * 0.15 : 0;
          const cost =
            heel * 2 + trim * 1.7 + height * 0.016 + (1 - this.overlap(aim)) * 0.46 + unsafeStack + jitter;
          if (cost < bestCost) {
            bestCost = cost;
            best = aim;
          }
        }
    }
    return best;
  }
  takeEvents() {
    const pending = this.events;
    this.events = [];
    return pending;
  }
  snapshot(): CargoSnapshot {
    const cargo = this.loads.map((load) => {
      load.body.pointToWorldFrame(load.body.shapeOffsets[0], this.center);
      return { ...pose(load.body, this.center), id: load.id, type: load.type, seat: load.seat };
    });
    return {
      mode: this.options.mode,
      vessel: this.options.vessel,
      phase: this.phase,
      seat: this.seat,
      lastDropperSeat: this.lastDropperSeat,
      loserSeat: this.reason ? this.lastDropperSeat : null,
      reason: this.reason,
      failure: this.failure,
      score: this.score,
      streak: this.streak,
      multiplier: this.multiplier,
      loaded: this.loaded,
      drops: this.loads.length,
      tonnes: this.supportedMass().reduce((n, entry) => n + entry.tonnes, 0),
      roll: this.roll * DEG,
      pitch: this.pitch * DEG,
      capsizeHold: this.capsizeHold,
      weather: weatherFor(this.options.mode, this.options.dynamicSwell, this.loaded, this.elapsed),
      current: this.manifest[0],
      next: [this.manifest[1], this.manifest[2]],
      ship: pose(this.hull),
      cargo,
      guide: this.guide(this.aim),
      elapsed: this.elapsed,
    };
  }
}
