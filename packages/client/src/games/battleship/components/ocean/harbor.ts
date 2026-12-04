import * as THREE from 'three';

type Point = [number, number, number];
type Batch = { positions: number[]; normals: number[]; colors: number[] };

// Bake the stationary, individually painted parts into one lit mesh and one lamp mesh.
export function createHarbor(gridSize: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Breakwater and harbor';
  const solid: Batch = { positions: [], normals: [], colors: [] };
  const lights: Batch = { positions: [], normals: [], colors: [] };
  const color = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const identity = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  function part(
    shape: THREE.BufferGeometry,
    paint: string,
    at: Point,
    rotation = identity,
    scale = one,
    glow = false,
  ) {
    matrix.compose(new THREE.Vector3(...at), rotation, scale);
    shape.applyMatrix4(matrix);
    const vertex = shape.getAttribute('position');
    const normal = shape.getAttribute('normal');
    const index = shape.getIndex();
    color.set(paint);
    const batch = glow ? lights : solid;
    const count = index ? index.count : vertex.count;
    for (let i = 0; i < count; i++) {
      const j = index ? index.getX(i) : i;
      batch.positions.push(vertex.getX(j), vertex.getY(j), vertex.getZ(j));
      batch.normals.push(normal.getX(j), normal.getY(j), normal.getZ(j));
      batch.colors.push(color.r, color.g, color.b);
    }
    shape.dispose();
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: string,
    yaw = 0,
    glow = false,
  ) {
    part(
      new THREE.BoxGeometry(w, h, d),
      paint,
      [x, y, z],
      new THREE.Quaternion().setFromAxisAngle(up, yaw),
      one,
      glow,
    );
  }
  function drum(
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    h: number,
    paint: string,
    sides = 16,
    glow = false,
  ) {
    part(
      new THREE.CylinderGeometry(top, bottom, h, sides),
      paint,
      [x, y + h / 2, z],
      identity,
      one,
      glow,
    );
  }
  function beam(from: Point, to: Point, r: number, paint: string, sides = 6) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const axis = b.clone().sub(a);
    const center = a.add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(up, axis.clone().normalize());
    part(
      new THREE.CylinderGeometry(r, r, axis.length(), sides),
      paint,
      [center.x, center.y, center.z],
      q,
    );
  }
  function panel(vertices: Point[], paint: string, triangles: number[]) {
    const geom = new THREE.BufferGeometry();
    const xyz = triangles.flatMap((index) => vertices[index]);
    geom.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    geom.computeVertexNormals();
    part(geom, paint, [0, 0, 0]);
  }
  // A clipped-corner marine instrument case. Each change of gauge has a pencil bevel.
  function casing(
    w: number,
    d: number,
    chamfer: number,
    base: number,
    top: number,
    flare: number,
    paint: string,
  ) {
    const ring = (a: number, b: number, y: number): Point[] => [
      [-a + chamfer, y, -b],
      [-a, y, -b + chamfer],
      [-a, y, b - chamfer],
      [-a + chamfer, y, b],
      [a - chamfer, y, b],
      [a, y, b - chamfer],
      [a, y, -b + chamfer],
      [a - chamfer, y, -b],
    ];
    const lower = ring(w - flare, d - flare, base);
    const upper = ring(w, d, top);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      panel([lower[i], lower[j], upper[j], upper[i]], paint, [0, 1, 2, 0, 2, 3]);
    }
    panel(upper, paint, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
  }
  const half = gridSize / 2;
  const rim = half + 0.73;
  casing(rim - 0.12, rim - 0.12, 0.26, -0.98, -0.87, 0.13, '#122937');
  casing(rim - 0.055, rim - 0.055, 0.24, -0.87, -0.72, 0.065, '#284859');
  casing(rim - 0.035, rim - 0.035, 0.23, -0.72, -0.665, 0.02, '#a1bbc1');
  casing(rim, rim, 0.24, -0.665, -0.25, 0.035, '#183c50');
  casing(rim + 0.012, rim + 0.012, 0.24, -0.25, -0.202, 0.012, '#61c4c6');
  casing(rim + 0.018, rim + 0.018, 0.24, -0.202, -0.12, 0.006, '#395f6a');
  casing(rim, rim, 0.24, -0.12, -0.02, -0.018, '#254856');
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= gridSize; i += 2) {
      const t = -half + i;
      box(t, -0.454, sign * (rim - 0.005), 0.15, 0.038, 0.028, '#89a7ad');
      box(sign * (rim - 0.005), -0.454, t, 0.028, 0.038, 0.15, '#89a7ad');
    }
  }

  // A wave-cut shelf, with tide lines and a ring of sea-worn basalt around the keeper's station.
  const lightX = -half - 1.13;
  const lightZ = -half - 0.98;
  const rockShape = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    shade: string,
    seed: number,
  ) => {
    const shape = new THREE.IcosahedronGeometry(1, 0);
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0.16 * Math.cos(seed), seed * 1.7, 0.1 * Math.sin(seed)),
    );
    part(shape, shade, [x, y, z], q, new THREE.Vector3(sx, sy, sz));
  };
  const stone = ['#657e83', '#8da39f', '#607d81', '#748d90', '#b0b6a5'];
  rockShape(lightX + 0.1, -0.49, lightZ + 0.08, 0.83, 0.56, 0.83, '#3c6570', 3);
  for (let i = 0; i < 15; i++) {
    const a = (i * Math.PI * 2) / 15;
    const x = lightX + Math.cos(a) * 0.54;
    const z = lightZ + Math.sin(a) * 0.55;
    rockShape(
      x,
      -0.145 + 0.04 * Math.sin(i * 2),
      z,
      0.2 + 0.06 * Math.cos(i),
      0.17,
      0.23,
      stone[i % 5],
      i,
    );
    if (i % 2 === 0) {
      rockShape(
        x + Math.cos(a) * 0.13,
        -0.185,
        z + Math.sin(a) * 0.13,
        0.21,
        0.028,
        0.14,
        '#94caca',
        i + 0.8,
      );
    }
  }
  drum(lightX, -0.32, lightZ, 0.52, 0.47, 0.41, '#627c7d', 9);
  drum(lightX, 0.09, lightZ, 0.47, 0.47, 0.06, '#a0a490', 9);
  drum(lightX, 0.15, lightZ, 0.33, 0.31, 0.13, '#dedaca');
  const foot = 0.27;
  const body = [
    [0.0, 0.32, '#eee5cc'],
    [0.32, 0.26, '#d45c4d'],
    [0.58, 0.35, '#eee5cc'],
    [0.93, 0.26, '#cf584e'],
    [1.19, 0.28, '#f2e8cd'],
  ] as const;
  for (const [start, height, paint] of body) {
    const radius = (v: number) => 0.29 - (0.076 * v) / 1.47;
    drum(lightX, foot + start, lightZ, radius(start), radius(start + height), height, paint, 20);
  }
  // Door jamb, tower windows and lamp gallery face the water.
  box(lightX, 0.48, lightZ + 0.273, 0.147, 0.32, 0.035, '#9b8e7e');
  box(lightX, 0.465, lightZ + 0.293, 0.102, 0.267, 0.016, '#29454a');
  for (const y of [0.86, 1.4]) {
    box(lightX + 0.015, y, lightZ + 0.259 - (y - 0.86) * 0.062, 0.085, 0.136, 0.022, '#607780');
    box(
      lightX + 0.015,
      y + 0.003,
      lightZ + 0.273 - (y - 0.86) * 0.062,
      0.051,
      0.094,
      0.016,
      '#b8dfd9',
      0,
      true,
    );
  }
  const gallery = foot + 1.47;
  drum(lightX, gallery - 0.027, lightZ, 0.232, 0.331, 0.078, '#647c82');
  drum(lightX, gallery + 0.051, lightZ, 0.332, 0.332, 0.056, '#344b55');
  drum(lightX, gallery + 0.107, lightZ, 0.218, 0.218, 0.286, '#416a72', 10);
  drum(lightX, gallery + 0.124, lightZ, 0.223, 0.223, 0.219, '#ffcb78', 10, true);
  for (let i = 0; i < 10; i++) {
    const a = (2 * Math.PI * i) / 10;
    const b = (2 * Math.PI * (i + 1)) / 10;
    const point = (angle: number, radius: number, y: number): Point => [
      lightX + Math.sin(angle) * radius,
      y,
      lightZ + Math.cos(angle) * radius,
    ];
    beam(point(a, 0.228, gallery + 0.111), point(a, 0.228, gallery + 0.385), 0.013, '#344c51');
    beam(point(a, 0.307, gallery + 0.102), point(a, 0.307, gallery + 0.234), 0.009, '#405460');
    beam(point(a, 0.307, gallery + 0.234), point(b, 0.307, gallery + 0.234), 0.01, '#c1cfbd');
  }
  drum(lightX, gallery + 0.38, lightZ, 0.274, 0.26, 0.043, '#3b535e');
  drum(lightX, gallery + 0.423, lightZ, 0.27, 0.045, 0.207, '#cb5c4e', 12);
  drum(lightX, gallery + 0.628, lightZ, 0.033, 0.015, 0.12, '#61737a', 8);

  function shed(
    x: number,
    z: number,
    width: number,
    depth: number,
    base: number,
    height: number,
    wall: string,
    roof: string,
  ) {
    box(x, base + height / 2, z, width, height, depth, wall);
    const r = height * 0.41,
      y = base + height,
      w = width * 0.55,
      d = depth * 0.56;
    // The ridge follows the quay, with a separate flashing along its crest.
    panel(
      [
        [x - w, y, z - d],
        [x + w, y, z - d],
        [x + w, y + r, z],
        [x - w, y + r, z],
      ],
      roof,
      [0, 3, 2, 0, 2, 1],
    );
    panel(
      [
        [x - w, y + r, z],
        [x + w, y + r, z],
        [x + w, y, z + d],
        [x - w, y, z + d],
      ],
      roof,
      [0, 3, 2, 0, 2, 1],
    );
    panel(
      [
        [x - w, y, z - d],
        [x - w, y + r, z],
        [x - w, y, z + d],
      ],
      wall,
      [0, 2, 1],
    );
    panel(
      [
        [x + w, y, z - d],
        [x + w, y + r, z],
        [x + w, y, z + d],
      ],
      wall,
      [0, 1, 2],
    );
    box(x, y + r + 0.006, z, width * 1.105, 0.025, 0.035, '#7c8790');
  }
  const cabinX = lightX + 0.55,
    cabinZ = lightZ - 0.21;
  rockShape(cabinX, -0.19, cabinZ, 0.49, 0.3, 0.36, '#73908c', 2.5);
  box(cabinX, 0.046, cabinZ, 0.72, 0.14, 0.47, '#839795');
  shed(cabinX, cabinZ, 0.62, 0.4, 0.112, 0.35, '#ede0bf', '#8e514a');
  box(cabinX - 0.15, 0.257, cabinZ + 0.205, 0.12, 0.275, 0.022, '#42646a');
  box(cabinX + 0.13, 0.307, cabinZ + 0.21, 0.151, 0.125, 0.022, '#315865');
  box(cabinX + 0.13, 0.307, cabinZ + 0.224, 0.105, 0.078, 0.012, '#f8d29c', 0, true);
  box(cabinX - 0.2, 0.59, cabinZ - 0.08, 0.074, 0.24, 0.078, '#9b675a');

  // A working quay with plank decking, piles, mooring bollards and a lattice jib.
  const qx = half + 0.13,
    qz = -half - 1.21;
  const quayW = 3.15,
    quayD = 1.04;
  box(qx, -0.38, qz, quayW, 0.39, quayD, '#33515b');
  box(qx, -0.156, qz, quayW + 0.05, 0.071, quayD + 0.028, '#9aada8');
  box(qx, -0.093, qz, quayW + 0.05, 0.058, quayD + 0.03, '#b5a989');
  for (let k = 0; k < 27; k++) {
    const dx = (k - 13) * 0.115;
    box(qx + dx, -0.06, qz, 0.105, 0.012, quayD * 0.975, k % 4 === 0 ? '#a79d83' : '#b7aa8d');
  }
  for (let i = 0; i < 7; i++) {
    const x = qx - 1.44 + i * 0.48;
    for (const side of [-1, 1]) {
      drum(x, -0.72, qz + side * 0.482, 0.058, 0.057, 0.66, '#56686d', 8);
      box(x, -0.235, qz + side * 0.52, 0.095, 0.24, 0.04, '#293f48');
    }
  }
  for (const x of [qx - 1.4, qx - 0.55, qx + 0.45, qx + 1.4]) {
    drum(x, -0.054, qz + 0.411, 0.046, 0.047, 0.073, '#334b55', 8);
    drum(x, 0.018, qz + 0.411, 0.066, 0.065, 0.027, '#c79b58', 8);
  }
  const wx = qx + 0.82,
    wz = qz - 0.17;
  shed(wx, wz, 0.95, 0.55, -0.05, 0.48, '#678b8f', '#415c68');
  for (let i = 0; i < 3; i++) {
    box(wx - 0.28 + i * 0.28, 0.158, wz + 0.282, 0.212, 0.32, 0.022, '#273f4b');
    box(wx - 0.28 + i * 0.28, 0.19, wz + 0.297, 0.184, 0.224, 0.015, '#a2b4ac');
    box(wx - 0.28 + i * 0.28, 0.274, wz + 0.31, 0.167, 0.033, 0.012, '#f5c77f', 0, true);
  }
  const cargo = (x: number, y: number, z: number, paint: string) => {
    box(x, y + 0.085, z, 0.42, 0.17, 0.19, paint);
    for (let i = 0; i < 5; i++)
      box(x - 0.17 + i * 0.085, y + 0.088, z + 0.097, 0.011, 0.132, 0.009, '#6a7a79');
    box(x, y + 0.168, z, 0.403, 0.015, 0.173, '#c9b6a0');
  };
  cargo(qx - 0.11, -0.052, qz + 0.19, '#a85d53');
  cargo(qx - 0.12, 0.12, qz + 0.19, '#477e87');
  cargo(qx + 0.35, -0.052, qz + 0.24, '#bc8e54');
  cargo(qx - 0.36, -0.052, qz - 0.22, '#ab6d59');
  const cx = qx - 0.96,
    cz = qz - 0.04;
  const iron = '#bbc0a6',
    yellow = '#d3a862',
    dark = '#52656b';
  for (const dx of [-0.18, 0.18])
    for (const dz of [-0.17, 0.17]) {
      box(cx + dx, -0.008, cz + dz, 0.13, 0.109, 0.14, dark);
      beam([cx + dx, 0.04, cz + dz], [cx + dx * 0.63, 0.95, cz + dz * 0.63], 0.035, iron);
    }
  for (const dz of [-0.165, 0.165]) {
    beam([cx - 0.18, 0.03, cz + dz], [cx + 0.136, 0.65, cz + dz * 0.72], 0.022, yellow);
    beam([cx + 0.18, 0.03, cz + dz], [cx - 0.136, 0.65, cz + dz * 0.72], 0.022, yellow);
  }
  box(cx, 0.927, cz, 0.36, 0.091, 0.34, dark);
  drum(cx, 0.976, cz, 0.129, 0.127, 0.064, iron, 14);
  box(cx + 0.027, 1.116, cz, 0.39, 0.195, 0.258, yellow);
  box(cx + 0.096, 1.245, cz, 0.235, 0.096, 0.23, '#678d92');
  box(cx + 0.096, 1.302, cz, 0.275, 0.028, 0.256, '#eee2bd');
  const a: Point = [cx - 0.12, 1.146, cz],
    tip: Point = [cx - 0.66, 1.71, cz];
  for (const side of [-1, 1]) {
    const z = cz + side * 0.047;
    beam([a[0], a[1], z], [tip[0], tip[1], z], 0.027, yellow);
    beam([a[0] + 0.13, a[1] + 0.019, z], [tip[0], tip[1] + 0.12, z], 0.023, iron);
    for (let i = 0; i < 4; i++) {
      const t = i / 4,
        s = (i + 1) / 4;
      beam(
        [a[0] + (tip[0] - a[0]) * t, a[1] + (tip[1] - a[1]) * t, z],
        [a[0] + (tip[0] - a[0]) * s + 0.1 * (1 - s), a[1] + (tip[1] - a[1]) * s + 0.1, z],
        0.013,
        yellow,
      );
    }
  }
  beam([cx + 0.15, 1.202, cz], [cx + 0.02, 1.58, cz], 0.021, dark);
  beam([cx + 0.02, 1.58, cz], [tip[0], tip[1] + 0.09, cz], 0.008, dark);
  beam([tip[0], tip[1], cz], [tip[0], 0.66, cz], 0.009, '#3a4950');
  drum(tip[0], 0.604, cz, 0.054, 0.034, 0.075, yellow, 8);

  // Small channel markers occupy the outside corners opposite the high waterfront.
  function buoy(x: number, z: number, paint: string, starboard: boolean) {
    drum(x, -0.22, z, 0.225, 0.21, 0.09, '#68a4a4', 14);
    drum(x, -0.15, z, 0.2, 0.235, 0.057, '#b7e1d4', 16);
    drum(x, -0.13, z, 0.17, 0.147, 0.141, '#355d65', 14);
    drum(x, 0.007, z, 0.144, 0.105, 0.143, paint, 12);
    drum(x, 0.15, z, 0.104, 0.095, 0.052, '#e2debb', 12);
    drum(x, 0.201, z, 0.097, 0.075, 0.114, paint, 12);
    for (let i = 0; i < 3; i++) {
      const ang = (2 * Math.PI * i) / 3;
      beam(
        [x + Math.cos(ang) * 0.08, 0.314, z + Math.sin(ang) * 0.08],
        [x + Math.cos(ang) * 0.042, 0.51, z + Math.sin(ang) * 0.042],
        0.012,
        '#476475',
      );
    }
    drum(x, 0.5, z, starboard ? 0.066 : 0.053, starboard ? 0 : 0.053, 0.083, paint, 8);
    drum(x, 0.584, z, 0.025, 0.016, 0.041, '#ffcb80', 8, true);
  }
  buoy(-half - 0.78, half + 0.66, '#df725c', false);
  buoy(half + 0.68, half + 0.74, '#56a98d', true);

  for (const [batch, material] of [
    [solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.71, metalness: 0.13 })],
    [lights, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })],
  ] as const) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(batch.normals, 3));
    geo.computeBoundingSphere();
    group.add(new THREE.Mesh(geo, material));
  }
  return group;
}
