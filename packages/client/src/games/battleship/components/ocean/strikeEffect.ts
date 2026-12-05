import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLEET_SPEC, type AircraftType, type ShotStyle } from '@one-games/battleship-shared';
import { createPlaneShot } from './planeShot.js';
import { createIcebergShot } from './icebergShot.js';
import { createTsunamiShot } from './tsunamiShot.js';
import { createOctopusShot } from './octopusShot.js';
import { createPirateShot } from './pirateShot.js';
import { createOrcaShot } from './orcaShot.js';
import { createMegalodonShot } from './megalodonShot.js';
import { disposeShotModel, type ShotModel } from './shotModel.js';
import { hullBurstProgress, strikeProgress, type ChartStrike } from '../shotPresentation.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const MAX_LENGTH = Math.max(...FLEET_SPEC.map((ship) => ship.length));

const colors = {
  brass: new THREE.Color('#ffcf86'),
  ivory: new THREE.Color('#fff8ca'),
  lemon: new THREE.Color('#ffe36d'),
  orange: new THREE.Color('#ff9445'),
  coral: new THREE.Color('#ef594b'),
  mist: new THREE.Color('#bbd4ce'),
  smoke: new THREE.Color('#67848b'),
  foam: new THREE.Color('#e6ffff'),
  seaGlass: new THREE.Color('#7fe9e9'),
  lagoon: new THREE.Color('#33caca'),
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A little enamel game piece. Its local origin is its nose, pointing down the Y axis. */
function missileGeometry() {
  const pieces: THREE.BufferGeometry[] = [];
  function paint(source: THREE.BufferGeometry, shade: string) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (source !== geometry) source.dispose();
    geometry.deleteAttribute('uv');
    const color = new THREE.Color(shade);
    const count = geometry.getAttribute('position').count;
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    pieces.push(geometry);
  }
  function band(bottom: number, top: number, start: number, end: number, shade: string) {
    paint(
      new THREE.CylinderGeometry(top, bottom, end - start, 16).translate(0, (start + end) / 2, 0),
      shade,
    );
  }
  band(0.014, 0.158, 0, 0.245, '#f46b55');
  band(0.159, 0.175, 0.245, 0.326, '#fff0cd');
  band(0.174, 0.165, 0.326, 0.71, '#ec6150');
  band(0.165, 0.158, 0.71, 0.765, '#ffdda2');
  band(0.158, 0.12, 0.765, 0.89, '#386b74');
  band(0.123, 0.126, 0.87, 0.925, '#294957');

  const fin = new THREE.Shape();
  fin.moveTo(0.11, 0.49);
  fin.lineTo(0.32, 0.78);
  fin.lineTo(0.334, 0.985);
  fin.lineTo(0.22, 0.963);
  fin.lineTo(0.115, 0.843);
  fin.closePath();
  for (let i = 0; i < 4; i++) {
    const wing = new THREE.ExtrudeGeometry(fin, {
      depth: 0.038,
      bevelEnabled: false,
      curveSegments: 1,
    });
    paint(wing.translate(0, 0, -0.019).rotateY((i * TAU) / 4 + 0.21), '#389ca2');
  }
  const result = mergeGeometries(pieces)!;
  for (const piece of pieces) piece.dispose();
  return result;
}

/** Open, scalloped rim of the splash, fading from turquoise at the base to white tips. */
function splashCrownGeometry() {
  const positions: number[] = [],
    shades: number[] = [];
  const segments = 24;
  function vertex(i: number, top: boolean) {
    const angle = (i * TAU) / segments;
    const pointed = i % 2 === 0;
    const radius = top ? (pointed ? 1 : 0.82) : 0.47;
    const y = top ? (pointed ? 0.8 + 0.21 * Math.sin(angle * 3) : 0.33) : 0;
    positions.push(radius * Math.cos(angle), y, radius * Math.sin(angle));
    (top && pointed ? colors.foam : top ? colors.seaGlass : colors.lagoon).toArray(
      shades,
      shades.length,
    );
  }
  for (let i = 0; i < segments; i++) {
    vertex(i, false);
    vertex(i, true);
    vertex(i + 1, true);
    vertex(i, false);
    vertex(i + 1, true);
    vertex(i + 1, false);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Short-lived star flash on the leading edge of the expanding billows. */
function flashGeometry() {
  const positions: number[] = [],
    rgb: number[] = [];
  const segments = 16;
  for (let i = 0; i < segments; i++) {
    positions.push(0, 0.67, 0);
    colors.ivory.toArray(rgb, rgb.length);
    for (const j of [i + 1, i]) {
      const a = (j * TAU) / segments;
      const tip = j % 2 === 0;
      const radius = tip ? 1 : 0.39;
      positions.push(Math.cos(a) * radius, tip ? 0 : 0.19, Math.sin(a) * radius);
      (tip ? colors.orange : colors.lemon).toArray(rgb, rgb.length);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const createActor = {
  iceberg: createIcebergShot,
  tsunami: createTsunamiShot,
  orca: createOrcaShot,
  octopus: createOctopusShot,
  pirate: createPirateShot,
  megalodon: createMegalodonShot,
} satisfies Record<Exclude<ShotStyle, 'missile' | 'plane'>, () => ShotModel>;

export function createStrikeEffect(size: number) {
  const group = new THREE.Group();
  group.name = 'Active chart strike';
  group.visible = false;
  let model: { style: Exclude<ShotStyle, 'missile'>; aircraft?: AircraftType; actor: ShotModel } | undefined;

  function disposeActor() {
    if (!model) return;
    group.remove(model.actor.group);
    disposeShotModel(model.actor.group);
    model = undefined;
  }

  const coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.17 });
  const rocket = new THREE.Mesh(missileGeometry(), coat);
  rocket.name = 'Diving game piece';
  group.add(rocket);

  const crown = new THREE.Mesh(
    splashCrownGeometry(),
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  crown.name = 'Water crown';
  group.add(crown);

  type PoolMaterial = THREE.MeshBasicMaterial | THREE.MeshLambertMaterial;
  const pools: THREE.InstancedMesh<THREE.BufferGeometry, PoolMaterial>[] = [];
  function pool(
    name: string,
    geometry: THREE.BufferGeometry,
    count: number,
    order: number,
    shaded = false,
  ) {
    const material = shaded
      ? new THREE.MeshLambertMaterial({ emissive: '#2d1a10', emissiveIntensity: 0.45 })
      : new THREE.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          vertexColors: geometry.hasAttribute('color'),
        });
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    pools.push(mesh);
    group.add(mesh);
    return mesh;
  }

  const rings = pool(
    'Surface ripples',
    new THREE.RingGeometry(0.935, 1, 48).rotateX(-Math.PI / 2),
    MAX_LENGTH * 2 + 2,
    3,
  );
  const sparks = pool('Spark and spray accents', new THREE.OctahedronGeometry(1), MAX_LENGTH * 8, 5);
  const clouds = pool(
    'Foam, smoke and fire',
    new THREE.IcosahedronGeometry(1, 1),
    MAX_LENGTH * 7,
    4,
    true,
  );
  const flashes = pool('Impact flashes', flashGeometry(), MAX_LENGTH, 6);
  const white = new THREE.Color(0xffffff);
  const pose = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const half = size / 2;
  const plumeColor = new THREE.Color();
  const hotShades = [colors.lemon, colors.orange, colors.coral];
  const randomAngle = (strike: ChartStrike) => (strike.row * 0.741 + strike.col * 1.342) % TAU;

  function instance(
    mesh: typeof rings,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: THREE.Color,
    along?: THREE.Vector3,
  ) {
    if (sx <= 0 || sy <= 0 || sz <= 0) return;
    pose.position.set(x, y, z);
    pose.scale.set(sx, sy, sz);
    if (along) pose.quaternion.setFromUnitVectors(UP, along);
    else pose.quaternion.identity();
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    mesh.setColorAt(mesh.count, color);
    mesh.count++;
  }
  function ring(x: number, z: number, radius: number, shade: THREE.Color, y = 0.052) {
    instance(rings, x, y, z, radius, 1, radius, shade);
  }

  function centerFlight(x: number, z: number, p: number) {
    const remaining = 1 - p;
    const side = x > 0 ? -1 : 1;
    const end = z > 0 ? -1 : 1;
    const arc = Math.sin(Math.PI * remaining);
    pose.position.set(
      x + side * (1.2 * remaining + 0.16 * arc),
      0.09 + remaining * (3.02 + 0.76 * p),
      z + end * (1.72 * remaining + 0.13 * arc),
    );
    direction
      .set(
        -side * (1.2 + 0.16 * Math.PI * Math.cos(Math.PI * remaining)),
        -2.26 - 1.52 * p,
        -end * (1.72 + 0.13 * Math.PI * Math.cos(Math.PI * remaining)),
      )
      .normalize();
  }

  function flight(x: number, z: number, p: number) {
    centerFlight(x, z, p);
    rocket.position.copy(pose.position);
    rocket.quaternion.setFromUnitVectors(DOWN, direction);
    rocket.visible = true;
    // Short, pearly exhaust puffs follow the painted piece as it descends.
    for (let i = 0; i < 4; i++) {
      const t = 1.0 + i * 0.21;
      const r = (0.113 - i * 0.018) * (1 + 0.13 * Math.sin(15 * p + i));
      instance(
        clouds,
        rocket.position.x - direction.x * t,
        rocket.position.y - direction.y * t,
        rocket.position.z - direction.z * t,
        r,
        r * (i === 0 ? 1.9 : 1.12),
        r,
        i === 0 ? colors.ivory : i === 1 ? colors.seaGlass : colors.mist,
      );
    }
    ring(x, z, mix(0.63, 0.4, p), colors.brass);
    ring(x, z, 0.24, colors.ivory);
    rings.material.opacity = mix(0.5, 0.95, p);
  }

  function miss(x: number, z: number, t: number, phase: number) {
    const decay = 1 - t,
      hop = Math.sin(Math.PI * t);
    crown.visible = true;
    crown.position.set(x, 0.05, z);
    crown.scale.set(0.2 + 0.47 * t, 0.75 * hop + 0.27 * decay, 0.2 + 0.47 * t);
    crown.material.opacity = decay;
    ring(x, z, 0.22 + 0.72 * t, colors.foam);
    ring(x, z, 0.12 + 0.58 * t, colors.seaGlass);
    rings.material.opacity = decay * 0.93;
    for (let i = 0; i < 11; i++) {
      const a = phase + (TAU * i) / 11;
      const reach = (0.33 + 0.47 * t) * (i % 2 ? 0.79 : 1.0);
      const height = 0.12 + hop * (i % 2 ? 0.67 : 1.13);
      const w = (0.057 + 0.025 * (i % 3)) * Math.sqrt(decay);
      direction.set(0.48 * Math.cos(a), 1, 0.48 * Math.sin(a)).normalize();
      instance(
        sparks,
        x + Math.cos(a) * reach,
        height,
        z + Math.sin(a) * reach,
        w,
        w * (i % 2 ? 1.65 : 2.45),
        w,
        i % 3 ? colors.seaGlass : colors.foam,
        direction,
      );
    }
  }

  function burst(x: number, z: number, t: number, angle: number, vessel: boolean) {
    if (t < 0 || t >= 1) return;
    const decay = 1 - t;
    const height = (vessel ? 0.51 : 0.29) + 0.57 * t;
    const size = Math.pow(decay, 0.67) * (0.76 + Math.sin(Math.PI * Math.min(1, t * 2.6)) * 0.3);
    const cooling = THREE.MathUtils.smoothstep(t, 0.47, 0.81);
    if (t < 0.5) {
      const flash = (1 - 2 * t) * (vessel ? 0.88 : 0.8);
      instance(flashes, x, height + 0.38, z, flash, flash * 0.76, flash, white);
    }
    ring(x, z, 0.32 + 0.56 * t, colors.brass);
    // Hot core and scalloped outer billows, cooling to smoke as they rise.
    instance(
      clouds,
      x,
      height + 0.09,
      z,
      size * 0.32,
      size * 0.55,
      size * 0.32,
      plumeColor.lerpColors(colors.ivory, colors.mist, cooling),
    );
    for (let i = 0; i < 5; i++) {
      const a = angle + (i * TAU) / 5;
      const distance = 0.22 + 0.27 * t;
      const r = size * (0.23 + 0.07 * (i % 2));
      instance(
        clouds,
        x + Math.cos(a) * distance,
        height + (i % 2) * 0.14,
        z + Math.sin(a) * distance,
        r,
        r * 1.17,
        r,
        plumeColor.lerpColors(hotShades[i % 3], i % 2 ? colors.smoke : colors.mist, cooling),
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = angle + (TAU * i) / 8;
      const lift = i % 3 === 0 ? 0.93 : 0.46;
      const spread = 0.23 + t * (i % 2 ? 0.69 : 0.9);
      const r = decay * (i % 2 ? 0.06 : 0.086);
      direction.set(Math.cos(a), lift, Math.sin(a)).normalize();
      instance(
        sparks,
        x + Math.cos(a) * spread,
        height + lift * Math.sin(t * Math.PI),
        z + Math.sin(a) * spread,
        r,
        r * 3.2,
        r,
        i % 2 ? colors.brass : colors.ivory,
        direction,
      );
    }
  }

  function impact(strike: ChartStrike, x: number, z: number, p: number) {
    const phase = randomAngle(strike);
    if (strike.outcome === 'miss') {
      miss(x, z, p, phase);
      return;
    }
    const ship = strike.outcome === 'sunk' ? strike.ship : undefined;
    rings.material.opacity = 0.87 * (1 - p * p);
    if (!ship) {
      burst(x, z, p, phase, false);
      return;
    }
    const horizontal = ship.orientation === 'H';
    const hitIndex = horizontal ? strike.col - ship.origin.col : strike.row - ship.origin.row;
    for (let i = 0; i < ship.length; i++) {
      const d = Math.abs(i - hitIndex) / Math.max(1, ship.length - 1);
      const delay = d * 0.35;
      burst(
        ship.origin.col + (horizontal ? i : 0) + 0.5 - half,
        ship.origin.row + (horizontal ? 0 : i) + 0.5 - half,
        (p - delay) / (1 - delay),
        phase + i * 0.85,
        true,
      );
    }
  }

  return {
    group,
    update(strike: ChartStrike | undefined, now: number, reduced: boolean) {
      if (!strike) {
        group.visible = false;
        return;
      }
      const { phase, progress } = strikeProgress(strike, now);
      if (phase !== 'flight' && phase !== 'impact') {
        group.visible = false;
        return;
      }
      group.visible = true;
      rocket.visible = false;
      crown.visible = false;
      for (const mesh of pools) {
        mesh.count = 0;
        mesh.material.opacity = 1;
      }

      const x = strike.col + 0.5 - half,
        z = strike.row + 0.5 - half;
      const style = strike.style ?? 'missile';
      if (style === 'missile') {
        if (model) model.actor.group.visible = false;
      } else {
        const aircraft = style === 'plane' ? (strike.aircraft ?? 'b-52') : undefined;
        if (model?.style !== style || model.aircraft !== aircraft) {
          disposeActor();
          const actor = style === 'plane' ? createPlaneShot(aircraft) : createActor[style]();
          model = { style, aircraft, actor };
          group.add(model.actor.group);
        }
        const actor = model.actor;
        actor.group.visible = true;
        actor.group.position.set(x, 0, z);
        // A vertical bite crosses either ship axis diagonally. Travelling pieces enter from the board interior.
        actor.group.rotation.y =
          style === 'megalodon' ? -0.77 : x === 0 && z === 0 ? -0.22 : Math.atan2(-z, x);
        const fixedPose = phase === 'flight' ? 0.6 : 0.24;
        actor.pose(phase, reduced ? fixedPose : progress, strike.outcome);
      }
      if (reduced) {
        const color =
          phase === 'flight' ? colors.brass : strike.outcome === 'miss' ? colors.seaGlass : colors.coral;
        ring(x, z, 0.42, color);
        if (phase === 'impact' && strike.outcome === 'sunk' && strike.ship) {
          const ship = strike.ship;
          const horizontal = ship.orientation === 'H';
          for (let i = 0; i < ship.length; i++) {
            ring(
              ship.origin.col + (horizontal ? i : 0) + 0.5 - half,
              ship.origin.row + (horizontal ? 0 : i) + 0.5 - half,
              0.54,
              color,
            );
          }
        }
      } else if (phase === 'flight') {
        if (style === 'missile') flight(x, z, progress);
        else if (style !== 'megalodon') {
          ring(x, z, mix(0.56, 0.38, progress), style === 'plane' ? colors.brass : colors.seaGlass);
          rings.material.opacity = mix(0.43, 0.9, progress);
        }
      } else if (style === 'megalodon' || style === 'octopus' || style === 'pirate') {
        // Show the jaws, tentacle, or boarding party making contact before the hull burst.
        const rim = strike.outcome === 'miss' ? colors.foam : colors.coral;
        ring(x, z, 0.69 + 0.5 * progress, rim);
        rings.material.opacity = 0.85 * (1 - progress);
        const afterContact = hullBurstProgress(style, progress);
        if (afterContact > 0 && strike.outcome !== 'miss') impact(strike, x, z, afterContact);
      } else if (style === 'iceberg' && strike.outcome === 'miss') {
        // Quiet water and small bubbles surround ice slipping under the surface.
        // Other misses break the surface and use the larger water crown.
        ring(x, z, 0.26 + progress * 0.86, colors.foam);
        ring(x, z, 0.18 + progress * 0.54, colors.seaGlass);
        rings.material.opacity = (1 - progress) * 0.84;
      } else {
        impact(strike, x, z, progress);
      }

      for (const mesh of pools) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      disposeActor();
      rocket.geometry.dispose();
      coat.dispose();
      crown.geometry.dispose();
      crown.material.dispose();
      for (const mesh of pools) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
      group.clear();
    },
  };
}
