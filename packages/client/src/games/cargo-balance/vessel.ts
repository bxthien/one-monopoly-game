import * as T from 'three';
import { sampleOceanHeight } from '../battleship/components/ocean/swell.js';
import { BAY_X, BAY_Z, VESSELS, type VesselId, type VesselSpec } from './spec.js';
import {
  PaintedParts,
  yardFinish,
  lettering,
  oneMark,
  type Point,
  type Sign,
} from './modelWorkshop.js';

const ivory = '#eee9d8',
  rail = '#d9dcd1',
  steel = '#5d777d',
  dark = '#303d44',
  brass = '#d7a44e';
const paint = {
  magenta: { hull: '#c52265', trim: '#8d174f', hatch: '#647d80', name: 'ONE MAGENTA' },
  apus: { hull: '#1b696e', trim: '#c52b73', hatch: '#58767d', name: 'ONE APUS' },
  feeder: { hull: '#2e465f', trim: '#df9d39', hatch: '#697c83', name: 'ONE FEEDER' },
};
type Paint = typeof paint.magenta;
interface Station {
  z: number;
  b: number;
  sheer: number;
  keel: number;
  rake: number;
}

function shellStations(v: VesselSpec): Station[] {
  const w = v.width / 2,
    l = v.length / 2,
    ext = Math.min(4.75, v.width * 0.45),
    depth = Math.min(2.2, v.width * 0.22);
  return [
    [-l - ext, 0.025, 0.36, 0.35],
    [-l - ext * 0.91, 0.145, 0.31, 0.48],
    [-l - ext * 0.79, 0.31, 0.24, 0.63],
    [-l - ext * 0.62, 0.54, 0.16, 0.76],
    [-l - ext * 0.44, 0.72, 0.092, 0.86],
    [-l - ext * 0.26, 0.87, 0.046, 0.94],
    [-l - ext * 0.11, 0.97, 0.014, 0.99],
    [-l, 1, 0, 1],
    [-l * 0.79, 1, 0, 1],
    [0, 1, 0, 1],
    [l * 0.83, 1, 0, 1],
    [l, 1, 0, 1],
    [l + v.sternDepth * 0.73, 1, 0, 0.95],
    [l + v.sternDepth, 0.98, 0.035, 0.78],
  ].map(([z, beam, rise, d]) => ({
    z,
    b: w * beam,
    sheer: v.deckY + rise,
    keel: -depth * d,
    rake: 0.62 * Math.max(0, (-l - z) / ext) ** 2,
  }));
}

function patch(p: PaintedParts, corners: Point[], normal: Point, tint: string) {
  const a = new T.Vector3(...corners[0]),
    b = new T.Vector3(...corners[1]),
    c = new T.Vector3(...corners[2]);
  const reverse =
    b
      .sub(a)
      .cross(c.sub(a))
      .dot(new T.Vector3(...normal)) < 0;
  const idx = reverse ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3],
    verts = idx.flatMap((i) => corners[i]);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  p.add(geo, tint);
}
function hull(p: PaintedParts, v: VesselSpec, livery: Paint, stations: Station[]) {
  function at(s: Station, y: number) {
    return s.z + s.rake * T.MathUtils.clamp((s.sheer - y) / (s.sheer + 0.4), 0, 1);
  }
  function ribs(s: Station) {
    return [
      [s.keel, 0.32],
      [s.keel * 0.88, 0.67],
      [s.keel * 0.55, 0.89],
      [-0.16, 0.98],
      [0.035, 0.996],
      [0.13, 1],
      [0.197, 1],
      [s.sheer, 1],
    ];
  }
  const bands = ['#7d3837', '#923f3d', '#9c4746', '#a44945', '#413f40', '#e2dfc7', livery.hull];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      b = stations[i],
      ra = ribs(a),
      rb = ribs(b);
    for (const side of [-1, 1]) {
      for (let j = 0; j < ra.length - 1; j++) {
        patch(
          p,
          [
            [a.b * side * ra[j][1], ra[j][0], at(a, ra[j][0])],
            [a.b * side * ra[j + 1][1], ra[j + 1][0], at(a, ra[j + 1][0])],
            [b.b * side * rb[j + 1][1], rb[j + 1][0], at(b, rb[j + 1][0])],
            [b.b * side * rb[j][1], rb[j][0], at(b, rb[j][0])],
          ],
          [side, 0, 0],
          bands[j],
        );
      }
      if (a.z < -v.length / 2)
        p.rod(
          [side * a.b, a.sheer + 0.03, a.z],
          [side * b.b, b.sheer + 0.03, b.z],
          0.05,
          livery.trim,
          'enamel',
        );
    }
    patch(
      p,
      [
        [-a.b, a.sheer - 0.004, a.z],
        [a.b, a.sheer - 0.004, a.z],
        [b.b, b.sheer - 0.004, b.z],
        [-b.b, b.sheer - 0.004, b.z],
      ],
      [0, 1, 0],
      '#495d62',
    );
    patch(
      p,
      [
        [-a.b * 0.32, a.keel, at(a, a.keel)],
        [a.b * 0.32, a.keel, at(a, a.keel)],
        [b.b * 0.32, b.keel, at(b, b.keel)],
        [-b.b * 0.32, b.keel, at(b, b.keel)],
      ],
      [0, -1, 0],
      '#783631',
    );
  }
  for (const [station, sign] of [
    [stations[0], -1],
    [stations.at(-1)!, 1],
  ] as const) {
    const rings = ribs(station);
    for (let i = 0; i < rings.length - 1; i++) {
      const [a, x] = rings[i],
        [b, y] = rings[i + 1],
        w = station.b;
      patch(
        p,
        [
          [-w * x, a, at(station, a)],
          [w * x, a, at(station, a)],
          [w * y, b, at(station, b)],
          [-w * y, b, at(station, b)],
        ],
        [0, 0, sign],
        bands[i],
      );
    }
  }
  const ext = Math.min(4.75, v.width * 0.45),
    nose = -v.length / 2 - ext;
  p.oval([0, -0.47, nose + 0.12], [v.width * 0.068, 0.39, 0.7], '#984541');
}
const loadline: Sign = (ctx) => {
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fff7de';
  ctx.beginPath();
  ctx.arc(73, 64, 26, 0, Math.PI * 2);
  ctx.moveTo(24, 64);
  ctx.lineTo(121, 64);
  ctx.moveTo(146, 18);
  ctx.lineTo(146, 112);
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(146, 24 + i * 18);
    ctx.lineTo(i % 2 ? 197 : 185, 24 + i * 18);
  }
  ctx.stroke();
  ctx.fillStyle = '#fff7de';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('LR', 29, 109);
};
const draft: Sign = (ctx) => {
  ctx.fillStyle = '#faf6de';
  ctx.font = 'bold 25px monospace';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(44, 12 + i * 29, 50 - (i % 2) * 9, 3);
    ctx.fillText(String(6 + i * 2), 108, 23 + i * 29);
  }
};
function hullPrint(p: PaintedParts, v: VesselSpec, livery: Paint) {
  const w = v.width / 2,
    l = v.length / 2,
    d = v.deckY;
  for (const side of [-1, 1]) {
    const u: Point = [0, 0, -side],
      up: Point = [0, 1, 0],
      x = side * (w + 0.012);
    p.plate(
      [x, d * 0.6, -l * 0.06],
      u,
      up,
      Math.min(5.3, v.length * 0.27),
      d * 0.78,
      'one-hull',
      oneMark,
    );
    p.plate([x, d * 0.47, l * 0.56], u, up, 0.85, 0.59, 'plimsoll', loadline);
    p.plate([x, d * 0.36, -l * 0.89], u, up, 0.25, 0.64, 'draft', draft);
    p.plate([x, d * 0.77, -l * 0.72], u, up, 2.55, 0.32, livery.name, lettering(livery.name));
    // Fairleads and wear plates sit inside the edge of the working deck.
    for (const z of [-l + 0.62, l - 0.62, l + v.sternDepth * 0.75]) {
      p.box([side * (w - 0.034), d - 0.12, z], [0.08, 0.16, 0.39], livery.trim, 'steel', 0.035);
      p.box([side * (w + 0.012), d - 0.12, z], [0.015, 0.068, 0.229], dark, 'rubber', 0.007);
    }
    if (livery.trim !== paint.magenta.trim)
      p.box([side * (w + 0.004), d - 0.14, 0], [0.014, 0.11, v.length], livery.trim);
  }
}
function workingDeck(p: PaintedParts, v: VesselSpec, colors: Paint) {
  const { deckY: y, width: w, length: l, lanes, bays } = v;
  for (const side of [-1, 1])
    p.box([side * (w / 2 - 0.045), y + 0.07, 0], [0.09, 0.14, l], colors.trim, 'enamel', 0.012);
  p.box([0, y + 0.07, -l / 2 + 0.045], [w, 0.14, 0.09], colors.trim, 'enamel', 0.012);
  for (let bay = 0; bay < bays; bay++)
    for (let lane = 0; lane < lanes; lane++) {
      const x = (lane - (lanes - 1) / 2) * BAY_X,
        z = (bay - (bays - 1) / 2) * BAY_Z;
      p.box(
        [x, y - 0.037, z],
        [BAY_X - 0.1, 0.073, BAY_Z - 0.105],
        bay % 2 ? colors.hatch : '#748a8c',
        'steel',
        0.027,
      );
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          const xx = x + side * (BAY_X / 2 - 0.19),
            zz = z + end * (BAY_Z / 2 - 0.17);
          p.box([xx, y + 0.015, zz], [0.23, 0.031, 0.22], '#cdb563', 'steel', 0.012);
          p.box([xx, y + 0.039, zz], [0.105, 0.032, 0.06], '#5b6c64', 'steel', 0.012);
          p.box([xx - side * 0.27, y + 0.006, zz], [0.26, 0.013, 0.038], '#f0d78b');
          p.box([xx, y + 0.006, zz - end * 0.25], [0.037, 0.013, 0.23], '#f0d78b');
        }
        const gx = x + side * 0.31;
        p.box([gx, y + 0.001, z], [0.052, 0.01, 0.056], '#566e6e', 'steel');
      }
      p.box([x, y + 0.002, z - BAY_Z * 0.472], [BAY_X - 0.25, 0.009, 0.032], '#4f6566', 'steel');
      p.box([x - BAY_X * 0.471, y + 0.002, z], [0.03, 0.009, BAY_Z - 0.27], '#596e70', 'steel');
      p.box([x, y + 0.005, z], [0.044, 0.011, 0.39], '#d0d1ba');
      p.box([x, y + 0.005, z], [0.35, 0.011, 0.042], '#d0d1ba');
      if (lane === 0)
        p.plate(
          [x - BAY_X * 0.32, y + 0.009, z - 0.81],
          [1, 0, 0],
          [0, 0, -1],
          0.62,
          0.39,
          'bay' + bay,
          lettering(String(1 + bay * 2).padStart(2, '0'), '', '#dce0cd'),
        );
    }
  for (let z = -l / 2 + 0.37; z < l / 2 - 0.18; z += 0.92)
    p.box([0, y + 0.013, z], [0.04, 0.008, 0.48], '#e4d6a8');
}
function foregear(p: PaintedParts, v: VesselSpec, c: Paint) {
  const l = v.length / 2,
    ext = Math.min(4.75, v.width * 0.45),
    deck = v.deckY,
    z = -l - ext * 0.39;
  const w = v.width / 2;
  // An actual chain wheel, warping drum and paired chain guides run forward of the first hatch.
  for (const sign of [-1, 1]) {
    const x = sign * w * 0.3;
    p.box([x, deck + 0.15, z], [0.55, 0.24, 0.6], c.trim, 'enamel', 0.05);
    p.rod([x - 0.31, deck + 0.38, z], [x + 0.31, deck + 0.38, z], 0.16, '#435758', 'steel', 18);
    for (const off of [-0.23, 0.23])
      p.rod(
        [x + off - 0.025, deck + 0.38, z],
        [x + off + 0.025, deck + 0.38, z],
        0.235,
        '#586c68',
        'steel',
        20,
      );
    for (let i = 0; i < 6; i++)
      p.torus(
        [x, deck + 0.12, z - 0.27 - i * 0.107],
        0.063,
        0.017,
        i % 2 ? 'x' : 'y',
        '#454e4b',
        'steel',
      );
    const bZ = -l - ext * 0.27;
    for (const off of [-0.11, 0.11]) {
      p.rod(
        [sign * w * 0.61, deck + 0.08, bZ + off],
        [sign * w * 0.61, deck + 0.26, bZ + off],
        0.073,
        '#454e4d',
        'steel',
      );
      p.rod(
        [sign * w * 0.61, deck + 0.25, bZ + off],
        [sign * w * 0.61, deck + 0.28, bZ + off],
        0.092,
        '#667271',
        'steel',
      );
    }
    const path: [[number, number], [number, number], [number, number]] = [
      [w * 0.72, -l - ext * 0.33],
      [w * 0.37, -l - ext * 0.71],
      [w * 0.05, -l - ext * 0.96],
    ];
    for (const [xx, zz] of path)
      p.rod([sign * xx, deck + 0.15, zz], [sign * xx, deck + 0.47, zz], 0.024, rail);
    for (let i = 1; i < path.length; i++)
      p.rod(
        [sign * path[i - 1][0], deck + 0.47, path[i - 1][1]],
        [sign * path[i][0], deck + 0.47, path[i][1]],
        0.025,
        rail,
      );
  }
  const mastZ = -l - ext * 0.7;
  p.rod([0, deck + 0.15, mastZ], [0, deck + 1.65, mastZ], 0.061, '#ba9259', 'enamel', 12, 0.032);
  p.rod([-0.29, deck + 1.35, mastZ], [0.29, deck + 1.35, mastZ], 0.027, ivory);
  p.rod([0, deck + 1.58, mastZ], [0, deck + 1.72, mastZ], 0.042, brass, 'steel');
}
function windows(p: PaintedParts, w: number, baseY: number, z: number, depth: number) {
  const y = baseY + 0.01,
    tint = '#2d5462';
  for (const end of [-1, 1]) {
    const count = Math.max(5, Math.round(w / 0.7)),
      span = w - 0.35;
    for (let i = 0; i < count; i++) {
      const x = span * ((i + 0.5) / count - 0.5);
      p.box(
        [x, y, z + end * (depth / 2 + 0.013)],
        [span / count - 0.071, 0.267, 0.036],
        tint,
        'glass',
        0.016,
      );
      p.box(
        [x, y + 0.092, z + end * (depth / 2 + 0.034)],
        [span / count - 0.094, 0.035, 0.008],
        '#74959d',
        'glass',
      );
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++)
      p.box(
        [side * (w / 2 + 0.01), y, z + (i - 1) * depth * 0.265],
        [0.032, 0.265, depth * 0.22],
        tint,
        'glass',
        0.012,
      );
}
function aftHouse(p: PaintedParts, v: VesselSpec, c: Paint, id: VesselId) {
  const y = v.deckY,
    w = v.width,
    l = v.length / 2,
    z = l + v.sternDepth / 2,
    d = v.sternDepth;
  const scale = id === 'feeder' ? 0.89 : 1,
    bridgeY = y + 2.1;
  p.box([0, y + 0.19, z], [w, 0.38, d], c.hull, 'enamel', 0.1);
  p.box([0, y + 1.01, z], [w * 0.81, 1.98, d - 0.06], ivory, 'enamel', 0.13);
  const ledge = bridgeY - 0.02;
  p.box([0, y + 1.85, z], [w * 0.82, 0.065, d - 0.01], '#9eb3ae', 'steel');
  p.box([0, ledge, z], [w * 0.88, 0.115, d], rail, 'enamel', 0.05);
  const cabinW = w * 0.68,
    cabinD = d * 0.51,
    cz = z - 0.54;
  p.box([0, bridgeY + 0.35 * scale, cz], [cabinW, 0.77 * scale, cabinD], ivory, 'enamel', 0.105);
  windows(p, cabinW, bridgeY + 0.44 * scale, cz, cabinD);
  p.box(
    [0, bridgeY + 0.79 * scale, cz],
    [cabinW + 0.25, 0.11, cabinD + 0.29],
    '#e4e6d9',
    'enamel',
    0.049,
  );
  for (const side of [-1, 1]) {
    const xx = side * (w * 0.35);
    p.box([xx, bridgeY + 0.02, cz], [w * 0.24, 0.105, 1.04], '#b9c5bd', 'steel', 0.035);
    p.box([side * w * 0.452, bridgeY + 0.17, cz], [0.1, 0.27, 0.91], ivory);
    p.box(
      [side * w * 0.454, bridgeY + 0.29, cz - 0.37],
      [0.13, 0.12, 0.14],
      side > 0 ? '#45b889' : '#e1514a',
      'lamp',
      0.03,
    );
    for (let i = 0; i < 3; i++)
      for (let row = 0; row < 2; row++) {
        p.box(
          [side * (w * 0.405 + 0.008), y + 0.77 + row * 0.51, z + (i - 1) * 0.64],
          [0.035, 0.23, 0.36],
          '#37525a',
          'glass',
          0.012,
        );
      }
    for (let i = 0; i < 7; i++) {
      p.box(
        [side * (0.51 + i * 0.37), y + 1.32, l + 0.018],
        [0.24, 0.2, 0.03],
        '#48616a',
        'glass',
        0.012,
      );
    }
    const boatX = side * w * 0.447,
      by = y + 0.99,
      bz = z + 0.21;
    for (const dz of [-0.67, 0.67]) {
      p.rod(
        [side * w * 0.389, bridgeY + 0.03, bz + dz],
        [boatX, bridgeY + 0.38, bz + dz],
        0.047,
        '#bfcac0',
        'steel',
      );
      p.rod([boatX, bridgeY + 0.35, bz + dz], [boatX, by + 0.19, bz + dz], 0.014, dark, 'steel');
    }
    p.oval([boatX, by, bz], [0.269, 0.23, 0.91], '#d86b32');
    p.oval([boatX, by + 0.14, bz + 0.012], [0.198, 0.138, 0.55], '#f1913e');
    p.box([boatX + side * 0.183, by + 0.17, bz - 0.1], [0.043, 0.072, 0.46], '#455654', 'glass');
    p.box([boatX, by + 0.309, bz], [0.18, 0.022, 0.26], '#e5ad61');
  }
  // Exhaust uptakes and the editable radar are separate from the cargo collision block.
  const funnelZ = z + 0.77,
    fx = -w * 0.145,
    fh = 1.39 * scale;
  p.box([fx, bridgeY + fh * 0.51, funnelZ], [w * 0.235, fh, 0.78], c.trim, 'enamel', 0.1);
  p.box([fx, bridgeY + fh * 0.99, funnelZ], [w * 0.238, 0.19, 0.8], '#3b484b', 'steel', 0.06);
  for (const side of [-1, 1]) {
    p.rod(
      [fx + side * 0.23, bridgeY + fh, funnelZ],
      [fx + side * 0.23, bridgeY + fh + 0.18, funnelZ],
      0.13,
      '#455156',
      'steel',
      15,
    );
    p.plate(
      [fx + side * (w * 0.1175 + 0.01), bridgeY + fh * 0.6, funnelZ],
      [0, 0, -side],
      [0, 1, 0],
      0.64,
      0.29,
      'one-hull',
      oneMark,
    );
    p.plate(
      [fx, bridgeY + fh * 0.54, funnelZ + side * 0.405],
      [side, 0, 0],
      [0, 1, 0],
      w * 0.18,
      0.42,
      'one-hull',
      oneMark,
    );
  }
  p.box([w * 0.21, bridgeY + 0.15, z + 0.82], [w * 0.16, 0.28, 0.53], '#b5beba', 'steel', 0.038);
  for (let i = 0; i < 6; i++)
    p.box([w * 0.21, bridgeY + 0.3, z + 0.61 + i * 0.077], [w * 0.12, 0.02, 0.019], dark, 'steel');
  const mastX = w * 0.1,
    mastZ = cz + 0.16,
    radarY = bridgeY + 2.03 * scale;
  p.rod(
    [mastX, bridgeY + 0.81 * scale, mastZ],
    [mastX, radarY, mastZ],
    0.063,
    ivory,
    'enamel',
    14,
    0.038,
  );
  p.rod([mastX - 0.33, radarY - 0.34, mastZ], [mastX + 0.33, radarY - 0.34, mastZ], 0.028, ivory);
  p.rod(
    [mastX - 0.23, radarY - 0.34, mastZ],
    [mastX - 0.23, radarY + 0.37 * scale, mastZ],
    0.018,
    '#7d8782',
    'steel',
  );
  p.oval([mastX + 0.47, bridgeY + 0.96 * scale, mastZ], [0.15, 0.17, 0.15], '#efeedd');
  return [mastX, radarY, mastZ] as Point;
}

/** Keep the animated foam glued to world water level as the visible hull lists, trims and sinks. */
function hullFoam(root: T.Group, stations: Station[]) {
  const refs: { x: number; z: number; outer: boolean; phase: number }[] = [],
    faces: number[] = [];
  for (const side of [-1, 1]) {
    const base = refs.length;
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1],
        b = stations[i],
        steps = Math.max(2, Math.ceil((b.z - a.z) * 2));
      for (let j = 0; j <= steps; j++) {
        if (i > 1 && j === 0) continue;
        const t = j / steps,
          z = T.MathUtils.lerp(a.z + a.rake * 0.76, b.z + b.rake * 0.76, t),
          beam = T.MathUtils.lerp(a.b, b.b, t);
        for (const outer of [false, true])
          refs.push({ x: side * (beam + 0.035), z, outer, phase: z * 0.92 + side * 0.37 });
      }
    }
    for (let j = base; j < refs.length - 2; j += 2) faces.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  }
  const g = new T.BufferGeometry(),
    points = new T.Float32BufferAttribute(new Float32Array(refs.length * 3), 3);
  const color = new T.Float32BufferAttribute(new Float32Array(refs.length * 4), 4);
  g.setIndex(faces);
  g.setAttribute('position', points);
  g.setAttribute('color', color);
  const m = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(g, m);
  mesh.name = 'Hull foam';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  root.add(mesh);
  const matrix = new T.Matrix4();
  return {
    update(time: number, intensity: number) {
      matrix.makeRotationFromQuaternion(root.quaternion);
      const e = matrix.elements;
      for (let i = 0; i < refs.length; i++) {
        const r = refs[i],
          side = Math.sign(r.x),
          crest = 0.5 + 0.5 * Math.sin(time * 1.41 + r.phase * 2.58);
        const x = r.x + side * (r.outer ? 0.055 + 0.12 * crest + 0.15 * intensity : 0.006),
          z = r.z;
        const level = -root.position.y - e[1] * x - e[9] * z,
          upright = Math.max(0.32, e[5]),
          planeY = level / upright;
        const wx = root.position.x + e[0] * x + e[4] * planeY + e[8] * z,
          wz = root.position.z + e[2] * x + e[6] * planeY + e[10] * z;
        const water =
          sampleOceanHeight(wx * 0.6, wz * 0.6, time * 0.84) * 0.42 * (0.65 + 1.875 * intensity);
        const y = (level + water + 0.036) / upright;
        points.setXYZ(i, x, y, z);
        color.setXYZW(
          i,
          0.75,
          0.94,
          0.91,
          r.outer ? 0 : (0.28 + 0.39 * crest) * (0.72 + 0.28 * intensity),
        );
      }
      points.needsUpdate = true;
      color.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}

export function createBalanceVessel(id: VesselId, lowDetail = false) {
  const v = VESSELS[id],
    livery = paint[id],
    group = new T.Group(),
    finish = yardFinish(),
    p = new PaintedParts(finish, lowDetail);
  group.name = livery.name;
  const stations = shellStations(v);
  hull(p, v, livery, stations);
  hullPrint(p, v, livery);
  workingDeck(p, v, livery);
  foregear(p, v, livery);
  const mast = aftHouse(p, v, livery, id),
    body = p.mesh(livery.name + ' hull and accommodation');
  group.add(body);
  const apparatus = new PaintedParts(finish, lowDetail);
  apparatus.box([0, 0.024, 0], [1.3, 0.1, 0.12], '#f3f1d8', 'enamel', 0.024);
  for (const sign of [-1, 1])
    apparatus.box([sign * 0.61, 0.024, 0], [0.065, 0.105, 0.126], '#788c8e', 'steel', 0.012);
  apparatus.box([0, 0.014, 0], [0.19, 0.12, 0.2], '#a4b0ab', 'steel', 0.025);
  const radar = apparatus.mesh('Rotating navigation radar');
  radar.position.set(...mast);
  radar.rotation.y = 0.85;
  group.add(radar);
  const foam = hullFoam(group, stations);
  foam.update(0, 0);
  return {
    group,
    update(seconds: number, reducedMotion: boolean, swell = 0) {
      radar.rotation.y = reducedMotion ? 0.85 : 0.85 + seconds * 0.95;
      foam.update(reducedMotion ? 0 : seconds, T.MathUtils.clamp(swell, 0, 1));
    },
    dispose() {
      foam.dispose();
      body.geometry.dispose();
      radar.geometry.dispose();
      finish.dispose();
      group.removeFromParent();
      group.clear();
    },
  };
}
