import * as THREE from 'three';

type Point = readonly [number, number];
type Vertex = readonly [number, number, number];

const deepIce = ['#0e5f89', '#166b99', '#297ba5', '#174e80'];
const exposedIce = ['#3799c7', '#79c5e8', '#2786b4', '#88d6ec', '#47a3ca'];
const snow = ['#bce4ff', '#f4faff', '#8ac9f3', '#dcefff', '#78b6e1'];

// These outlines tessellate a single irregular iceberg. Their shared edges form the fissures.
const pieces: { outline: Point[]; summit: Point; height: number }[] = [
  {
    outline: [
      [-0.79, -0.11],
      [-0.65, -0.36],
      [-0.42, -0.48],
      [-0.2, -0.48],
      [-0.12, -0.1],
      [-0.31, 0.15],
      [-0.17, 0.48],
      [-0.46, 0.4],
      [-0.73, 0.2],
    ],
    summit: [-0.43, -0.13],
    height: 0.77,
  },
  {
    outline: [
      [-0.2, -0.48],
      [0.105, -0.5],
      [0.35, -0.42],
      [0.27, -0.18],
      [0.18, 0.09],
      [0.34, 0.43],
      [0.09, 0.52],
      [-0.17, 0.48],
      [-0.31, 0.15],
      [-0.12, -0.1],
    ],
    summit: [0.015, 0.065],
    height: 1.04,
  },
  {
    outline: [
      [0.35, -0.42],
      [0.59, -0.35],
      [0.76, -0.17],
      [0.79, 0.035],
      [0.67, 0.27],
      [0.51, 0.38],
      [0.34, 0.43],
      [0.18, 0.09],
      [0.27, -0.18],
    ],
    summit: [0.485, -0.035],
    height: 0.69,
  },
];

function sculptIce(outline: Point[], summit: Point, height: number, index: number) {
  let cx = 0,
    cz = 0;
  for (const [x, z] of outline) {
    cx += x;
    cz += z;
  }
  cx /= outline.length;
  cz /= outline.length;
  const positions: number[] = [],
    colors: number[] = [];
  const tint = new THREE.Color();
  function tri(a: Vertex, b: Vertex, c: Vertex, color: string) {
    positions.push(...a, ...b, ...c);
    tint.set(color);
    for (let i = 0; i < 3; i++) tint.toArray(colors, colors.length);
  }
  function ring(scale: number, bias: number, y: (i: number) => number): Vertex[] {
    return outline.map(([x, z], i) => [
      (x - cx) * scale + (summit[0] - cx) * bias,
      y(i),
      (z - cz) * scale + (summit[1] - cz) * bias,
    ]);
  }
  const lower = ring(0.86, 0.07, () => -0.33);
  const lip = ring(0.99, 0, (i) => 0.005 + 0.025 * Math.cos(i * 2.3));
  const shelf = ring(0.91, 0.05, (i) => height * (0.19 + 0.062 * Math.sin(1.61 * i + index)));
  const slope = ring(0.66, 0.19, (i) => height * (0.36 + 0.14 * Math.cos(i * 1.26 - index)));
  const ridge = ring(0.23, 0.72, (i) => height * (0.73 + 0.095 * Math.sin(0.91 * i + index)));
  const peak: Vertex = [summit[0] - cx, height, summit[1] - cz];
  for (let i = 0; i < outline.length; i++) {
    const n = (i + 1) % outline.length;
    const swatch = i * 3 + index;
    tri(lower[i], lip[i], lip[n], deepIce[swatch % deepIce.length]);
    tri(lower[i], lip[n], lower[n], deepIce[(swatch + 1) % deepIce.length]);
    tri(lip[i], shelf[i], shelf[n], exposedIce[swatch % exposedIce.length]);
    tri(lip[i], shelf[n], lip[n], exposedIce[(swatch + 2) % exposedIce.length]);
    tri(shelf[i], slope[i], slope[n], exposedIce[(swatch + 1) % exposedIce.length]);
    tri(shelf[i], slope[n], shelf[n], exposedIce[(swatch + 3) % exposedIce.length]);
    tri(slope[i], ridge[i], ridge[n], snow[swatch % snow.length]);
    tri(slope[i], ridge[n], slope[n], snow[(swatch + 2) % snow.length]);
    tri(ridge[i], peak, ridge[n], snow[(swatch + 1) % snow.length]);
    tri([0, -0.33, 0], lower[i], lower[n], deepIce[swatch % deepIce.length]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.46,
      metalness: 0.035,
      emissive: '#183868',
      emissiveIntensity: 0.37,
    }),
  );
  mesh.name = 'Fractured glacial slab ' + (index + 1);
  return { mesh, cx, cz };
}

function wakeRibbons() {
  const positions: number[] = [];
  for (const side of [-1, 1])
    for (let lane = 0; lane < 2; lane++) {
      const segments = 22;
      function point(i: number, outer: boolean): Vertex {
        const t = i / segments;
        const x = 0.69 - 1.95 * t - 0.16 * lane;
        const z = 0.12 + 0.55 * (1 - Math.exp(-4.2 * t)) + 0.06 * lane + 0.049 * Math.sin(t * 6 + lane);
        const width = 0.022 * (0.13 + Math.sin(Math.PI * t)) * (lane ? 0.61 : 1);
        return [x, 0.043, side * (z + (outer ? width : 0))];
      }
      for (let i = 0; i < segments; i++) {
        positions.push(
          ...point(i, false),
          ...point(i, true),
          ...point(i + 1, true),
          ...point(i, false),
          ...point(i + 1, true),
          ...point(i + 1, false),
        );
      }
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const wake = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: '#c2f6ee',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  wake.name = 'Twin foam wakes';
  return wake;
}

export function createIcebergShot() {
  const group = new THREE.Group(),
    berg = new THREE.Group();
  group.name = 'Drifting iceberg';
  const slabs = pieces.map(({ outline, summit, height }, i) => sculptIce(outline, summit, height, i));
  for (const { mesh } of slabs) berg.add(mesh);
  const wake = wakeRibbons();
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1, 52).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#c1f5ed', transparent: true, depthWrite: false }),
  );
  foam.name = 'Displaced water';
  foam.position.y = 0.049;
  group.add(wake, berg, foam);
  const looseIce = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(1),
    new THREE.MeshStandardMaterial({ color: '#c1efed', roughness: 0.46 }),
    6,
  );
  looseIce.frustumCulled = false;
  looseIce.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  looseIce.name = 'Chipped ice';
  group.add(looseIce);
  const fragmentPose = new THREE.Object3D();

  function pose(phase: 'flight' | 'impact', p: number, outcome: 'miss' | 'hit' | 'sunk') {
    const flight = phase === 'flight';
    const impact = flight ? 0 : p,
      drift = flight ? p : 1;
    const broken = !flight && outcome !== 'miss';
    const x = -1.84 * (1 - drift),
      z = 0.3 * (1 - drift) + 0.065 * Math.sin(Math.PI * drift);
    const swell = Math.sin(Math.PI * drift);
    berg.position.set(x, 0.029 + 0.042 * swell, z);
    berg.rotation.set(0.052 * swell, -0.11 * (1 - drift), -0.067 * swell);
    if (!flight && !broken) {
      // The intact berg rolls over and slips below the waterline, leaving one expanding ripple.
      berg.position.y -= 1.38 * THREE.MathUtils.smoothstep(p, 0.08, 1);
      berg.rotation.x = 0.26 * p;
      berg.rotation.z = -0.31 * p;
    }
    const fracture = broken ? 1 - (1 - p) * (1 - p) : 0;
    for (let i = 0; i < slabs.length; i++) {
      const { mesh, cx, cz } = slabs[i];
      // The middle block tips away in Z while the flanking plates separate in opposite directions.
      const dx = i - 1,
        dz = i === 1 ? -1 : 0.34;
      const stride = (outcome === 'sunk' ? 0.73 : 0.54) * fracture;
      mesh.position.set(
        cx + dx * stride,
        broken ? 0.14 * Math.sin(p * Math.PI) - 1.12 * p * p : 0,
        cz + dz * stride,
      );
      mesh.rotation.set(dz * 0.55 * fracture, dx * 0.29 * fracture, -dx * 0.82 * fracture);
      mesh.scale.setScalar(1 - 0.16 * fracture);
    }
    wake.position.set(x, 0, z);
    wake.scale.set(1 + 0.25 * impact, 1, 1 + 0.18 * impact);
    wake.material.opacity = 0.69 * (1 - impact);
    wake.visible = impact < 0.999;
    foam.visible = !flight && p < 1;
    foam.scale.set(0.6 + 0.72 * impact, 1, 0.53 + 0.64 * impact);
    foam.material.opacity = 0.62 * (1 - impact);
    looseIce.visible = broken && p < 0.94;
    looseIce.count = looseIce.visible ? 6 : 0;
    if (looseIce.visible) {
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 + 0.3;
        const radius = 0.3 + (outcome === 'sunk' ? 1.09 : 0.85) * p;
        fragmentPose.position.set(
          Math.cos(angle) * radius,
          0.23 + 0.54 * Math.sin(p * Math.PI) - 0.47 * p * p,
          Math.sin(angle) * radius,
        );
        fragmentPose.rotation.set(p * (i + 2), angle + p * 3, -p * i);
        const scale = (0.068 + (i % 3) * 0.02) * (1 - p);
        fragmentPose.scale.set(scale, scale * 1.7, scale * 0.87);
        fragmentPose.updateMatrix();
        looseIce.setMatrixAt(i, fragmentPose.matrix);
      }
      looseIce.instanceMatrix.needsUpdate = true;
    }
  }
  pose('flight', 0, 'miss');
  return { group, pose };
}
