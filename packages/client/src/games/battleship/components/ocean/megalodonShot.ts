import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type ShotModel, tube } from './shotModel.js';
import { createAmbushWater } from './megalodonSurf.js';

type Point = readonly [number, number, number];
type Outline = readonly (readonly [number, number])[];
type Station = readonly [x: number, back: number, flank: number, belly: number, beam: number];

const TAU = Math.PI * 2;
const bitePoint = new THREE.Vector3(1.18, -0.071, 0);
const lowerBitePoint = new THREE.Vector3(1.12, 0.018, 0);
const hingeAxis = new THREE.Vector3(0, 0, 1);
const jawHinge = new THREE.Vector3(0.22, -0.04, 0);
const torso: Station[] = [
  [-1.54, 0.07, 0.0, -0.07, 0.065],
  [-1.28, 0.1, 0.015, -0.105, 0.091],
  [-1.04, 0.18, 0.014, -0.155, 0.137],
  [-0.71, 0.31, 0.01, -0.235, 0.232],
  [-0.37, 0.434, 0.022, -0.315, 0.325],
  [0.02, 0.48, 0.038, -0.329, 0.394],
  [0.23, 0.47, 0.055, -0.254, 0.417],
  [0.41, 0.427, 0.071, -0.043, 0.415],
  [0.65, 0.354, 0.081, 0.015, 0.38],
  [0.86, 0.276, 0.08, 0.032, 0.318],
  [1.05, 0.194, 0.079, 0.042, 0.223],
  [1.17, 0.139, 0.075, 0.051, 0.115],
  [1.23, 0.088, 0.069, 0.059, 0.012],
];
const lowerJaw: Station[] = [
  [0.17, -0.023, -0.095, -0.232, 0.24],
  [0.3, -0.068, -0.135, -0.285, 0.362],
  [0.48, -0.082, -0.145, -0.284, 0.379],
  [0.7, -0.087, -0.15, -0.269, 0.337],
  [0.91, -0.09, -0.141, -0.224, 0.259],
  [1.06, -0.094, -0.135, -0.182, 0.151],
  [1.13, -0.096, -0.119, -0.145, 0.062],
  [1.15, -0.099, -0.109, -0.124, 0.011],
];

function stationAt(profile: Station[], x: number) {
  let i = 0;
  while (i < profile.length - 2 && x > profile[i + 1][0]) i++;
  const from = profile[i],
    to = profile[i + 1];
  const t = THREE.MathUtils.clamp((x - from[0]) / (to[0] - from[0]), 0, 1);
  return from.map((value, k) => THREE.MathUtils.lerp(value, to[k], t));
}

function lathe(profile: Station[], isJaw = false) {
  const segments = 40,
    rings = 44;
  const position: number[] = [],
    color: number[] = [],
    indices: number[] = [];
  const shade = new THREE.Color();
  const start = profile[0][0],
    end = profile[profile.length - 1][0];
  for (let i = 0; i <= rings; i++) {
    const x = THREE.MathUtils.lerp(start, end, i / rings);
    const [, back, flank, belly, beam] = stationAt(profile, x);
    for (let j = 0; j <= segments; j++) {
      const angle = (j / segments) * TAU,
        side = Math.sin(angle);
      position.push(
        x,
        flank + side * (side >= 0 ? back - flank : flank - belly),
        beam * Math.cos(angle),
      );
      if (isJaw) shade.set(side > 0.19 ? '#aa5364' : side > -0.18 ? '#e0adb0' : '#c4d8da');
      else if (x > 0.12 && side < -0.2) {
        // The keel behind the palate is the inner throat where the lower jaw hinges.
        // Its center remains in deep shadow while the inner lips catch the light.
        shade.set(x < 0.46 ? '#482638' : '#743749');
        shade.multiplyScalar(0.82 + 0.18 * Math.cos(angle) ** 2 + 0.1 * Math.sin(4 * x));
      } else if (side < -0.25 + 0.07 * Math.sin(x * 13)) shade.set('#c7d9d8');
      else if (side < 0.04) shade.set('#7898a3');
      else shade.set(side > 0.57 ? '#416781' : '#60869b');
      shade.toArray(color, color.length);
    }
    if (i === rings) continue;
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j,
        b = a + segments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Thin fins with sculpted ridges, a dark trailing edge, and an enamel highlight along the leading edge. */
function fin(outline: Outline, core: readonly [number, number], thickness: number, color: string) {
  const position: number[] = [],
    colors: number[] = [];
  const shade = new THREE.Color();
  function vertex(x: number, y: number, z: number, tint: string) {
    position.push(x, y, z);
    shade.set(tint).toArray(colors, colors.length);
  }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    for (const side of [-1, 1]) {
      const start = side === 1 ? a : b,
        end = side === 1 ? b : a;
      vertex(core[0], core[1], side * thickness, color);
      vertex(start[0], start[1], 0, '#43647a');
      vertex(end[0], end[1], 0, '#57768a');
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function tint(geometry: THREE.BufferGeometry, color: string) {
  const rgb = new THREE.Color(color),
    values: number[] = [];
  for (let i = 0; i < geometry.getAttribute('position').count; i++) rgb.toArray(values, values.length);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}

function join(parts: THREE.BufferGeometry[], material: THREE.Material, name: string) {
  const triangles = parts.map((part) => {
    const triangle = part.index ? part.toNonIndexed() : part;
    triangle.deleteAttribute('uv');
    if (triangle !== part) part.dispose();
    return triangle;
  });
  const geometry = mergeGeometries(triangles)!;
  for (const triangle of triangles) triangle.dispose();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

function enamelEye(x: number, y: number, z: number, radii: Point, shade: string) {
  return tint(new THREE.SphereGeometry(1, 12, 8).scale(...radii).translate(x, y, z), shade);
}

/** Triangular crowns follow both sides of the mouth, with the frontmost upper tooth placed at bitePoint. */
function teeth(jaw: boolean) {
  const positions: number[] = [],
    colors: number[] = [];
  const rootTint = new THREE.Color('#d8cba8'),
    tipTint = new THREE.Color('#fff8dc');
  function tooth(
    center: THREE.Vector3,
    direction: THREE.Vector3,
    normal: THREE.Vector3,
    halfWidth: number,
    tip: THREE.Vector3,
  ) {
    const left = center.clone().addScaledVector(direction, -halfWidth);
    const right = center.clone().addScaledVector(direction, halfWidth);
    const back = center.clone().addScaledVector(normal, -0.043);
    for (const face of [
      [left, right, tip],
      [right, back, tip],
      [back, left, tip],
      [back, right, left],
    ]) {
      for (const vertex of face) {
        vertex.toArray(positions, positions.length);
        (vertex === tip ? tipTint : rootTint).toArray(colors, colors.length);
      }
    }
  }
  const profile = jaw ? lowerJaw : torso;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = (jaw ? 0.43 : 0.405) + i * (jaw ? 0.102 : 0.112);
      const [, back, flank, belly, beam] = stationAt(profile, x);
      const normal = new THREE.Vector3(0.17, 0, side).normalize();
      const drift = (stationAt(profile, x + 0.022)[4] - stationAt(profile, x - 0.022)[4]) / 0.044;
      const tangent = new THREE.Vector3(1, 0, side * drift).normalize();
      const root = new THREE.Vector3(
        x,
        jaw ? back - 0.018 : flank - 0.46 * (flank - belly),
        side * beam * (jaw ? 0.88 : 0.91),
      );
      const crown = (jaw ? 0.131 : 0.172) * (0.77 + 0.23 * Math.sin(((i + 1) / 8) * Math.PI));
      const tip = root.clone().add(new THREE.Vector3(0.025, jaw ? crown : -crown, side * 0.006));
      tooth(root, tangent, normal, jaw ? 0.047 : 0.052, tip);
      if (i > 0 && i < 6) {
        const inner = root.clone().addScaledVector(tangent, -0.041).addScaledVector(normal, -0.062);
        tooth(
          inner,
          tangent,
          normal,
          0.037,
          inner.clone().add(new THREE.Vector3(0.024, (jaw ? 1 : -1) * crown * 0.66, 0)),
        );
      }
    }
  }
  const center = new THREE.Vector3(jaw ? 1.1 : 1.175, jaw ? -0.099 : 0.061, 0);
  const tip = jaw ? lowerBitePoint : bitePoint;
  tooth(center, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), 0.061, tip);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The gums join the roots into continuous arches. The tongue remains attached to the moving jaw. */
function gumArch(jaw: boolean) {
  const profile = jaw ? lowerJaw : torso;
  const points: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    const xs = [0.39, 0.49, 0.63, 0.78, 0.9, 1.01, jaw ? 1.095 : 1.15];
    if (side === 1) xs.reverse();
    for (const x of xs) {
      const [, back, flank, belly, beam] = stationAt(profile, x);
      points.push(
        new THREE.Vector3(
          x,
          jaw ? back - 0.015 : flank - 0.43 * (flank - belly),
          side * beam * (jaw ? 0.87 : 0.9),
        ),
      );
    }
    if (side === -1) points.push(new THREE.Vector3(jaw ? 1.115 : 1.18, jaw ? -0.092 : 0.061, 0));
  }
  return tint(tube(points, jaw ? 0.028 : 0.033, 40), jaw ? '#d78491' : '#cb7882');
}

/** The floor and side folds of the throat flex between the two jawbones. */
function createThroat() {
  const widths = 16,
    rows = 6;
  const upper: THREE.Vector3[] = [],
    lower: THREE.Vector3[] = [];
  const colors: number[] = [],
    indices: number[] = [];
  const shade = new THREE.Color();
  for (let col = 0; col <= widths; col++) {
    const across = (2 * col) / widths - 1;
    const edge = Math.pow(Math.abs(across), 2.7);
    const z = across * 0.334;
    upper.push(new THREE.Vector3(0.345 + 0.33 * edge, 0.064, z));
    lower.push(new THREE.Vector3(0.375 + 0.29 * edge, -0.102, z * 0.94));
    for (let row = 0; row <= rows; row++) {
      const y = row / rows,
        lip = Math.pow(Math.abs(2 * y - 1), 2.5);
      shade.set('#40273a').lerp(new THREE.Color('#aa6677'), 0.18 + 0.47 * lip + 0.24 * edge);
      shade.toArray(colors, colors.length);
      if (col < widths && row < rows) {
        const a = col * (rows + 1) + row,
          b = a + rows + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const positions = new THREE.Float32BufferAttribute(new Float32Array(colors.length), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('position', positions);
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  mesh.name = 'Deep palate and cheek folds';
  mesh.frustumCulled = false;
  const pivoted = new THREE.Vector3(),
    vertex = new THREE.Vector3();
  function pose(angle: number) {
    for (let col = 0; col <= widths; col++) {
      pivoted.copy(lower[col]).sub(jawHinge).applyAxisAngle(hingeAxis, angle).add(jawHinge);
      for (let row = 0; row <= rows; row++) {
        const t = row / rows;
        vertex.lerpVectors(upper[col], pivoted, t);
        vertex.x -= 0.12 * Math.sin(Math.PI * t) * (1 - ((2 * col) / widths - 1) ** 2);
        positions.setXYZ(col * (rows + 1) + row, vertex.x, vertex.y, vertex.z);
      }
    }
    positions.needsUpdate = true;
  }
  return { mesh, pose };
}

function sculptShark() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0.07,
    side: THREE.DoubleSide,
  });
  const bodyParts = [lathe(torso), teeth(false), gumArch(false)];
  // Curved palate ridges give the roof depth in the direct overhead view.
  for (let ridge = 0; ridge < 4; ridge++) {
    for (const side of [-1, 1]) {
      const points: THREE.Vector3[] = [];
      for (let step = 0; step <= 6; step++) {
        const across = 0.08 + (0.62 * step) / 6;
        const x = 0.58 + ridge * 0.128 + 0.042 * Math.sin(across * Math.PI);
        const [, , flank, belly, beam] = stationAt(torso, x);
        points.push(
          new THREE.Vector3(
            x,
            flank - Math.sqrt(1 - across ** 2) * (flank - belly) - 0.011,
            side * across * beam,
          ),
        );
      }
      bodyParts.push(tint(tube(points, 0.009, 9), '#9b586b'));
    }
  }
  bodyParts.push(
    fin(
      [
        [-0.55, 0.27],
        [-0.397, 0.56],
        [-0.5, 1.07],
        [-0.44, 1.045],
        [-0.16, 0.8],
        [0.2, 0.39],
        [0.29, 0.32],
      ],
      [-0.23, 0.49],
      0.061,
      '#577c92',
    ),
    fin(
      [
        [-1.19, 0.065],
        [-1.16, 0.16],
        [-1.17, 0.305],
        [-0.92, 0.135],
        [-0.88, 0.095],
      ],
      [-1.09, 0.14],
      0.036,
      '#4a697c',
    ),
  );
  for (const side of [-1, 1]) {
    const wing = fin(
      [
        [-0.26, 0.006],
        [-0.56, 0.53],
        [-0.64, 0.88],
        [-0.44, 0.78],
        [0.07, 0.32],
        [0.21, 0.025],
      ],
      [-0.16, 0.26],
      0.057,
      '#72909d',
    );
    wing.rotateX(side * 1.78).translate(0.11, -0.08, side * 0.22);
    bodyParts.push(wing);
    for (let i = 0; i < 5; i++) {
      const x = -0.1 + i * 0.083,
        width = stationAt(torso, x)[4];
      const arc = tube(
        [
          new THREE.Vector3(x + 0.048, 0.18, side * (width - 0.017)),
          new THREE.Vector3(x, 0.049, side * (width + 0.008)),
          new THREE.Vector3(x + 0.021, -0.083, side * (width - 0.013)),
        ],
        0.0145,
        7,
      );
      bodyParts.push(tint(arc, '#273e4d'));
    }
    // The three healed marks continue over the cheek toward its amber eye.
    for (let i = 0; i < 3; i++) {
      const x = 0.36 + 0.082 * i;
      const y = 0.17 + 0.023 * i;
      const scar = tube(
        [
          new THREE.Vector3(x, y, side * (stationAt(torso, x)[4] - 0.004)),
          new THREE.Vector3(x + 0.037, y + 0.055, side * (stationAt(torso, x + 0.037)[4] - 0.026)),
          new THREE.Vector3(x + 0.08, y + 0.095, side * (stationAt(torso, x + 0.08)[4] - 0.055)),
        ],
        0.011,
        5,
      );
      bodyParts.push(tint(scar, '#a6c0c2'));
    }
    bodyParts.push(enamelEye(0.775, 0.188, side * 0.323, [0.061, 0.06, 0.038], '#e8a35c'));
    bodyParts.push(enamelEye(0.784, 0.191, side * 0.344, [0.036, 0.043, 0.021], '#132534'));
    bodyParts.push(enamelEye(0.799, 0.204, side * 0.36, [0.011, 0.011, 0.007], '#f8f0cf'));
  }
  const skull = join(bodyParts, material, 'Armored back, dorsal fin and upper teeth');
  const tongue = enamelEye(0.71, -0.089, 0, [0.34, 0.035, 0.19], '#c27b86');
  const chin = join(
    [lathe(lowerJaw, true), teeth(true), gumArch(true), tongue],
    material,
    'Lower jaw and teeth',
  );
  chin.position.copy(jawHinge).multiplyScalar(-1);
  const hinge = new THREE.Group();
  hinge.name = 'Jaw hinge';
  hinge.position.copy(jawHinge);
  hinge.add(chin);
  // Sharks propel themselves with a vertical, crescent-shaped tail. The larger lobe reaches up.
  const tail = join(
    [
      fin(
        [
          [0.12, 0.051],
          [-0.1, 0.2],
          [-0.36, 0.58],
          [-0.57, 0.79],
          [-0.5, 0.54],
          [-0.42, 0.3],
          [-0.31, 0.14],
          [-0.16, -0.025],
          [0.09, -0.05],
        ],
        [-0.25, 0.25],
        0.06,
        '#527488',
      ),
      fin(
        [
          [0.06, -0.026],
          [-0.13, -0.1],
          [-0.39, -0.34],
          [-0.49, -0.47],
          [-0.37, -0.43],
          [-0.12, -0.31],
          [0.13, -0.04],
        ],
        [-0.17, -0.21],
        0.046,
        '#608092',
      ),
    ],
    material,
    'Crescent tail',
  );
  tail.position.x = -1.48;
  const bite = new THREE.Group();
  bite.name = 'Bite point';
  const body = new THREE.Group();
  const throat = createThroat();
  body.add(skull, hinge, tail, throat.mesh);
  bite.add(body);
  return { bite, body, hinge, tail, throat };
}

export function createMegalodonShot(): ShotModel {
  const group = new THREE.Group();
  group.name = 'Megalodon ambush';
  const { bite, body, hinge, tail, throat } = sculptShark();
  const surf = createAmbushWater();
  group.add(bite, surf.group);
  const smooth = THREE.MathUtils.smoothstep;
  const lowerTip = new THREE.Vector3();
  const midpoint = new THREE.Vector3();
  bite.scale.set(1.51, 1.58, 1.47);

  function pose(phase: 'flight' | 'impact', progress: number) {
    const rising = phase === 'flight';
    let gape: number, height: number;
    if (rising) {
      // The jaws open below the water and rise around the vessel before snapping closed.
      const open = smooth(progress, 0.14, 0.48);
      const snap = smooth(progress, 0.866, 0.995);
      gape = 0.095 + 1.44 * open * (1 - snap);
      height = -1.15 + 2.42 * smooth(progress, 0.185, 0.65) - 0.4 * snap;
    } else {
      // The short recoil lifts the closed snout, then the entire head sinks down the same shaft.
      const retreat = smooth(progress, 0.27, 0.91);
      height = 0.87 + 0.2 * Math.sin(Math.PI * smooth(progress, 0, 0.32)) - 2.34 * retreat;
      gape = 0.095 + 0.2 * Math.sin(Math.PI * smooth(progress, 0.32, 0.76));
    }
    hinge.rotation.z = -gape;
    throat.pose(-gape);
    lowerTip.copy(lowerBitePoint).sub(jawHinge).applyAxisAngle(hingeAxis, -gape).add(jawHinge);
    midpoint.lerpVectors(bitePoint, lowerTip, 0.5);
    body.position.copy(midpoint).multiplyScalar(-1);
    // Bisection presents the open mouth directly upward. Its two incisors stay equally far
    // from the selected cell center; all displacement of the bite itself is strictly vertical.
    bite.rotation.z = Math.PI / 2 + gape * 0.5;
    bite.position.set(0, height, 0);
    bite.visible = rising ? progress > 0.17 : progress < 0.91;
    tail.rotation.y =
      0.12 * Math.sin(TAU * (rising ? progress : 1 + progress)) * (rising ? 1 : 1 - progress);
    surf.pose(phase, progress);
  }
  pose('flight', 0);
  return { group, pose };
}
