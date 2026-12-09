import * as T from 'three';
import { sampleOceanHeight } from '../../battleship/components/ocean/swell.js';
import {
  FINISH,
  TEAM_COLORS,
  progressCell,
  shipCell,
  type Cell,
  type RaceState,
  type Team,
} from '@one-games/harbor-race-shared';
import { createRaceEffects } from './effects.js';
import { createRaceBlockades } from './raceBlockades.js';
import { fallbackHull, loadRaceHulls, teamEnamel } from './raceHull.js';
import { createRacePlayback, type RaceStep } from './racePlayback.js';

export interface FleetSettings {
  fast?: boolean;
  muted?: boolean;
}
const TAU = Math.PI * 2;
const clamp = (n: number) => T.MathUtils.clamp(n, 0, 1);
const ease = (n: number) => n * n * (3 - 2 * n);
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const bearing = (a: Cell, b: Cell) => -Math.atan2(b.row - a.row, b.col - a.col);
const height = (progress: number) =>
  progress === FINISH ? 0.2 : progress < 0 || progress >= 52 ? 0.18 : 0.139;
const positions = (v: T.Vector3, c: Cell, elevation: number) => v.set(c.col - 7, elevation, c.row - 7);
type Travel = Extract<RaceStep, { from: Cell }>;

function wakeRibbon() {
  const verts: number[] = [],
    tint: number[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      for (const [step, edge] of [
        [i, 0],
        [i + 1, 0],
        [i, 1],
        [i, 1],
        [i + 1, 0],
        [i + 1, 1],
      ]) {
        const t = step / 9;
        verts.push(
          -0.25 - 0.71 * t,
          0,
          side * (0.068 + 0.12 * t + 0.07 * t * t + edge * 0.033 * (1 - 0.4 * t)),
        );
        tint.push(0.78, 1, 0.98, (1 - t) * (0.95 - edge * 0.52));
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 4));
  return geo;
}
function softContact() {
  const size = 40,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const b = (y * size + x) * 4,
        r = Math.hypot(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1);
      data[b] = data[b + 1] = data[b + 2] = 255;
      data[b + 3] = Math.round(255 * 0.45 * (1 - clamp(r)) ** 1.05);
    }
  const texture = new T.DataTexture(data, size, size);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function launchHorn() {
  let context: AudioContext | undefined,
    muted = true;
  const unlock = () => {
    if (muted || typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      /* Sound is optional on devices without an audio output. */
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
  return {
    setMuted(value: boolean) {
      if (muted === value) return;
      muted = value;
      if (!muted && navigator.userActivation?.isActive) unlock();
    },
    sound() {
      if (muted || document.hidden || context?.state !== 'running') return;
      const time = context.currentTime;
      for (const frequency of [155.6, 233.1]) {
        const tone = context.createOscillator(),
          gain = context.createGain();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(frequency * 0.985, time);
        tone.frequency.linearRampToValueAtTime(frequency, time + 0.095);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.048, time + 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.43);
        tone.connect(gain).connect(context.destination);
        tone.start(time);
        tone.stop(time + 0.45);
        tone.onended = () => {
          tone.disconnect();
          gain.disconnect();
        };
      }
    },
    dispose() {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (context) void context.close().catch(() => {});
    },
  };
}

function makePennantTexture(teamColor: string, numberLabel: string): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  // Crisp white mast pole + bright rounded team-colored pennant badge with bold ship number
  ctx.fillStyle = '#fff9eb';
  ctx.fillRect(60, 58, 8, 66);
  ctx.beginPath();
  ctx.arc(64, 42, 34, 0, Math.PI * 2);
  ctx.fillStyle = teamColor;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fffaf0';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numberLabel, 64, 44);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function createPiece(id: string, slot: number, team: Team, kit: ReturnType<typeof makeKit>) {
  const root = new T.Group();
  root.name = id;
  const body = new T.Group(),
    rig = new T.Group();
  root.add(rig);
  rig.add(body);
  const ship = new T.Mesh(kit.hulls.get(slot) ?? kit.fallback, kit.enamel[team]);
  ship.name = id + ' ship';
  body.add(ship);
  const shadow = new T.Mesh(kit.shadowPlane, kit.shadowMaterial);
  shadow.scale.set(1.08, 1, 0.56);
  shadow.position.set(0.01, 0.005, 0.025);
  rig.add(shadow);
  // Bold two-tone team base ring (white inner rim + thick vibrant team outer band)
  const rim = new T.Mesh(kit.innerRing, kit.whiteRim);
  rim.position.y = 0.014;
  root.add(rim);
  const ring = new T.Mesh(kit.ring, kit.ringPaint[team]);
  ring.position.y = 0.016;
  root.add(ring);
  // Always-facing floating team pennant with ship number (1..4) so captains are instantly distinguishable
  const pennant = new T.Sprite(kit.pennants[`${team}-${slot}`]);
  pennant.scale.set(0.46, 0.46, 1);
  pennant.position.set(0, 0.52, 0);
  body.add(pennant);
  const selected = new T.Mesh(kit.ring, kit.gold);
  selected.scale.setScalar(1.22);
  selected.position.y = 0.019;
  root.add(selected);
  const shield = new T.Mesh(kit.ring, kit.shieldPaint);
  shield.position.y = 0.022;
  root.add(shield);
  const wake = new T.Mesh(kit.wake, kit.foam);
  wake.position.y = 0.018;
  wake.visible = false;
  rig.add(wake);
  const hit = new T.Mesh(kit.hitGeometry, kit.hitMaterial);
  hit.userData.shipId = id;
  hit.visible = false;
  root.add(hit);
  return {
    root,
    rig,
    body,
    ship,
    ring,
    selected,
    shield,
    wake,
    hit,
    team,
    slot,
    heading: 0,
    length: 1,
    heave: 0,
    bank: 0,
    pitch: 0,
    phase: 0,
    oriented: false,
    gliding: false,
  };
}
type Piece = ReturnType<typeof createPiece>;

function makeKit() {
  const enamel = Object.fromEntries(
    Object.entries(TEAM_COLORS).map(([t, c]) => [t, teamEnamel(c)]),
  ) as Record<Team, T.MeshStandardMaterial>;
  const ringPaint = Object.fromEntries(
    Object.entries(TEAM_COLORS).map(([t, c]) => [
      t,
      new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }),
    ]),
  ) as Record<Team, T.MeshBasicMaterial>;
  const pennants: Record<string, T.SpriteMaterial> = {};
  const pennantTextures: T.CanvasTexture[] = [];
  for (const [team, color] of Object.entries(TEAM_COLORS)) {
    for (let slot = 0; slot < 4; slot++) {
      const tex = makePennantTexture(color, String(slot + 1));
      pennantTextures.push(tex);
      pennants[`${team}-${slot}`] = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    }
  }
  const fallback = fallbackHull(),
    wake = wakeRibbon(),
    tex = softContact();
  const shadowPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const innerRing = new T.RingGeometry(0.31, 0.365, 42).rotateX(-Math.PI / 2);
  const ring = new T.RingGeometry(0.365, 0.495, 42).rotateX(-Math.PI / 2);
  const whiteRim = new T.MeshBasicMaterial({ color: '#fffaf0', side: T.DoubleSide });
  const gold = new T.MeshBasicMaterial({ color: '#ffcb68', side: T.DoubleSide });
  const shieldPaint = new T.MeshBasicMaterial({ color: '#c6f5ff', side: T.DoubleSide });
  const hitGeometry = new T.SphereGeometry(1, 8, 5),
    hitMaterial = new T.MeshBasicMaterial({ visible: false });
  const shadowMaterial = new T.MeshBasicMaterial({
    map: tex,
    color: '#173c43',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const foam = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const hulls = new Map<number, T.BufferGeometry>();
  return {
    enamel,
    ringPaint,
    pennants,
    whiteRim,
    innerRing,
    shadowPlane,
    shadowMaterial,
    foam,
    wake,
    ring,
    hulls,
    gold,
    shieldPaint,
    hitGeometry,
    hitMaterial,
    fallback,
    dispose() {
      [
        ...Object.values(enamel),
        ...Object.values(ringPaint),
        ...Object.values(pennants),
        whiteRim,
        gold,
        shieldPaint,
        foam,
        shadowMaterial,
        hitMaterial,
      ].forEach((m) => m.dispose());
      [shadowPlane, innerRing, wake, ring, fallback, hitGeometry].forEach((g) => g.dispose());
      pennantTextures.forEach((pt) => pt.dispose());
      tex.dispose();
    },
  };
}

/** Scene ownership is local. The four authored GLBs share geometry across all seats. */
export function createHarborFleet(scene: T.Object3D, invalidate?: () => void) {
  const layer = new T.Group();
  layer.name = 'Racing fleet';
  scene.add(layer);
  const kit = makeKit(),
    horn = launchHorn(),
    effects = createRaceEffects(layer),
    barriers = createRaceBlockades(layer);
  const pieces = new Map<string, Piece>(),
    pickables: T.Mesh[] = [];
  const unload = loadRaceHulls((slot, geo) => {
    kit.hulls.set(slot, geo);
    for (const p of pieces.values()) if (p.slot === slot) p.ship.geometry = geo;
    invalidate?.();
  });
  const target = new T.Vector3(),
    home = new T.Vector3(),
    start = new T.Vector3(),
    victimStart = new T.Vector3();
  let active: Piece | undefined,
    victim: Piece | undefined,
    selected: string | null = null,
    selectable: readonly string[] = [];
  let startAngle = 0,
    endAngle = 0,
    fast = false,
    reduced = false,
    lastTime: number | undefined;

  function resetPose(p: Piece) {
    p.heave = p.bank = p.pitch = 0;
    p.gliding = false;
  }
  function settle(state: RaceState) {
    effects.clear();
    barriers.sync(state);
    active = undefined;
    victim = undefined;
    const cells = new Map<string, string[]>();
    for (const player of state.players)
      for (const ship of player.ships) {
        const cell = shipCell(player.team, ship),
          key = cell.row + ',' + cell.col;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key)!.push(ship.id);
      }
    const live = new Set<string>();
    for (const [seat, player] of state.players.entries())
      for (const ship of player.ships) {
        live.add(ship.id);
        let p = pieces.get(ship.id);
        if (p && p.team !== player.team) {
          layer.remove(p.root);
          pieces.delete(ship.id);
          p = undefined;
        }
        if (!p) {
          p = createPiece(ship.id, ship.slot, player.team, kit);
          pieces.set(ship.id, p);
          layer.add(p.root);
          p.phase = seat * 0.97 + ship.slot * 1.31;
        }
        resetPose(p);
        const c = shipCell(player.team, ship),
          siblings = cells.get(c.row + ',' + c.col)!;
        const rank = siblings.indexOf(ship.id),
          isHome = ship.progress < 0;
        positions(p.root.position, c, height(ship.progress));
        const forward = progressCell(player.team, Math.min(FINISH, ship.progress + 1), ship.slot);
        p.heading =
          ship.progress === FINISH
            ? bearing(progressCell(player.team, FINISH - 1, ship.slot), c)
            : bearing(c, forward);
        if (!p.oriented) {
          p.rig.rotation.y = p.heading;
          p.oriented = true;
        }
        p.length = isHome ? 1.49 : ship.progress === FINISH ? 0.72 : 0.98;
        if (siblings.length > 1) {
          const n = siblings.length,
            cols = Math.ceil(Math.sqrt(n)),
            rows = Math.ceil(n / cols);
          const x = rank % cols,
            z = Math.floor(rank / cols),
            used = Math.min(cols, n - z * cols);
          const space = 0.76 / Math.max(cols, rows);
          p.root.position.x += (x - (used - 1) * 0.5) * space;
          p.root.position.z += (z - (rows - 1) * 0.5) * space;
          p.length = Math.min(0.64, 1.3 / Math.max(cols, rows));
        }
        p.shield.visible = ship.shield;
      }
    for (const [id, p] of pieces)
      if (!live.has(id)) {
        p.root.removeFromParent();
        pieces.delete(id);
      }
    pickables.length = 0;
    for (const p of pieces.values()) pickables.push(p.hit);
  }

  function begin(step: RaceStep) {
    effects.clear();
    active = pieces.get(step.shipId);
    victim = undefined;
    if (!active) return;
    start.copy(active.root.position);
    startAngle = active.heading;
    endAngle = startAngle;
    resetPose(active);
    const color = TEAM_COLORS[active.team];
    if ('from' in step) {
      positions(target, step.to, height(step.finalProgress));
      endAngle = bearing(step.from, step.to);
      if (step.kind === 'launch') {
        effects.play('launch', target, endAngle, color, reduced);
        if (!reduced) horn.sound();
      }
    } else if (step.kind === 'capture') {
      victim = pieces.get(step.targetId);
      if (!victim) return;
      positions(target, step.cell, 0.145);
      positions(home, step.home, 0.18);
      victimStart.copy(victim.root.position);
      effects.play(step.style, target, startAngle, color, reduced);
    } else {
      positions(target, step.cell, step.kind === 'win' || step.kind === 'dock' ? 0.22 : 0.15);
      effects.play(step.kind, target, startAngle, color, reduced);
    }
  }
  function travel(p: Piece, step: Travel, t: number) {
    const wave = Math.sin(Math.PI * t),
      u = reduced ? 1 : ease(t);
    p.root.position.lerpVectors(start, target, u);
    p.heading = startAngle + turn(startAngle, endAngle) * clamp(u * 2);
    p.gliding = !reduced && t > 0 && t < 1;
    if (reduced) return;
    p.heave = wave * (step.kind === 'launch' ? 0.24 : step.kind === 'whirlpool' ? 0.17 : 0.12);
    p.pitch = Math.sin(TAU * t) * (step.kind === 'launch' ? 0.13 : 0.1);
    p.bank = wave * T.MathUtils.clamp(turn(startAngle, endAngle) * 0.25, -0.26, 0.26);
    if (step.kind === 'whirlpool') {
      p.heading += TAU * ease(t);
      p.bank += Math.sin(TAU * t) * 0.18;
    }
    if (step.kind === 'launch') p.length = T.MathUtils.lerp(1.49, 0.98, u);
  }
  function pose(step: RaceStep, t: number) {
    if (!active) return;
    effects.pose(t);
    if ('from' in step) {
      travel(active, step, t);
      return;
    }
    if (step.kind !== 'capture' || !victim) return;
    if (reduced) {
      if (t === 1) victim.root.position.copy(home);
      return;
    }
    // The attacking miniature performs the stunt; the actual opponent returns to its original berth.
    const s = step.style,
      ram = s === 'ram';
    // Open a visible channel between the participants before the opponent's return.
    const lineUp = ease(clamp(t / 0.12)) * (1 - ease(clamp((t - 0.58) / 0.34)));
    const lunge = ram ? Math.sin(Math.PI * clamp((t - 0.12) / 0.34)) * 0.53 : 0;
    const recoil = lineUp * (ram ? 0.82 : 0.68) - lunge;
    const side = lineUp * 0.12;
    active.root.position.copy(start);
    active.root.position.x -= Math.cos(startAngle) * recoil - Math.sin(startAngle) * side;
    active.root.position.z += Math.sin(startAngle) * recoil + Math.cos(startAngle) * side;
    active.heave = ram ? 0.47 * Math.sin(Math.PI * clamp((t - 0.12) / 0.34)) : 0;
    active.pitch = ram ? -0.18 * Math.sin(TAU * clamp((t - 0.12) / 0.34)) : 0;
    const release =
      s === 'crane' ? 0.54 : s === 'kraken' ? 0.63 : s === 'orca' ? 0.46 : ram ? 0.29 : 0.44;
    const departure = clamp((t - release) / (1 - release)),
      u = ease(departure),
      arc = Math.sin(Math.PI * departure);
    victim.root.position.lerpVectors(victimStart, home, u);
    victim.length = T.MathUtils.lerp(0.95, 1.49, u);
    const hoist = s === 'crane' ? 0.65 * clamp((t - 0.32) / 0.24) * (1 - u) : 0;
    victim.heave = hoist + arc * (s === 'crane' ? 0.55 : s === 'orca' ? 0.93 : 0.69);
    victim.bank = arc * (s === 'kraken' ? -0.62 : 0.26);
    victim.pitch = -arc * 0.27;
    victim.gliding = departure > 0.15 && departure < 1;
  }
  const player = createRacePlayback({ settle, begin, pose });

  function sync(
    state: RaceState,
    selectedShipId: string | null = null,
    selectableShipIds: readonly string[] = [],
    settings: FleetSettings = {},
  ) {
    selected = selectedShipId;
    selectable = selectableShipIds;
    fast = !!settings.fast;
    horn.setMuted(settings.muted !== false);
    player.sync(state);
  }
  function update(timeMs: number, reducedMotion: boolean) {
    reduced = reducedMotion;
    const dt = lastTime === undefined ? 0 : Math.max(0, Math.min(160, timeMs - lastTime));
    lastTime = timeMs;
    player.tick(dt, fast, reduced);
    const sec = timeMs * 0.001;
    for (const [id, p] of pieces) {
      const f = sec * 1.55 + p.phase;
      p.rig.rotation.y += turn(p.rig.rotation.y, p.heading) * (reduced ? 1 : 1 - Math.exp(-dt / 40));
      p.rig.scale.setScalar(p.length);
      let bob = 0,
        roll = 0,
        pitch = 0;
      if (!reduced) {
        const { x, z } = p.root.position,
          c = Math.cos(p.heading),
          s = Math.sin(p.heading);
        const water = sampleOceanHeight(x, z, sec),
          halfLength = p.length * 0.5,
          beam = p.length * 0.18;
        bob = 0.13 * water;
        pitch =
          (0.34 * (sampleOceanHeight(x + c * halfLength, z - s * halfLength, sec) - water)) / halfLength;
        roll = (-0.43 * (sampleOceanHeight(x + s * beam, z + c * beam, sec) - water)) / beam;
      }
      p.body.position.y = 0.024 + p.heave + bob;
      p.body.rotation.x = p.bank + roll;
      p.body.rotation.z = p.pitch + pitch;
      p.wake.visible = p.gliding && !reduced;
      p.wake.scale.z = 1 + 0.12 * Math.sin(f * 4);
      const chosen = id === selected;
      p.ring.visible = chosen || selectable.includes(id);
      p.selected.visible = chosen;
      const radius = Math.min(1.28, p.length) * (1 + (reduced ? 0 : 0.025 * Math.sin(f * 2)));
      p.ring.scale.setScalar(radius);
      p.selected.scale.setScalar(radius * 1.13);
      p.shield.scale.setScalar(radius * 0.87);
      p.hit.position.y = 0.11;
      p.hit.scale.set(p.length * 0.53, 0.37, Math.max(0.33, p.length * 0.34));
      p.hit.rotation.y = p.heading;
    }
  }
  return {
    sync,
    update,
    pick(raycaster: T.Raycaster) {
      layer.updateMatrixWorld(true);
      return (raycaster.intersectObjects(pickables, false)[0]?.object.userData.shipId as string) ?? null;
    },
    focus: () => (player.busy() ? ((victim ?? active)?.root.position ?? null) : null),
    boundsPoint: (shipId: string) => pieces.get(shipId)?.root.position ?? null,
    busy: player.busy,
    dispose() {
      player.clear();
      barriers.dispose();
      effects.dispose();
      horn.dispose();
      unload();
      kit.dispose();
      layer.removeFromParent();
      layer.clear();
      pieces.clear();
      pickables.length = 0;
    },
  };
}
