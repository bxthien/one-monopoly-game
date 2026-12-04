import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GOLD = '#f4b83c';
const CREAM = '#fff0c6';
const CORAL = '#e75b44';
const INK = '#254956';
const AQUA = '#76c7cb';
const UP = new THREE.Vector3(0, 1, 0);
const RELEASE = 0.39;

/** Thin cambered-looking slabs for the wing and tail, with their plan drawn in X/Z. */
function airfoil(outline: readonly (readonly [number, number])[], thickness: number) {
  const shape = new THREE.Shape();
  outline.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.009,
    bevelThickness: 0.008,
  }).rotateX(-Math.PI / 2);
}

/** A turned part along the fuselage's longitudinal axis. */
function profile(stations: readonly (readonly [number, number])[], yScale = 1, zScale = 1) {
  return new THREE.LatheGeometry(
    stations.map(([x, r]) => new THREE.Vector2(r, x)),
    16,
  )
    .rotateZ(-Math.PI / 2)
    .scale(1, yScale, zScale);
}

// Merge paint colors into vertex colors; the moving prop and dropped piece remain separate meshes.
function paintBatch() {
  const pieces: THREE.BufferGeometry[] = [];
  function add(source: THREE.BufferGeometry, paint: string, x = 0, y = 0, z = 0) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (source !== geometry) source.dispose();
    geometry.translate(x, y, z);
    geometry.deleteAttribute('uv');
    const color = new THREE.Color(paint);
    const array = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < array.length; i += 3) color.toArray(array, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(array, 3));
    pieces.push(geometry);
  }
  function rod(a: [number, number, number], b: [number, number, number], radius: number, color: string) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const geometry = new THREE.CylinderGeometry(radius, radius, v.length(), 6);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize()));
    add(geometry, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  function finish(name: string) {
    const result = new THREE.Mesh(
      mergeGeometries(pieces)!,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.52,
        metalness: 0.12,
      }),
    );
    for (const piece of pieces) piece.dispose();
    result.name = name;
    return result;
  }
  return { add, rod, finish };
}

function floatplane() {
  const p = paintBatch();
  p.add(
    profile(
      [
        [-0.83, 0.012],
        [-0.7, 0.048],
        [-0.37, 0.11],
        [-0.13, 0.149],
        [0.18, 0.168],
        [0.45, 0.153],
        [0.54, 0.13],
        [0.55, 0.01],
      ],
      0.93,
      1,
    ),
    GOLD,
  );
  p.add(
    profile(
      [
        [-0.48, 0.094],
        [-0.415, 0.106],
      ],
      0.98,
      1.05,
    ),
    CORAL,
  );
  p.add(
    profile(
      [
        [0.43, 0.155],
        [0.49, 0.165],
        [0.57, 0.147],
        [0.59, 0.119],
      ],
      0.96,
      1,
    ),
    INK,
  );
  p.add(
    profile(
      [
        [0.531, 0.158],
        [0.548, 0.155],
      ],
      0.98,
      1.02,
    ),
    CREAM,
  );
  // Glazed cabin, visible through the gap between the wing and the radial nose.
  const glass = new THREE.Shape();
  glass.moveTo(-0.23, 0.084);
  glass.lineTo(-0.18, 0.229);
  glass.lineTo(-0.045, 0.29);
  glass.lineTo(0.171, 0.267);
  glass.lineTo(0.355, 0.103);
  glass.closePath();
  p.add(new THREE.ExtrudeGeometry(glass, { depth: 0.229, bevelEnabled: false }), AQUA, 0, 0, -0.1145);
  for (const side of [-1, 1]) {
    const z = side * 0.119;
    p.rod([0.171, 0.27, z], [0.35, 0.108, z], 0.011, CREAM);
    p.rod([0.047, 0.281, z], [0.079, 0.108, z], 0.014, INK);
    p.rod([-0.17, 0.232, z], [-0.05, 0.288, z], 0.014, CREAM);
  }

  p.add(
    airfoil(
      [
        [-0.39, -0.96],
        [-0.348, -1.06],
        [-0.116, -1.08],
        [-0.031, -0.99],
        [0.055, -0.13],
        [0.055, 0.13],
        [-0.031, 0.99],
        [-0.116, 1.08],
        [-0.348, 1.06],
        [-0.39, 0.96],
        [-0.377, 0.11],
        [-0.377, -0.11],
      ],
      0.065,
    ),
    GOLD,
    0,
    0.292,
  );
  for (const side of [-1, 1]) {
    const tip = airfoil(
      [
        [-0.371, 0.89 * side],
        [-0.368, 0.979 * side],
        [-0.336, 1.049 * side],
        [-0.121, 1.067 * side],
        [-0.044, 0.976 * side],
        [-0.035, 0.89 * side],
      ],
      0.006,
    );
    p.add(tip, CORAL, 0, 0.357);
    p.add(
      airfoil(
        [
          [-0.374, 0.801 * side],
          [-0.373, 0.866 * side],
          [-0.033, 0.866 * side],
          [-0.025, 0.801 * side],
        ],
        0.004,
      ),
      CREAM,
      0,
      0.359,
    );
    p.add(new THREE.CylinderGeometry(0.088, 0.088, 0.006, 20), CREAM, -0.18, 0.363, 0.59 * side);
    p.add(new THREE.CylinderGeometry(0.045, 0.045, 0.007, 16), INK, -0.18, 0.367, 0.59 * side);
    // Outboard wing braces and two ski-shaped floats distinguish this aircraft from a landplane.
    p.rod([-0.13, -0.053, 0.105 * side], [-0.2, 0.295, 0.704 * side], 0.015, INK);
    for (const x of [-0.32, 0.18]) {
      p.rod([x + 0.044, -0.055, 0.113 * side], [x, -0.248, 0.292 * side], 0.018, INK);
    }
    const float = profile(
      [
        [-0.61, 0.014],
        [-0.5, 0.068],
        [-0.28, 0.091],
        [0.21, 0.102],
        [0.382, 0.077],
        [0.483, 0.041],
        [0.518, 0],
      ],
      0.77,
      1,
    );
    p.add(float, CREAM, 0, -0.287, 0.293 * side);
    p.add(
      profile(
        [
          [-0.23, 0.09],
          [-0.17, 0.097],
        ],
        0.8,
        1.035,
      ),
      CORAL,
      0,
      -0.287,
      0.293 * side,
    );
  }
  p.add(
    airfoil(
      [
        [-0.8, -0.32],
        [-0.69, -0.39],
        [-0.51, -0.37],
        [-0.49, -0.064],
        [-0.49, 0.064],
        [-0.51, 0.37],
        [-0.69, 0.39],
        [-0.8, 0.32],
        [-0.74, 0],
      ],
      0.035,
    ),
    CREAM,
    0,
    0.044,
  );
  const tail = new THREE.Shape();
  tail.moveTo(-0.8, 0.035);
  tail.lineTo(-0.78, 0.269);
  tail.quadraticCurveTo(-0.72, 0.356, -0.66, 0.298);
  tail.lineTo(-0.49, 0.048);
  tail.closePath();
  p.add(new THREE.ExtrudeGeometry(tail, { depth: 0.042, bevelEnabled: false }), CORAL, 0, 0, -0.021);
  return p.finish('Painted twin-float seaplane');
}

function propeller() {
  const p = paintBatch();
  for (const side of [-1, 1]) {
    p.add(new THREE.SphereGeometry(1, 10, 6).scale(0.025, 0.136, 0.044), INK, 0, 0.155 * side, 0);
    p.add(new THREE.SphereGeometry(1, 10, 6).scale(0.024, 0.048, 0.039), CREAM, 0, 0.253 * side, 0);
  }
  p.add(new THREE.SphereGeometry(1, 14, 8).scale(0.093, 0.065, 0.065), CORAL, 0.039);
  return p.finish('Turning propeller');
}

/** Color-banded, blunt toy drop. The local origin is its nose. */
function droppedPiece() {
  const p = paintBatch();
  const shell = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.074, 0.026],
      [0.133, 0.107],
      [0.138, 0.222],
      [0.102, 0.306],
      [0.051, 0.35],
      [0.04, 0.383],
      [0, 0.383],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    16,
  );
  p.add(shell, '#367e88');
  p.add(new THREE.CylinderGeometry(0.139, 0.136, 0.057, 16), CREAM, 0, 0.174);
  p.add(new THREE.CylinderGeometry(0.126, 0.133, 0.025, 16), CORAL, 0, 0.241);
  const fin = new THREE.Shape();
  fin.moveTo(0.016, 0.254);
  fin.lineTo(0.149, 0.377);
  fin.lineTo(0.144, 0.438);
  fin.lineTo(0.023, 0.409);
  fin.closePath();
  for (let i = 0; i < 4; i++)
    p.add(
      new THREE.ExtrudeGeometry(fin, { depth: 0.021, bevelEnabled: false })
        .translate(0, 0, -0.0105)
        .rotateY((i * Math.PI) / 2),
      CORAL,
    );
  return p.finish('Banded toy bomb');
}

function flightPath(t: number, position: THREE.Vector3) {
  const arc = Math.sin(t * Math.PI);
  return position.set(-2.1 + 3.96 * t, 1.5 + 0.13 * arc + 0.135 * t, 0.28 - 0.27 * t + 0.1 * arc);
}

export function createPlaneShot() {
  const group = new THREE.Group(),
    airframe = new THREE.Group();
  group.name = 'Seaplane flyover';
  const spinner = propeller(),
    drop = droppedPiece();
  spinner.position.set(0.59, 0, 0);
  drop.scale.setScalar(1.18);
  airframe.add(floatplane(), spinner);
  group.add(airframe, drop);
  const release = flightPath(RELEASE, new THREE.Vector3());
  const position = new THREE.Vector3();

  function pose(phase: 'flight' | 'impact', p: number, _outcome: 'miss' | 'hit' | 'sunk') {
    const flight = phase === 'flight';
    const t = flight ? p : 1;
    flightPath(t, position);
    const departure = flight ? 0 : p;
    airframe.position.set(
      position.x + 2.5 * departure,
      position.y + 0.48 * departure,
      position.z - 0.47 * departure,
    );
    airframe.rotation.set(
      0.085 * Math.sin(Math.PI * t) + 0.27 * departure,
      0.03 + 0.09 * departure,
      -0.052 * Math.cos(Math.PI * t) + 0.13 * departure,
    );
    const remaining = 1 - THREE.MathUtils.smoothstep(departure, 0.65, 1);
    airframe.scale.setScalar(remaining);
    airframe.visible = remaining > 0.001;
    spinner.rotation.x = 33 * t + 48 * departure;
    drop.visible = flight;
    if (!flight) {
      drop.position.set(0, 0.045, 0);
      drop.rotation.z = 0;
      return;
    }
    if (p <= RELEASE) {
      // The rack carries the piece between the two floats until it separates.
      drop.position.set(position.x + 0.15, position.y - 0.236, position.z);
      drop.rotation.z = Math.PI / 2;
    } else {
      const fall = (p - RELEASE) / (1 - RELEASE);
      const remaining = 1 - fall;
      drop.position.set(
        (release.x + 0.15) * remaining * remaining,
        THREE.MathUtils.lerp(release.y - 0.236, 0.045, fall * fall),
        release.z * remaining * remaining,
      );
      drop.rotation.z = (Math.PI / 2) * remaining * remaining;
    }
  }
  pose('flight', 0, 'miss');
  return { group, pose };
}
