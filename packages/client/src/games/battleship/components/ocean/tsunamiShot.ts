import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ShotOutcome } from '@one-games/battleship-shared';
import { painted, tube, type ShotModel } from './shotModel.js';

// Cross-section from the back of the swell, over its curling lip, and down the hollow face.
const profile: readonly [number, number, string][] = [
  [-0.98, 0.018, '#267e9d'],
  [-0.76, 0.18, '#208ba7'],
  [-0.56, 0.48, '#199bb2'],
  [-0.41, 0.8, '#20aabc'],
  [-0.23, 1.06, '#46c1c5'],
  [-0.02, 1.17, '#9ae6db'],
  [0.18, 1.15, '#e7f8dc'],
  [0.33, 1.05, '#e4f9e8'],
  [0.39, 0.9, '#b6efe4'],
  [0.33, 0.83, '#76d7d5'],
  [0.24, 0.92, '#28abb9'],
  [0.11, 0.96, '#238da6'],
  [-0.02, 0.85, '#207b97'],
  [-0.15, 0.58, '#136d91'],
  [-0.11, 0.35, '#147e9c'],
  [0.015, 0.16, '#309db2'],
  [0.26, 0.056, '#65bcc5'],
  [0.6, 0.018, '#84d4d0'],
];

function wavePoint(x: number, y: number, z: number) {
  const u = z / 1.28;
  const tapered = 0.11 + 0.89 * Math.pow(Math.max(0, 1 - u * u), 0.7);
  const curved = 0.16 * u * u + 0.065 * Math.sin(6 * z - 0.62);
  return new THREE.Vector3(
    x * (0.62 + 0.38 * tapered) + curved,
    y * tapered * (1 + 0.06 * Math.cos(z * 8 + 0.1)),
    z,
  );
}

function waveGeometry() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const bands = 38;
  const color = new THREE.Color();
  for (let j = 0; j <= bands; j++) {
    const z = ((j / bands) * 2 - 1) * 1.28;
    for (const [x, y, shade] of profile) {
      positions.push(...wavePoint(x, y, z).toArray());
      color.set(shade);
      color.toArray(colors, colors.length);
    }
  }
  for (let j = 0; j < bands; j++)
    for (let i = 0; i < profile.length - 1; i++) {
      const a = j * profile.length + i,
        b = a + profile.length;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function foamGeometry() {
  const patches: THREE.BufferGeometry[] = [];
  // Overlapping scallops make the bright edge read from both plan and harbor views.
  for (let i = 0; i < 23; i++) {
    const z = -1.17 + i * (2.34 / 22),
      c = wavePoint(0.115, 1.16, z);
    const width = 0.058 + 0.022 * (1 + Math.sin(i * 2.9));
    const part = new THREE.IcosahedronGeometry(1, 1)
      .scale(width * 1.6, width * 0.82, width * 1.2)
      .translate(c.x, c.y + 0.012, c.z);
    patches.push(part);
  }
  for (let i = 0; i < 6; i++) {
    const z = -0.99 + i * 0.4;
    const pts = [
      wavePoint(0.27, 1.04, z),
      wavePoint(0.37, 0.9, z + 0.08),
      wavePoint(0.4, 0.75, z + 0.12),
    ];
    const part = tube(pts, 0.02, 7).toNonIndexed();
    patches.push(part);
  }
  const mesh = mergeGeometries(patches)!;
  patches.forEach((p) => p.dispose());
  return mesh;
}

function trails() {
  const lines: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const points: THREE.Vector3[] = [];
    for (let j = 0; j <= 16; j++) {
      const z = ((j / 16) * 2 - 1) * (1.09 - k * 0.12);
      points.push(
        new THREE.Vector3(
          -0.8 - k * 0.21 - 0.18 * Math.cos(z * 2.45) + 0.037 * Math.sin(5 * z + k),
          0.036,
          z,
        ),
      );
    }
    lines.push(tube(points, 0.013 - k * 0.002, 25));
  }
  const geometry = mergeGeometries(lines)!;
  lines.forEach((g) => g.dispose());
  return geometry;
}

export function createTsunamiShot(): ShotModel {
  const group = new THREE.Group();
  group.name = 'Breaking wave';
  const breaker = new THREE.Group(),
    surface = new THREE.Mesh(
      waveGeometry(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.37,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    );
  const foam = painted(foamGeometry(), '#f0fff2', 0.61);
  breaker.add(surface, foam);
  group.add(breaker);
  const trail = painted(trails(), '#8ccfcf', 0.55);
  group.add(trail);
  const spray = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 5),
    new THREE.MeshBasicMaterial({ color: '#d5f9f3' }),
    14,
  );
  spray.frustumCulled = false;
  group.add(spray);
  const stamp = new THREE.Object3D(),
    point = new THREE.Vector3();
  const droplets = Array.from({ length: 14 }, (_, index) => {
    const across = Math.sin(14.01 * index + 1.4) * 1.1;
    return { seed: (index * 0.61803398875) % 1, across, base: wavePoint(0.23, 1.12, across) };
  });
  function pose(phase: 'flight' | 'impact', progress: number, outcome: ShotOutcome) {
    const approach = phase === 'flight',
      t = Math.sin((progress * Math.PI) / 2);
    const punch = outcome === 'miss' ? 0.82 : 1.04;
    if (approach) {
      breaker.position.set(-2.05 * (1 - progress) - 0.33, 0.018, 0);
      breaker.scale.set(0.75 + 0.25 * t, 0.25 + 0.87 * t, 0.65 + 0.39 * t);
      breaker.rotation.z = 0.075 * (1 - progress);
    } else {
      // The lip rolls over the selected square, then the spent wave fans out there.
      breaker.position.set(-0.33 + 0.52 * t, -0.04 * progress, 0);
      breaker.scale.set(1 + 0.42 * t, Math.pow(1 - progress, 2) * 1.12, 0.99 + 0.28 * t * punch);
      breaker.rotation.z = -0.62 * t;
    }
    breaker.visible = approach || progress < 0.79;
    trail.visible = approach || progress < 0.83;
    trail.position.x = breaker.position.x;
    trail.scale.set(1 + 0.17 * t, 1, breaker.scale.z);
    breaker.updateMatrix();
    spray.count = 0;
    for (const { seed, across, base } of droplets) {
      const life = approach ? (progress * 1.8 + seed) % 1 : progress * 1.35 + seed * 0.25;
      if (life >= 1 || (!approach && progress > 0.85)) continue;
      point.copy(base).applyMatrix4(breaker.matrix);
      const hop = Math.sin(life * Math.PI);
      stamp.position.set(
        point.x + 0.13 + life * (approach ? 0.31 : 0.69),
        point.y + 0.02 + hop * (0.18 + seed * 0.32) * punch,
        point.z + Math.sign(across) * life * 0.18,
      );
      const r = 0.014 + 0.045 * (1 - life) * Math.sin(Math.PI * life);
      stamp.scale.set(r, r * (1.2 + seed), r);
      stamp.updateMatrix();
      spray.setMatrixAt(spray.count++, stamp.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { group, pose };
}
