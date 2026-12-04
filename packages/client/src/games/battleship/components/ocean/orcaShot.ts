import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ShotOutcome } from '@one-games/battleship-shared';
import { painted, type ShotModel } from './shotModel.js';

const TAU = Math.PI * 2;
const NOSE = 0.94;
// Longitudinal stations specify the back, belly and half-beam of the sculpted hull.
const stations = [
  [-1.24, 0.05, 0.045, 0.035],
  [-1.06, 0.075, 0.07, 0.058],
  [-0.84, 0.13, 0.105, 0.088],
  [-0.58, 0.22, 0.166, 0.166],
  [-0.3, 0.3, 0.218, 0.23],
  [0.04, 0.33, 0.255, 0.275],
  [0.31, 0.3, 0.245, 0.273],
  [0.57, 0.25, 0.205, 0.235],
  [0.77, 0.163, 0.139, 0.165],
  [0.9, 0.077, 0.073, 0.09],
  [NOSE, 0.012, 0.012, 0.01],
];
function skinPoint(x: number, a: number, lift = 0) {
  let i = 0;
  while (i < stations.length - 2 && x > stations[i + 1][0]) i++;
  const lo = stations[i],
    hi = stations[i + 1],
    t = THREE.MathUtils.clamp((x - lo[0]) / (hi[0] - lo[0]), 0, 1);
  const sin = Math.sin(a),
    cos = Math.cos(a);
  const depth = THREE.MathUtils.lerp(lo[sin >= 0 ? 1 : 2], hi[sin >= 0 ? 1 : 2], t);
  const beam = THREE.MathUtils.lerp(lo[3], hi[3], t);
  return new THREE.Vector3(x, sin * (depth + lift), cos * (beam + lift));
}
function skin() {
  const pos: number[] = [],
    idx: number[] = [];
  const length = 43,
    around = 32;
  for (let k = 0; k <= length; k++) {
    const x = THREE.MathUtils.lerp(stations[0][0], NOSE, k / length);
    for (let j = 0; j <= around; j++) pos.push(...skinPoint(x, (j * TAU) / around).toArray());
  }
  for (let k = 0; k < length; k++)
    for (let j = 0; j < around; j++) {
      const a = k * (around + 1) + j,
        b = a + around + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

/** An oval patch follows the whale's curved side instead of lying on a flat decal. */
function patch(x: number, a: number, width: number, height: number) {
  const vertices: number[] = [],
    indices: number[] = [];
  vertices.push(...skinPoint(x, a, 0.008).toArray());
  for (let ring = 1; ring <= 3; ring++) {
    for (let n = 0; n < 24; n++) {
      const rad = ring / 3,
        theta = (n * TAU) / 24,
        along = width * rad * Math.cos(theta);
      const point = skinPoint(
        x + along,
        a + height * rad * Math.sin(theta) + along * 0.55 * Math.cos(a),
        0.008,
      );
      vertices.push(...point.toArray());
      const base = 1 + (ring - 1) * 24;
      if (ring === 1) indices.push(0, base + n, base + ((n + 1) % 24));
      else {
        const p = base + n,
          q = base + ((n + 1) % 24);
        indices.push(p - 24, p, q, p - 24, q, q - 24);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function belly() {
  const vertices: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 32; i++) {
    const x = -1.1 + (2.01 * i) / 32;
    // A rising lobe on each flank and a white chin make the marking readable at board scale.
    const side =
      -0.49 + 0.72 * Math.exp(-((x + 0.5) ** 2) / 0.033) + 0.26 * Math.exp(-((x - 0.74) ** 2) / 0.036);
    for (let j = 0; j <= 12; j++) {
      const angle = THREE.MathUtils.lerp(side, -Math.PI - side, j / 12);
      vertices.push(...skinPoint(x, angle, 0.006).toArray());
    }
    if (i < 32)
      for (let j = 0; j < 12; j++) {
        const n = i * 13 + j;
        indices.push(n, n + 1, n + 13, n + 1, n + 14, n + 13);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function blade(outline: [number, number][], thickness: number) {
  const shape = new THREE.Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.019,
    bevelSegments: 2,
    curveSegments: 5,
  }).translate(0, 0, -thickness / 2);
}

export function createOrcaShot(): ShotModel {
  const group = new THREE.Group();
  group.name = 'Breaching orca';
  const nose = new THREE.Group(),
    body = new THREE.Group();
  body.position.x = -NOSE;
  nose.add(body);
  group.add(nose);
  const whale = painted(skin(), '#102432', 0.32);
  body.add(whale);
  const whiteMaterial = new THREE.MeshStandardMaterial({
    color: '#f5f5e7',
    roughness: 0.47,
    side: THREE.DoubleSide,
  });
  body.add(new THREE.Mesh(belly(), whiteMaterial));
  for (const side of [0, 1]) {
    const angle = side === 0 ? 0.48 : Math.PI - 0.48;
    body.add(new THREE.Mesh(patch(0.4, angle, 0.193, 0.385), whiteMaterial));
  }
  // The pale saddle wraps over the shoulders behind the tall dorsal fin.
  const saddle = painted(patch(-0.37, Math.PI / 2, 0.14, 0.91), '#82999a');
  saddle.material.side = THREE.DoubleSide;
  body.add(saddle);
  const dorsal = painted(
    blade(
      [
        [-0.34, 0.23],
        [-0.235, 0.38],
        [-0.17, 0.77],
        [-0.21, 0.94],
        [-0.13, 0.9],
        [0.015, 0.63],
        [0.16, 0.29],
      ],
      0.048,
    ),
    '#101f29',
    0.39,
  );
  body.add(dorsal);
  for (const side of [-1, 1]) {
    const fin = painted(
      blade(
        [
          [0.37, 0],
          [0.27, 0.26],
          [0.04, 0.51],
          [-0.1, 0.53],
          [-0.13, 0.46],
          [-0.005, 0.2],
          [0.09, 0],
        ],
        0.05,
      ),
      '#172f3a',
    );
    fin.rotation.x = side * (Math.PI / 2 + 0.24);
    fin.position.set(0.01, -0.06, side * 0.16);
    body.add(fin);
    const eye = painted(new THREE.SphereGeometry(0.024, 8, 6), '#09131a', 0.16);
    eye.position.copy(skinPoint(0.64, 0.04 + (side < 0 ? Math.PI : 0), 0.014));
    body.add(eye);
  }
  const flukes = new THREE.Group();
  flukes.position.x = -1.17;
  body.add(flukes);
  for (const side of [-1, 1]) {
    const lobe = painted(
      blade(
        [
          [0.11, 0],
          [-0.06, 0.22],
          [-0.31, 0.45],
          [-0.37, 0.47],
          [-0.34, 0.31],
          [-0.19, 0.09],
          [-0.24, 0.005],
        ],
        0.055,
      ),
      '#172d37',
    );
    lobe.rotation.x = (side * Math.PI) / 2;
    flukes.add(lobe);
  }
  const sprayShape = new THREE.SphereGeometry(1, 8, 5),
    spray = new THREE.InstancedMesh(sprayShape, new THREE.MeshBasicMaterial({ color: '#d6f9f4' }), 9);
  spray.frustumCulled = false;
  group.add(spray);
  const tori = [0.012, 0.009].map((r) => new THREE.TorusGeometry(1, r, 5, 40).rotateX(-Math.PI / 2));
  const wake = painted(mergeGeometries([tori[0], tori[1].scale(0.7, 1, 0.7)])!, '#afdfdb');
  tori.forEach((t) => t.dispose());
  group.add(wake);
  const stamp = new THREE.Object3D();
  function pose(phase: 'flight' | 'impact', progress: number, outcome: ShotOutcome) {
    const flying = phase === 'flight',
      depth = outcome === 'miss' ? 0 : 0.23,
      arc = Math.sin(Math.PI * progress);
    if (flying) {
      nose.position.set(
        -2.02 * (1 - progress),
        -0.34 * (1 - progress) + 1.45 * arc + depth * progress,
        0.2 * arc,
      );
      nose.rotation.set(0.52 * arc, -0.08 * arc, 0.88 * Math.cos(Math.PI * progress) - 0.13);
    } else {
      nose.position.set(0.55 * progress, depth - 2.44 * progress, -0.07 * progress);
      nose.rotation.set(-0.12 * progress, 0.07 * progress, -1.01 + 0.52 * progress);
    }
    flukes.rotation.z = 0.18 * Math.sin(2 * Math.PI * progress + (flying ? 0 : Math.PI));
    nose.visible = flying || progress < 0.81;
    wake.position.set(flying ? -1.85 : 0.02, 0.035, flying ? 0.05 : 0);
    const radius = flying ? 0.2 + 0.4 * Math.min(1, progress * 1.8) : 0.43 + 0.64 * progress;
    wake.scale.set(radius, 0.7, radius * 0.63);
    wake.visible = flying ? progress > 0.04 && progress < 0.6 : progress < 0.9;
    spray.count = 0;
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9,
        life = flying ? 1.72 * progress : progress * 1.37;
      if (life >= 1) break;
      const radius = (0.3 + 0.45 * life) * (i % 2 ? 0.8 : 1);
      stamp.position.set(
        wake.position.x + Math.cos(a) * radius,
        0.11 + Math.sin(life * Math.PI) * (0.25 + 0.17 * (i % 3)),
        Math.sin(a) * radius * 0.63,
      );
      stamp.scale.setScalar((1 - life) * (0.034 + 0.008 * (i % 3)));
      stamp.scale.y *= 1.6;
      stamp.updateMatrix();
      spray.setMatrixAt(spray.count++, stamp.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { group, pose };
}
