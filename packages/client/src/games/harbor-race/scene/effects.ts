import * as T from 'three';
import { createOrcaShot } from '../../battleship/components/ocean/orcaShot.js';
import { createOctopusShot } from '../../battleship/components/ocean/octopusShot.js';
import { disposeShotModel } from '../../battleship/components/ocean/shotModel.js';
import type { ConcreteCaptureStyle } from '@one-games/harbor-race-shared';

type Show = ConcreteCaptureStyle | 'launch' | 'dock' | 'win' | 'shield' | 'shield-break';
const TAU = Math.PI * 2;
const clamp = (x: number) => T.MathUtils.clamp(x, 0, 1);

function block(parent: T.Object3D, geometry: T.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const model = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color, roughness: 0.49, metalness: 0.12 }),
  );
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}
const rod = (r: number, h: number) => new T.CylinderGeometry(r, r, h, 12);
const box = (x: number, y: number, z: number) => new T.BoxGeometry(x, y, z);

function rodBetween(parent: T.Object3D, a: T.Vector3, b: T.Vector3, radius: number, color: string) {
  const part = block(parent, rod(radius, a.distanceTo(b)), color);
  part.position.lerpVectors(a, b, 0.5);
  part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return part;
}

function shimmer(parent: T.Group, color: string, x = 0, z = 0) {
  const mat = new T.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const wave = new T.Mesh(new T.RingGeometry(0.91, 1, 46).rotateX(-Math.PI / 2), mat);
  wave.position.set(x, 0.032, z);
  parent.add(wave);
  return (p: number, span: number, strength = 1) => {
    wave.visible = p >= 0 && p < 1;
    if (!wave.visible) return;
    const radius = 0.12 + p * span;
    wave.scale.set(radius, 1, radius * 0.82);
    mat.opacity = (1 - p) * strength;
  };
}

/** A small burst made from one draw call, with deterministic strands and no per-frame allocations. */
function burst(parent: T.Object3D, count: number, palette: string[], origin: T.Vector3, spread: number) {
  const m = new T.MeshBasicMaterial();
  const pieces = new T.InstancedMesh(new T.OctahedronGeometry(1), m, count);
  pieces.frustumCulled = false;
  parent.add(pieces);
  const dot = new T.Object3D(),
    tint = new T.Color(),
    tangent = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) pieces.setColorAt(i, tint.set(palette[i % palette.length]));
  return (age: number, firework = false) => {
    pieces.visible = age > 0 && age < 1;
    if (!pieces.visible) return;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996,
        height = 0.32 + (i % 7) / 8;
      const dist = spread * (0.24 + (i % 5) / 7) * age;
      if (firework) {
        const vertical = 1 - (2 * (i + 0.5)) / count;
        const radial = Math.sqrt(1 - vertical * vertical);
        const flight = spread * (1 - (1 - age) * (1 - age)),
          dx = Math.cos(angle) * radial,
          dz = Math.sin(angle) * radial;
        dot.position.set(
          origin.x + dx * flight,
          origin.y + vertical * flight - 0.37 * age * age,
          origin.z + dz * flight,
        );
        tangent.set(dx, vertical - 0.48 * age, dz).normalize();
        dot.quaternion.setFromUnitVectors(up, tangent);
        const width = 0.036 * (1 - age * 0.78);
        dot.scale.set(width, 0.1 + 0.12 * Math.sin(age * Math.PI), width);
      } else {
        dot.position.set(
          origin.x + Math.cos(angle) * dist,
          origin.y + spread * Math.sin(Math.PI * age) * height,
          origin.z + Math.sin(angle) * dist,
        );
        const size = 0.052 * (1 - age * 0.7);
        dot.scale.set(size, size * 1.43, size);
        dot.rotation.set(i * 0.7 + age, 0, angle + age * 1.4);
      }
      dot.updateMatrix();
      pieces.setMatrixAt(i, dot.matrix);
    }
    pieces.instanceMatrix.needsUpdate = true;
  };
}

function makeLaunch(group: T.Group, color: string) {
  const leaves: T.Group[] = [];
  for (const sign of [-1, 1]) {
    const side = new T.Group();
    side.position.z = 0.44 * sign;
    group.add(side);
    block(side, rod(0.071, 0.43), '#f6ead4', 0, 0.215);
    block(side, rod(0.078, 0.1), color, 0, 0.26);
    block(side, new T.SphereGeometry(0.079, 12, 8), '#d4a452', 0, 0.45);
    const leaf = new T.Group();
    leaf.position.y = 0.28;
    side.add(leaf);
    leaves.push(leaf);
    for (let n = 0; n < 4; n++)
      block(leaf, box(0.044, 0.063, 0.09), n % 2 ? '#f6eacb' : color, 0, 0, -sign * (n + 0.5) * 0.09);
  }
  const r1 = shimmer(group, '#fff6d3'),
    r2 = shimmer(group, '#ebffff');
  const spray = burst(group, 13, ['#eafff3', '#fff6d3', '#8ad6d5'], new T.Vector3(), 0.83);
  return (p: number) => {
    leaves.forEach((g, i) => {
      g.rotation.y = (i ? 1 : -1) * Math.PI * 0.51 * clamp(p / 0.4);
    });
    r1(p, 1.08);
    r2((p - 0.18) / 0.82, 0.91);
    spray((p - 0.15) / 0.85);
    group.scale.y = Math.min(1, 0.15 + p * 8, (1 - p) * 10);
  };
}

function makeBroadside(group: T.Group) {
  const toy = new T.Group();
  toy.position.set(-0.73, 0.21, 0.19);
  group.add(toy);
  block(toy, box(0.3, 0.095, 0.3), '#aa7950', 0, 0.11);
  for (const sign of [-1, 1]) {
    const wheel = block(toy, rod(0.095, 0.04), '#ba954f', 0, 0.1, sign * 0.17);
    wheel.rotation.x = Math.PI / 2;
  }
  const barrel = block(toy, new T.CylinderGeometry(0.097, 0.12, 0.46, 14), '#3a5358', 0.09, 0.23);
  barrel.rotation.z = -1.25;
  const rim = block(toy, new T.TorusGeometry(0.099, 0.019, 6, 16), '#d7b46b', 0.305, 0.302);
  rim.rotation.y = Math.PI / 2;
  const flash = block(toy, new T.IcosahedronGeometry(0.13), '#ffbd47', 0.38, 0.34);
  const ball = block(group, new T.SphereGeometry(0.083, 14, 9), '#3d5661');
  const spark = burst(group, 20, ['#ffd773', '#fff1b7', '#f68b62'], new T.Vector3(0, 0.18, 0), 0.81);
  const wash = shimmer(group, '#fff1c8');
  return (p: number) => {
    const flight = clamp((p - 0.13) / 0.33);
    toy.visible = p < 0.55;
    toy.position.x = -0.73 - Math.sin(flight * Math.PI) * 0.07;
    flash.visible = p > 0.08 && p < 0.24;
    flash.scale.setScalar(Math.max(0.1, Math.sin(Math.PI * clamp((p - 0.08) / 0.16))));
    ball.visible = p > 0.13 && p < 0.48;
    ball.position.set(
      -0.41 * (1 - flight),
      0.2 + 0.31 * (1 - flight) + 0.3 * Math.sin(flight * Math.PI),
      0.19 * (1 - flight),
    );
    spark((p - 0.43) / 0.49);
    wash((p - 0.43) / 0.54, 0.78);
  };
}

function makeCrane(group: T.Group, color: string) {
  const frame = new T.Group();
  group.add(frame);
  const gold = '#e7b458',
    iron = '#5d746d';
  block(frame, box(0.48, 0.13, 0.48), iron, -0.68, 0.07, -0.42);
  const a = new T.Vector3(-0.68, 0.15, -0.42),
    b = new T.Vector3(-0.58, 1.2, -0.4),
    c = new T.Vector3(0.05, 1.55, 0);
  rodBetween(frame, a, b, 0.07, gold);
  rodBetween(frame, b, c, 0.055, gold);
  rodBetween(frame, new T.Vector3(-0.72, 0.18, -0.3), new T.Vector3(-0.65, 1.08, -0.29), 0.037, gold);
  rodBetween(frame, new T.Vector3(-0.82, 0.55, -0.44), c, 0.016, iron);
  block(frame, box(0.26, 0.22, 0.23), color, -0.63, 0.43, -0.42);
  block(frame, box(0.13, 0.1, 0.25), '#a7d1ce', -0.55, 0.47, -0.42);
  const cable = block(frame, rod(0.012, 1), '#476069', c.x, 0, c.z);
  const magnet = block(frame, box(0.23, 0.1, 0.19), gold, c.x, 0, c.z);
  const light = shimmer(group, '#f6ce75');
  return (p: number) => {
    const grip = clamp((p - 0.12) / 0.2),
      lift = clamp((p - 0.32) / 0.33);
    const bottom = 0.76 - 0.38 * grip + 0.66 * lift;
    cable.scale.y = c.y - bottom;
    cable.position.y = (c.y + bottom) / 2;
    magnet.position.y = bottom;
    frame.scale.y = Math.min(1, 0.12 + 10 * p, Math.max(0.01, (1 - p) * 6));
    light((p - 0.28) / 0.62, 0.68, 0.7);
  };
}

function makeFinish(group: T.Group, color: string, win: boolean) {
  const coneMat = new T.MeshBasicMaterial({
    color: '#ffda8e',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const light = new T.Mesh(new T.ConeGeometry(win ? 0.95 : 0.55, 2.3, 32, 1, true), coneMat);
  light.position.y = 1.16;
  group.add(light);
  const origins = win
    ? [
        [-0.94, 2.08, -0.28],
        [0.89, 2.48, 0.08],
        [0.03, 2.94, -0.5],
      ]
    : [[0, 0.55, 0]];
  const fireworks = origins.map((o, i) =>
    burst(
      group,
      win ? 29 : 18,
      ['#ffe49b', color, '#f8f2d8', '#71d4c9', '#e89266'],
      new T.Vector3(...(o as [number, number, number])),
      win ? 1.23 : 0.65 + i * 0.12,
    ),
  );
  const wake = shimmer(group, '#ffd577');
  return (p: number) => {
    coneMat.opacity = Math.sin(p * Math.PI) * 0.18;
    fireworks.forEach((spark, i) => spark((p - i * 0.16) / (0.68 - i * 0.05), true));
    wake(p, win ? 1.47 : 0.85);
  };
}

export function createRaceEffects(parent: T.Object3D) {
  let active: T.Group | null = null,
    paint: ((phase: number) => void) | null = null;
  function clear() {
    if (active) {
      active.removeFromParent();
      disposeShotModel(active);
    }
    active = null;
    paint = null;
  }
  return {
    play(kind: Show, at: T.Vector3, direction: number, color: string, reduced: boolean) {
      clear();
      active = new T.Group();
      active.name = 'Harbor Race ' + kind;
      active.position.copy(at);
      active.rotation.y = direction;
      parent.add(active);
      if (reduced) {
        const ring = shimmer(active, color);
        paint = (p) => ring(p, 0.62, 0.87);
      } else if (kind === 'orca' || kind === 'kraken') {
        const animal = kind === 'orca' ? createOrcaShot() : createOctopusShot();
        animal.group.scale.setScalar(kind === 'orca' ? 0.77 : 0.86);
        active.add(animal.group);
        const split = kind === 'orca' ? 0.52 : 0.55;
        paint = (p) =>
          animal.pose(
            p < split ? 'flight' : 'impact',
            p < split ? p / split : (p - split) / (1 - split),
            'hit',
          );
      } else if (kind === 'launch') paint = makeLaunch(active, color);
      else if (kind === 'broadside') paint = makeBroadside(active);
      else if (kind === 'crane') paint = makeCrane(active, color);
      else if (kind === 'win' || kind === 'dock') paint = makeFinish(active, color, kind === 'win');
      else {
        const spray = burst(
          active,
          kind === 'ram' ? 24 : 14,
          [color, '#f8efbe', '#ccffff'],
          new T.Vector3(0, 0.08, 0),
          0.95,
        );
        const wave = shimmer(active, '#cffffa');
        paint = (p) => {
          const age = kind === 'ram' ? (p - 0.24) / 0.66 : p;
          spray(age);
          wave(age, 0.93);
        };
      }
      paint(0);
    },
    pose(progress: number) {
      paint?.(progress);
    },
    clear,
    dispose: clear,
  };
}
