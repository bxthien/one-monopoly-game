import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ShotOutcome } from '@one-games/battleship-shared';
import { type ShotModel, tube } from './shotModel.js';

type Position = readonly [number, number, number];
const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

function paint(geometry: THREE.BufferGeometry, color: string) {
  const shade = new THREE.Color(color),
    colors: number[] = [];
  for (let i = 0; i < geometry.getAttribute('position').count; i++) shade.toArray(colors, colors.length);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function oval(origin: Position, radii: Position, color: string) {
  const speck = Math.max(...radii) < 0.035;
  return paint(
    new THREE.SphereGeometry(1, speck ? 8 : 16, speck ? 5 : 12).scale(...radii).translate(...origin),
    color,
  );
}

function merged(parts: THREE.BufferGeometry[]) {
  for (const part of parts) part.deleteAttribute('uv');
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

function mantle() {
  // Brow and arms sit beneath the front of the pear-shaped mantle; its crown leans back.
  const stations = [
    [0, 0.18, 0, 0.18],
    [0.14, 0.32, 0.015, 0.27],
    [0.29, 0.34, 0.04, 0.31],
    [0.42, 0.35, 0.005, 0.32],
    [0.56, 0.395, -0.06, 0.36],
    [0.72, 0.405, -0.123, 0.37],
    [0.87, 0.35, -0.171, 0.32],
    [0.995, 0.236, -0.205, 0.227],
    [1.06, 0.12, -0.198, 0.107],
    [1.09, 0.008, -0.19, 0.008],
  ];
  const profile = new THREE.CatmullRomCurve3(stations.map(([y, r, x]) => new THREE.Vector3(x, y, r)));
  const beam = new THREE.CatmullRomCurve3(stations.map(([y, , , z]) => new THREE.Vector3(0, y, z)));
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const center = new THREE.Vector3(),
    width = new THREE.Vector3(),
    shade = new THREE.Color();
  const shadow = new THREE.Color('#6f347c'),
    crown = new THREE.Color('#cb749e'),
    plum = new THREE.Color('#a34e94');
  const rings = 32,
    sides = 36;
  for (let j = 0; j <= rings; j++) {
    const along = j / rings;
    profile.getPoint(along, center);
    beam.getPoint(along, width);
    for (let i = 0; i <= sides; i++) {
      const angle = (i / sides) * TAU;
      positions.push(center.x + center.z * Math.cos(angle), center.y, width.z * Math.sin(angle));
      shade
        .copy(shadow)
        .lerp(plum, 0.28 + 0.68 * along)
        .lerp(crown, 0.3 * along + 0.12 * Math.cos(angle + 0.4));
      shade.toArray(colors, colors.length);
      if (i < sides && j < rings) {
        const a = j * (sides + 1) + i,
          b = a + sides + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const parts = [shape, oval([0.18, 0.28, 0], [0.245, 0.205, 0.27], '#9c5091')];
  // Rows of chromatophores betray the mantle's curvature, even in the overhead chart.
  for (let i = 0; i < 28; i++) {
    const across = 0.31 + (((i * 17) % 29) / 29) * 0.57,
      angle = i * 2.39996;
    profile.getPoint(across, center);
    beam.getPoint(across, width);
    const r = 0.018 + (0.012 * ((i * 7) % 9)) / 9;
    parts.push(
      oval(
        [center.x + center.z * Math.cos(angle) * 0.984, center.y, width.z * Math.sin(angle) * 0.984],
        [r, r * 0.76, r],
        i % 4 === 0 ? '#f1afaf' : '#c577a3',
      ),
    );
  }
  for (const side of [-1, 1]) {
    // Forward-facing golden eyes have the horizontal pupil of an octopus.
    const position = new THREE.Vector3(0.273, 0.447, side * 0.26);
    const normal = new THREE.Vector3(0.61, 0.52, side * 0.72).normalize();
    const vertical = up.clone().addScaledVector(normal, -up.dot(normal)).normalize();
    const horizontal = new THREE.Vector3().crossVectors(vertical, normal).normalize();
    const basis = new THREE.Matrix4().makeBasis(horizontal, vertical, normal).setPosition(position);
    function eye(offset: Position, radii: Position, color: string) {
      return oval(offset, radii, color).applyMatrix4(basis);
    }
    parts.push(
      eye([0, 0, 0], [0.15, 0.135, 0.1], '#84467e'),
      eye([0, -0.002, 0.052], [0.119, 0.103, 0.07], '#edb65f'),
      eye([0, 0.007, 0.106], [0.092, 0.027, 0.028], '#39263c'),
      eye([-0.042, 0.032, 0.115], [0.021, 0.017, 0.013], '#fff1c9'),
    );
    const eyebrow = tube(
      [
        new THREE.Vector3(-0.121, 0.039, 0.057),
        new THREE.Vector3(-0.073, 0.1, 0.066),
        new THREE.Vector3(0.018, 0.119, 0.051),
        new THREE.Vector3(0.119, 0.062, 0.055),
      ],
      0.02,
      15,
    );
    parts.push(paint(eyebrow, '#bf739d').applyMatrix4(basis));
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0.045,
  });
  const mesh = new THREE.Mesh(merged(parts), material);
  mesh.name = 'Spotted mantle and amber eyes';
  return mesh;
}

/** A hollow suction cup, with an ivory lip, a rose inner wall and a small violet well. */
function suckerGeometry() {
  const sections: [number, number, string][] = [
    [0.0, 0.0, '#ad637a'],
    [0.81, 0, '#b77685'],
    [0.99, 0.24, '#f4b7ab'],
    [1, 0.41, '#f8cac0'],
    [0.76, 0.53, '#ffe1ca'],
    [0.54, 0.4, '#d78f99'],
    [0.31, 0.13, '#975a77'],
    [0, 0.11, '#794769'],
  ];
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    sides = 12;
  const shade = new THREE.Color();
  for (let j = 0; j < sections.length; j++) {
    const [radius, height, color] = sections[j];
    shade.set(color);
    for (let i = 0; i <= sides; i++) {
      const angle = (i / sides) * TAU;
      positions.push(radius * Math.cos(angle), height, radius * Math.sin(angle));
      shade.toArray(colors, colors.length);
      if (i < sides && j < sections.length - 1) {
        const a = j * (sides + 1) + i,
          b = a + sides + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const around = 12;
const section = Array.from({ length: around }, (_, i) => ({
  cos: Math.cos((TAU * i) / around),
  sin: Math.sin((TAU * i) / around),
}));

/** Sweep tapered flesh along a moving centerline. Suckers stay attached to the same skinned arm surface. */
function createArm(lead: boolean, index: number, material: THREE.Material) {
  const lengthwise = lead ? 44 : 24;
  const controls = Array.from({ length: lead ? 11 : 8 }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(controls);
  const centers = Array.from({ length: lengthwise + 1 }, () => new THREE.Vector3());
  const vertices = (lengthwise + 1) * around;
  const positions = new THREE.Float32BufferAttribute(new Float32Array(vertices * 3), 3);
  const normals = new THREE.Float32BufferAttribute(new Float32Array(vertices * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  normals.setUsage(THREE.DynamicDrawUsage);
  const colors: number[] = [],
    indices: number[] = [];
  const back = new THREE.Color(index % 2 ? '#aa4d96' : '#98448c'),
    edge = new THREE.Color('#bf6c9b');
  const tract = new THREE.Color(lead ? '#de9b9e' : '#cf879a'),
    color = new THREE.Color();
  const radii: number[] = [];
  for (let i = 0; i <= lengthwise; i++) {
    const t = i / lengthwise;
    radii.push((lead ? 0.145 : 0.12) * (1 - t) ** 0.64 * (1 + 0.13 * Math.sin(t * Math.PI)) + 0.009);
    for (let j = 0; j < around; j++) {
      const { cos } = section[j];
      color
        .copy(back)
        .lerp(edge, 0.2 + 0.3 * t)
        .lerp(tract, smooth(cos, 0.18, 0.85));
      color.toArray(colors, colors.length);
      if (i < lengthwise) {
        const a = i * around + j,
          b = i * around + ((j + 1) % around);
        indices.push(a, b, a + around, b, b + around, a + around);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('normal', normals);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = lead ? 'Leading arm' : `Arm ${index + 1}`;
  mesh.frustumCulled = false;
  const tangent = new THREE.Vector3(),
    face = new THREE.Vector3(),
    across = new THREE.Vector3();
  const desired = new THREE.Vector3(),
    cupAxis = new THREE.Vector3(),
    stamp = new THREE.Object3D();
  function skin(cups: THREE.InstancedMesh) {
    for (let i = 0; i <= lengthwise; i++) curve.getPoint(i / lengthwise, centers[i]);
    for (let i = 0; i <= lengthwise; i++) {
      const t = i / lengthwise,
        c = centers[i],
        r = radii[i];
      tangent.subVectors(centers[Math.min(lengthwise, i + 1)], centers[Math.max(0, i - 1)]).normalize();
      // Present the two rows on the arm's inner face; the leading arm turns its palm toward the hull.
      if (lead) desired.set(-0.5 * c.x + 0.1, 0.95, -0.47 * c.z + 0.22);
      else
        desired.set(0.42 * Math.cos(index * 1.63 + t * 2), 0.98, 0.46 * Math.sin(index * 1.63 + t * 2));
      face.copy(desired).addScaledVector(tangent, -desired.dot(tangent));
      if (face.lengthSq() < 0.002) face.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
      face.normalize();
      across.crossVectors(tangent, face).normalize();
      for (let j = 0; j < around; j++) {
        const { cos, sin } = section[j];
        const nx = face.x * cos + across.x * sin,
          ny = face.y * cos + across.y * sin,
          nz = face.z * cos + across.z * sin;
        const a = i * around + j;
        positions.setXYZ(
          a,
          c.x + r * (nx - 0.16 * face.x * cos),
          c.y + r * (ny - 0.16 * face.y * cos),
          c.z + r * (nz - 0.16 * face.z * cos),
        );
        normals.setXYZ(a, nx, ny, nz);
      }
      if (i > 2 && i < lengthwise - 2 && i % (lead ? 3 : 4) === 0)
        for (const side of [-1, 1]) {
          const offset = side * 0.5;
          cupAxis.copy(face).multiplyScalar(0.88).addScaledVector(across, offset).normalize();
          stamp.position
            .copy(c)
            .addScaledVector(face, r * 0.72)
            .addScaledVector(across, r * offset);
          stamp.quaternion.setFromUnitVectors(up, cupAxis);
          stamp.scale.setScalar(r * (lead ? 0.45 : 0.43));
          stamp.updateMatrix();
          cups.setMatrixAt(cups.count++, stamp.matrix);
        }
    }
    positions.needsUpdate = true;
    normals.needsUpdate = true;
  }
  return { mesh, controls, skin };
}

const tuck: Position[] = [
  [-0.79, 0.19, 0.08],
  [-0.62, 0.16, 0.21],
  [-0.55, 0.11, 0.37],
  [-0.58, 0.12, 0.54],
  [-0.72, 0.19, 0.67],
  [-0.86, 0.3, 0.64],
  [-0.94, 0.39, 0.54],
  [-0.9, 0.45, 0.43],
  [-0.79, 0.46, 0.39],
  [-0.72, 0.42, 0.43],
  [-0.73, 0.37, 0.49],
];
const reach: Position[] = [
  [-0.79, 0.19, 0.08],
  [-0.64, 0.15, 0.24],
  [-0.48, 0.26, 0.43],
  [-0.28, 0.5, 0.57],
  [-0.04, 0.77, 0.58],
  [0.2, 1.01, 0.49],
  [0.41, 1.13, 0.28],
  [0.44, 1.11, 0.06],
  [0.33, 1.0, -0.08],
  [0.2, 0.88, -0.06],
  [0.15, 0.83, 0.04],
];
const grab: Position[] = [
  [-0.79, 0.19, 0.08],
  [-0.62, 0.13, 0.26],
  [-0.43, 0.1, 0.49],
  [-0.09, 0.13, 0.63],
  [0.28, 0.22, 0.56],
  [0.53, 0.36, 0.25],
  [0.49, 0.55, -0.1],
  [0.27, 0.7, -0.36],
  [-0.04, 0.74, -0.34],
  [-0.16, 0.69, -0.13],
  [0, 0.62, 0],
];
const recoil: Position[] = [
  [-0.79, 0.19, 0.08],
  [-0.61, 0.13, 0.23],
  [-0.49, 0.15, 0.41],
  [-0.5, 0.3, 0.59],
  [-0.62, 0.55, 0.7],
  [-0.81, 0.76, 0.67],
  [-0.98, 0.85, 0.55],
  [-1.04, 0.8, 0.36],
  [-0.95, 0.68, 0.24],
  [-0.82, 0.62, 0.29],
  [-0.81, 0.66, 0.39],
];
// Angle, reach, tip radius, handedness and turn angle vary the outline from an S-bend to a full curl.
const armsAround = [
  [51, 1.18, 0.3, 1, 1.15],
  [101, 1.3, 0.31, 1, 0.86],
  [150, 0.92, 0.25, 1, 1.61],
  [193, 1.29, 0.32, 1, 1.1],
  [232, 1.02, 0.23, -1, 1.44],
  [274, 1.32, 0.32, 1, 0.8],
  [318, 0.97, 0.24, 1, 1.36],
];
const reachRatios = [0.13, 0.32, 0.54, 0.7];

/** A soft patch hints at the animal below the opaque water, with a local ink puff on an empty grab. */
function subsurface() {
  const uniforms = { strength: { value: 0 }, ink: { value: 0 }, time: { value: 0 } };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 2.25).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float strength,ink,time;
        void main(){vec2 d=p-vec2(-.35,.0);d.x*=.85;float a=atan(d.y,d.x);
          float shadow=1.-smoothstep(.09,.84,length(d)+.048*cos(a*7.+time));
          vec2 c=p-vec2(.47,.0);float edge=.53+.12*cos(4.*atan(c.y,c.x)+time)+.07*sin(c.y*13.+time);
          float cloud=(1.-smoothstep(.12,edge,length(c)))*ink;
          gl_FragColor=vec4(mix(vec3(.009,.038,.065),vec3(.112,.035,.125),cloud),clamp(.54*strength*shadow+.69*cloud,0.,.79));
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.position.set(-0.43, 0.022, 0);
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

export function createOctopusShot(): ShotModel {
  const group = new THREE.Group();
  group.name = 'Giant octopus';
  const head = mantle(),
    shadow = subsurface();
  group.add(head, shadow.mesh);
  const armsMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.44,
    metalness: 0.04,
  });
  const arms = Array.from({ length: 8 }, (_, i) => createArm(!i, i, armsMaterial));
  for (const arm of arms) group.add(arm.mesh);
  const cups = new THREE.InstancedMesh(
    suckerGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 }),
    140,
  );
  cups.name = 'Suction cups';
  cups.frustumCulled = false;
  cups.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(cups);
  const wakeMaterial = new THREE.MeshBasicMaterial({
    color: '#b7e6df',
    transparent: true,
    depthWrite: false,
  });
  const ripples = Array.from({ length: 3 }, (_, i) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.964, 1, 48, 1, 0.28 * i, TAU * (i === 0 ? 0.81 : 0.7)).rotateX(
        -Math.PI / 2,
      ),
      wakeMaterial,
    );
    ring.position.y = 0.047;
    group.add(ring);
    return ring;
  });
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 5),
    new THREE.MeshBasicMaterial({ color: '#d7f4e6' }),
    14,
  );
  bubbles.name = 'Disturbed water';
  bubbles.frustumCulled = false;
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(bubbles);
  const droplet = new THREE.Object3D();
  function pose(phase: 'flight' | 'impact', progress: number, outcome: ShotOutcome) {
    const flight = phase === 'flight',
      time = flight ? progress : 1 + progress;
    const miss = !flight && outcome === 'miss',
      sunk = !flight && outcome === 'sunk';
    const rise = flight ? smooth(progress, 0.04, 0.47) : 1;
    const dive = flight ? 0 : smooth(progress, miss ? 0.4 : sunk ? 0.18 : 0.5, 0.96);
    const recoilAmount = miss ? smooth(progress, 0.05, 0.33) : 0;
    const offsetX = -0.26 * recoilAmount - 0.09 * dive;
    const depth = -1.22 * (1 - rise) - 1.37 * dive;
    const bodyX = -0.91 + offsetX,
      bodyZ = -0.09;
    const breath = Math.sin(time * TAU * 0.95);
    const lift = 0.055 * breath * rise + 0.065;
    head.position.set(bodyX, depth + lift, bodyZ);
    head.rotation.set(0.055 * Math.sin(time * TAU), 0.06 * breath, -0.045 + recoilAmount * 0.13);
    head.scale.set(1 - 0.028 * breath, 1 + 0.045 * breath, 1 - 0.028 * breath);
    const reachProgress = flight ? smooth(progress, 0.16, 0.64) : 1;
    const wrap = flight ? smooth(progress, 0.61, 1) : 1;
    const tightening = !flight && !miss ? 0.14 * Math.sin(Math.PI * smooth(progress, 0, 0.65)) : 0;
    const withdraw = !flight && !miss && !sunk ? smooth(progress, 0.52, 0.93) : recoilAmount;
    const lead = arms[0].controls;
    for (let i = 0; i < lead.length; i++) {
      const amount = i / (lead.length - 1),
        p = lead[i];
      p.set(
        mix(mix(tuck[i][0], reach[i][0], reachProgress), grab[i][0], wrap),
        mix(mix(tuck[i][1], reach[i][1], reachProgress), grab[i][1], wrap),
        mix(mix(tuck[i][2], reach[i][2], reachProgress), grab[i][2], wrap),
      );
      p.x =
        mix(p.x * (1 - tightening * amount), recoil[i][0], withdraw) +
        offsetX * (1 - amount * (1 - withdraw));
      p.z = mix(p.z * (1 - tightening * amount), recoil[i][2], withdraw);
      p.y =
        mix(p.y, recoil[i][1], withdraw) +
        depth * (1 - (sunk ? 0.2 : 0) * amount) +
        0.045 * breath * (1 - amount);
      if (miss) p.y -= 0.56 * amount * Math.sin(Math.PI * smooth(progress, 0, 0.23));
      if (sunk) p.y -= 0.26 * amount * smooth(progress, 0.13, 0.71);
    }
    // Seven arms ripple in different planes around the eyes; the eighth reaches onto the chosen square.
    for (let i = 1; i < 8; i++) {
      const [degrees, length, bend, hand, curl] = armsAround[i - 1];
      const angle = (degrees * Math.PI) / 180,
        dx = Math.cos(angle),
        dz = Math.sin(angle),
        wave = Math.sin(time * TAU + 2.1 * i);
      const controls = arms[i].controls;
      for (let j = 0; j < 8; j++) {
        const t = j / 7;
        let radial: number, sideways: number, vertical: number;
        if (j < 4) {
          radial = reachRatios[j] * length;
          sideways = (0.13 * hand + 0.07 * wave) * Math.sin(t * 3.9);
          vertical = 0.15 * (1 - t * 1.8) + 0.09 * Math.sin(t * 5.2 + i * 0.64);
        } else {
          const turn = ((j - 3) / 4) * (curl * Math.PI + 0.34 * wave - 0.48 * recoilAmount);
          radial = 0.7 * length + bend * Math.sin(turn);
          sideways = hand * (0.09 + bend * (1 - Math.cos(turn)));
          vertical =
            0.095 + 0.14 * Math.sin(turn - 0.65) + (0.055 + 0.09 * (i % 3)) * Math.sin(turn * 0.57);
        }
        const spread = 0.77 + 0.23 * rise - 0.12 * dive;
        controls[j].set(
          bodyX + spread * (dx * radial - dz * sideways),
          depth + lift + vertical + 0.055 * t * wave,
          bodyZ + spread * (dz * radial + dx * sideways),
        );
      }
    }
    cups.count = 0;
    for (const arm of arms) arm.skin(cups);
    cups.instanceMatrix.needsUpdate = true;
    shadow.uniforms.strength.value = flight
      ? 0.25 + 0.67 * smooth(progress, 0, 0.25)
      : 0.76 * (1 - smooth(progress, 0.67, 1));
    shadow.uniforms.ink.value = miss ? Math.sin(Math.PI * progress) ** 0.72 : 0;
    shadow.uniforms.time.value = time * 3;
    wakeMaterial.opacity = (flight ? 0.48 : 0.57) * (1 - dive);
    for (let i = 0; i < ripples.length; i++) {
      const atHand = i === 2,
        center = atHand ? 0 : bodyX;
      const radius = atHand
        ? 0.38 + 0.32 * (flight ? wrap : progress)
        : 0.39 + 0.11 * i + 0.36 * (flight ? rise : progress);
      ripples[i].position.x = center;
      ripples[i].position.z = atHand ? 0 : bodyZ;
      ripples[i].scale.set(radius, 1, radius * (atHand ? 0.87 : 0.73));
      ripples[i].rotation.y = time * (i % 2 ? -0.7 : 0.56) + i * 1.8;
      ripples[i].visible = atHand ? !flight || progress > 0.81 : !flight || progress > 0.04;
    }
    bubbles.count = 0;
    for (let i = 0; i < 14; i++) {
      const age = flight
        ? (progress - 0.05 - (i % 6) * 0.054) / 0.57
        : (progress - 0.06 - (i % 6) * 0.048) / 0.54;
      if (age <= 0 || age >= 1) continue;
      const angle = i * 2.39996,
        radius = 0.42 + age * 0.39;
      const x = flight ? bodyX : 0,
        z = flight ? bodyZ : 0;
      droplet.position.set(
        x + radius * Math.cos(angle),
        0.044 + Math.sin(age * Math.PI) * (0.11 + 0.065 * (i % 5)),
        z + 0.8 * radius * Math.sin(angle),
      );
      const size = (0.019 + 0.013 * (i % 3)) * Math.sin(age * Math.PI);
      droplet.scale.set(size, size * 1.27, size);
      droplet.updateMatrix();
      bubbles.setMatrixAt(bubbles.count++, droplet.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }
  pose('flight', 0, 'miss');
  return { group, pose };
}
