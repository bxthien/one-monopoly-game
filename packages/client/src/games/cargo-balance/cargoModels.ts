import * as T from 'three';
import { CARGO, type CargoType, type CargoSpec } from './spec.js';
import {
  PaintedParts,
  yardFinish,
  oneMark,
  lettering,
  type Sign,
  type YardFinish,
} from './modelWorkshop.js';

const darkSteel = '#394849',
  galvanized = '#a2a59a',
  brass = '#c6a75c',
  charcoal = '#233a41';
const serials: Record<CargoType, string> = {
  dry: '284136 0',
  'high-cube': '561740 7',
  reefer: '803224 8',
  tank: '314829 4',
  flatrack: '781026 5',
};
const iso: Record<CargoType, string> = {
  dry: '22G1',
  'high-cube': '45G1',
  reefer: '22R1',
  tank: '22T6',
  flatrack: '45P3',
};

function idPlate(type: CargoType, light = false): Sign {
  return (ctx) => {
    ctx.fillStyle = light ? '#26373a' : '#f6eedd';
    ctx.textAlign = 'left';
    ctx.font = 'bold 36px monospace';
    ctx.fillText('ONEY', 7, 37);
    ctx.fillText(serials[type], 7, 76);
    ctx.font = 'bold 24px monospace';
    ctx.fillText(iso[type], 8, 109);
  };
}
const hazard: Sign = (ctx) => {
  ctx.translate(128, 63);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#fcf5e3';
  ctx.fillRect(-44, -44, 88, 88);
  ctx.fillStyle = '#e99443';
  ctx.fillRect(-38, -38, 76, 76);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#393a31';
  ctx.font = 'bold 72px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('!', 0, 27);
};

function castings(p: PaintedParts, s: CargoSpec) {
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      for (const c of [-1, 1]) {
        const x = a * (s.width / 2 - 0.092),
          y = b * (s.height / 2 - 0.08),
          z = c * (s.length / 2 - 0.108);
        p.box([x, y, z], [0.184, 0.16, 0.216], darkSteel, 'steel', 0.022);
        // The recessed slots remain visible from above on a stacked box.
        p.box([x, b * (s.height / 2 - 0.0015), z], [0.072, 0.003, 0.107], '#17282a', 'rubber', 0.001);
        p.box([a * (s.width / 2 - 0.0015), y, z], [0.003, 0.061, 0.1], '#202d2b', 'rubber');
      }
}

function sidePanel(p: PaintedParts, s: CargoSpec, side: number, color: string, step: number) {
  const count = Math.round((s.length - 0.28) / step),
    ys = [-s.height / 2 + 0.15, s.height / 2 - 0.14];
  const z0 = -s.length / 2 + 0.11,
    span = s.length - 0.22,
    vertices: number[] = [];
  // Each folded trapezoidal corrugation has its own two inclined plate normals.
  const section = [
    [0, 0],
    [0.18, 0],
    [0.31, 0.044],
    [0.68, 0.044],
    [0.82, 0],
    [1, 0],
  ];
  for (let i = 0; i < count; i++)
    for (let j = 0; j < section.length - 1; j++) {
      const points = [section[j], section[j + 1]].map(([dz, r]) => [
        side * (s.width / 2 - 0.073 + r),
        z0 + (span * (i + dz)) / count,
      ]);
      const [a, b] = points;
      const face = [
        [a[0], ys[0], a[1]],
        [a[0], ys[1], a[1]],
        [b[0], ys[1], b[1]],
        [b[0], ys[0], b[1]],
      ];
      const order = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const index of order) vertices.push(...face[index]);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  p.add(g, color);
}

function doorEnd(p: PaintedParts, s: CargoSpec, type: CargoType, color: string) {
  const z = s.length / 2,
    h = s.height,
    w = s.width;
  for (const sign of [-1, 1]) {
    const x = sign * w * 0.235;
    p.box([x, 0.005, z - 0.115], [w * 0.456, h - 0.27, 0.108], color, 'enamel', 0.022);
    for (const yy of [-0.26, 0.23]) p.box([x, h * yy, z - 0.055], [w * 0.39, 0.055, 0.014], color);
    for (const offset of [-0.25, 0.25]) {
      const xx = x + offset * w * 0.64;
      p.rod([xx, -h * 0.4, z - 0.033], [xx, h * 0.4, z - 0.033], 0.021, galvanized, 'steel');
      for (const y of [-0.32, 0.27])
        p.box([xx, y * h, z - 0.033], [0.092, 0.043, 0.058], charcoal, 'steel', 0.008);
      p.box([xx + 0.053, -0.19 * h, z - 0.018], [0.126, 0.028, 0.034], brass, 'steel', 0.006);
    }
    for (const yy of [-0.3, 0, 0.3])
      p.box([sign * (w / 2 - 0.104), yy * h, z - 0.048], [0.12, 0.062, 0.054], galvanized, 'steel');
  }
  p.plate(
    [-0.3, 0.11 * h, z - 0.055],
    [1, 0, 0],
    [0, 1, 0],
    0.45,
    0.36,
    'id-' + type,
    idPlate(type, type === 'reefer'),
  );
}

function sideSign(
  p: PaintedParts,
  s: CargoSpec,
  side: number,
  z: number,
  y: number,
  w: number,
  h: number,
  key: string,
  draw: Sign,
  x = s.width / 2 - 0.018,
) {
  p.plate([side * x, y, z], [0, 0, -side], [0, 1, 0], w, h, key, draw);
}

function compressor(p: PaintedParts, s: CargoSpec) {
  const z = -s.length / 2 + 0.04;
  p.box([0, -0.035, z + 0.055], [s.width - 0.26, s.height - 0.28, 0.13], '#afb8af', 'steel', 0.035);
  p.box([0, -0.22, z + 0.016], [s.width - 0.49, 0.96, 0.04], '#465c61', 'steel', 0.025);
  for (const sign of [-1, 1]) {
    const x = 0.46 * sign;
    p.rod([x, -0.16, z + 0.025], [x, -0.16, z - 0.012], 0.336, '#21383c', 'steel', 32);
    p.torus([x, -0.16, z - 0.017], 0.327, 0.021, 'z', '#90a3a0');
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + 0.24;
      const blade = new T.SphereGeometry(1, 10, 5).scale(0.055, 0.13, 0.014).rotateZ(-angle - 0.25);
      p.add(blade, '#7d9290', 'polished', [
        x + 0.144 * Math.sin(angle),
        -0.16 + 0.144 * Math.cos(angle),
        z - 0.015,
      ]);
    }
    p.rod([x, -0.16, z - 0.004], [x, -0.16, z - 0.023], 0.061, '#acc2b9', 'steel', 16);
  }
  for (let i = 0; i < 6; i++)
    p.box([-0.12, 0.37 + i * 0.053, z - 0.003], [1.35, 0.021, 0.02], '#466467', 'steel');
  p.box([0.82, 0.37, z], [0.2, 0.44, 0.03], '#355855', 'rubber', 0.008);
  p.box([0.82, 0.43, z - 0.025], [0.102, 0.066, 0.012], '#7be6b4', 'lamp');
}

function container(p: PaintedParts, s: CargoSpec, type: 'dry' | 'high-cube' | 'reefer') {
  const refrigeration = type === 'reefer',
    high = type === 'high-cube';
  const wall = refrigeration ? '#e6e9df' : high ? '#297777' : '#bd2362',
    frame = refrigeration ? '#d4dcd4' : high ? '#24676c' : '#a92257';
  const { width: w, length: l, height: h } = s;
  p.box([0, 0, 0], [w - 0.18, h - 0.18, l - 0.26], wall);
  p.box([0, h / 2 - 0.087, 0], [w - 0.12, 0.075, l - 0.21], wall);
  for (let i = 0, count = Math.round(l / 0.36); i < count; i++) {
    const z = -l / 2 + 0.19 + ((l - 0.38) * (i + 0.5)) / count;
    p.box(
      [0, h / 2 - 0.06, z],
      [w - 0.4, 0.045, 0.11],
      refrigeration ? '#d9e3da' : wall,
      'enamel',
      0.018,
    );
  }
  for (const side of [-1, 1]) {
    sidePanel(p, s, side, wall, refrigeration ? 0.135 : 0.255);
    for (const up of [-1, 1])
      p.box([side * (w / 2 - 0.061), up * (h / 2 - 0.076), 0], [0.11, 0.133, l - 0.2], frame);
    for (const end of [-1, 1])
      p.box([side * (w / 2 - 0.07), 0, end * (l / 2 - 0.075)], [0.12, h - 0.15, 0.14], frame);
    if (refrigeration) {
      p.box([side * (w / 2 - 0.021), h * 0.155, 0], [0.012, 0.134, l - 0.36], '#2f769d');
      sideSign(
        p,
        s,
        side,
        l * 0.055,
        -0.18,
        1.92,
        0.63,
        'cold',
        lettering('ONE', 'REEFER', '#315b74'),
      );
    } else {
      sideSign(p, s, side, l * 0.03, 0, high ? 3.32 : 2.42, 0.87, 'one', oneMark);
    }
    sideSign(
      p,
      s,
      side,
      -side * (l / 2 - 0.46),
      h * 0.28,
      0.58,
      0.44,
      'id-' + type,
      idPlate(type, refrigeration),
    );
    if (high)
      sideSign(
        p,
        s,
        side,
        side * (l / 2 - 0.43),
        h * 0.28,
        0.47,
        0.24,
        'hc',
        lettering('9′6″', 'HIGH CUBE', '#ffe7aa'),
      );
  }
  for (const end of [-1, 1])
    for (const up of [-1, 1])
      p.box([0, up * (h / 2 - 0.074), end * (l / 2 - 0.065)], [w - 0.16, 0.128, 0.12], frame);
  doorEnd(p, s, type, wall);
  if (refrigeration) compressor(p, s);
  else
    for (let i = 0; i < 8; i++)
      p.box(
        [-w * 0.38 + (w * 0.76 * i) / 7, 0, -l / 2 + 0.084],
        [0.1, h - 0.31, 0.08],
        wall,
        'enamel',
        0.013,
      );
}

function tank(p: PaintedParts, s: CargoSpec) {
  const w = s.width / 2,
    h = s.height / 2,
    l = s.length / 2,
    r = 0.82,
    cy = -0.065;
  const cage = '#397078',
    trim = '#c2c9bd',
    body = '#d4d7c9';
  p.rod([0, cy, -l + 0.57], [0, cy, l - 0.57], r, body, 'polished', 52);
  for (const side of [-1, 1]) {
    p.oval([0, cy, side * (l - 0.571)], [r, r, 0.35], body, 'polished');
    for (const up of [-1, 1])
      p.box(
        [side * (w - 0.062), up * (h - 0.063), 0],
        [0.115, 0.113, s.length - 0.17],
        cage,
        'steel',
      );
    for (const end of [-1, 1]) {
      p.box([side * (w - 0.065), 0, end * (l - 0.084)], [0.12, s.height - 0.14, 0.15], cage, 'steel');
      p.rod(
        [side * (w - 0.08), -h + 0.11, end * (l - 0.11)],
        [side * (w - 0.08), h - 0.12, end * (l - 0.95)],
        0.038,
        cage,
        'steel',
      );
    }
  }
  for (const end of [-1, 1])
    for (const up of [-1, 1])
      p.box([0, up * (h - 0.063), end * (l - 0.08)], [s.width - 0.16, 0.113, 0.13], cage, 'steel');
  for (const z of [-l * 0.54, l * 0.54])
    p.torus([0, cy, z], r - 0.002, 0.027, 'z', '#9ba9a0', 'steel');
  p.rod([0, cy + r - 0.04, 0.04], [0, cy + r + 0.12, 0.04], 0.28, '#99a99d', 'steel', 28);
  p.torus([0, cy + r + 0.122, 0.04], 0.265, 0.022, 'y', '#98a59b');
  p.box([-0.5, h - 0.157, 0.06], [0.31, 0.046, s.length - 0.78], '#a4b8b5', 'steel');
  for (let i = 0; i < 26; i++)
    p.box(
      [-0.5, h - 0.121, -l + 0.42 + (i * (s.length - 0.84)) / 25],
      [0.3, 0.011, 0.026],
      trim,
      'steel',
    );
  for (const side of [-1, 1]) {
    sideSign(
      p,
      s,
      side,
      0.2,
      cy,
      1.34,
      0.46,
      'tank-brand',
      lettering('ONE', 'TANK SERVICES', '#395e64'),
      r + 0.005,
    );
    sideSign(p, s, side, side * 1.28, cy, 0.5, 0.61, 'hazard', hazard, r + 0.006);
  }
  p.box([-0.66, -0.55, l - 0.095], [0.68, 0.41, 0.021], '#d5d5bd', 'steel');
  p.plate(
    [-0.66, -0.55, l - 0.082],
    [1, 0, 0],
    [0, 1, 0],
    0.61,
    0.38,
    'id-tank',
    idPlate('tank', true),
  );
  for (let i = 0; i < 5; i++)
    p.rod(
      [0.6, -h + 0.24 + i * 0.33, l - 0.103],
      [0.97, -h + 0.24 + i * 0.33, l - 0.103],
      0.027,
      '#a5b3ad',
      'steel',
    );
}

function flatrack(p: PaintedParts, s: CargoSpec) {
  const w = s.width / 2,
    h = s.height / 2,
    l = s.length / 2,
    bed = -h + 0.26;
  p.box([0, -h + 0.1, 0], [s.width - 0.06, 0.2, s.length - 0.12], '#475e67', 'steel');
  for (let i = 0; i < 8; i++)
    p.box(
      [-w + 0.23 + (i * (s.width - 0.46)) / 7, bed - 0.035, 0],
      [0.23, 0.064, s.length - 0.26],
      i % 2 ? '#998064' : '#a88e68',
      'wood',
    );
  for (const end of [-1, 1]) {
    const z = end * (l - 0.094);
    p.box([0, -h + 0.39, z], [s.width - 0.19, 0.52, 0.12], '#536e77', 'steel');
    for (const side of [-1, 1]) {
      p.box([side * (w - 0.09), 0, z], [0.15, s.height - 0.13, 0.15], '#516c76', 'steel');
      p.rod([side * (w - 0.14), -h + 0.56, z], [side * 0.16, h - 0.14, z], 0.047, '#758992', 'steel');
    }
    p.box([0, h - 0.085, z], [s.width - 0.17, 0.14, 0.14], '#5c7680', 'steel');
  }
  for (const z of [-l * 0.57, 0, l * 0.57]) {
    const rad = 0.73,
      bore = 0.21,
      width = 1.47,
      cy = bed + 0.76;
    // Closed annulus leaves a true bored core at either end of the rolled steel.
    const points = [
      [bore, -width / 2],
      [rad - 0.025, -width / 2],
      [rad, -width / 2 + 0.035],
      [rad, width / 2 - 0.035],
      [rad - 0.025, width / 2],
      [bore, width / 2],
      [bore, -width / 2],
    ].map(([x, y]) => new T.Vector2(x, y));
    p.add(new T.LatheGeometry(points, 48).rotateZ(-Math.PI / 2), '#a9b7b7', 'polished', [0, cy, z]);
    for (const side of [-1, 1]) {
      for (const radius of [0.26, 0.36, 0.48, 0.6, 0.7]) {
        const tracing = new T.RingGeometry(radius - 0.005, radius + 0.005, 36).rotateY(
          (side * Math.PI) / 2,
        );
        p.add(tracing, '#7f9294', 'steel', [side * (width / 2 + 0.004), cy, z]);
      }
      const cradle = new T.BoxGeometry(1.67, 0.16, 0.23).rotateX(side * 0.37);
      p.add(cradle, '#ad8151', 'wood', [0, bed + 0.095, z + side * 0.51]);
      const x = side * 0.47,
        verts: number[] = [];
      for (let i = 0; i < 24; i++) {
        const a = -2.43 + (4.86 * i) / 24,
          b = -2.43 + (4.86 * (i + 1)) / 24;
        for (const [xx, angle] of [
          [-0.035, a],
          [0.035, b],
          [0.035, a],
          [-0.035, a],
          [-0.035, b],
          [0.035, b],
        ]) {
          verts.push(
            x + xx,
            cy + (rad + 0.017) * Math.cos(angle),
            z + (rad + 0.017) * Math.sin(angle),
          );
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      g.computeVertexNormals();
      p.add(g, '#e9984d', 'enamel');
      for (const dir of [-1, 1])
        p.rod(
          [x, cy + (rad + 0.017) * Math.cos(2.43), z + dir * (rad + 0.017) * Math.sin(2.43)],
          [side * (w - 0.095), bed + 0.01, z + dir * 0.73],
          0.028,
          '#ed9444',
        );
    }
  }
  p.plate(
    [0, -h + 0.37, l - 0.025],
    [1, 0, 0],
    [0, 1, 0],
    1.01,
    0.33,
    'flat-brand',
    lettering('ONE', 'FLATRACK'),
  );
  p.plate(
    [0, -h + 0.37, -l + 0.025],
    [-1, 0, 0],
    [0, 1, 0],
    0.85,
    0.4,
    'id-flatrack',
    idPlate('flatrack'),
  );
}

export function createCargoModels(lowDetail = false) {
  const finish = yardFinish(),
    meshes = new Map<CargoType, T.Mesh>();
  function build(type: CargoType, surface: YardFinish) {
    const p = new PaintedParts(surface, lowDetail),
      s = CARGO[type];
    if (type === 'tank') tank(p, s);
    else if (type === 'flatrack') flatrack(p, s);
    else container(p, s, type);
    castings(p, s);
    return p.mesh(type + ' cargo');
  }
  return {
    make(type: CargoType) {
      let template = meshes.get(type);
      if (!template) {
        template = build(type, finish);
        meshes.set(type, template);
      }
      const group = new T.Group();
      group.name = type;
      group.add(template.clone());
      return group;
    },
    dispose() {
      for (const mesh of meshes.values()) mesh.geometry.dispose();
      meshes.clear();
      finish.dispose();
    },
  };
}
