import { ShipGeometry, type Point } from '../../scene/shipGeometry.js';

const INK = '#242436';
const SEA = '#2c656b';
const GOLD = '#e8ac51';
const RED = '#ba3e42';
const CANVAS = '#f2dfb4';
const OAK = '#9f592e';
const DECK = '#c79455';
const ROPE = '#725336';
const SIDES = [-1, 1] as const;

/** Both faces are painted, since the chart rotates all the way around the brig. */
function cloth(g: ShipGeometry, a: Point, b: Point, c: Point, d: Point, color: string) {
  g.quad(a, b, c, d, color);
  g.quad(d, c, b, a, color);
}

function hull(g: ShipGeometry) {
  // Stations contain the half-beam and the height of each sheer along the keel.
  const stations = [
    [-0.99, 0.235, 0.51], [-0.83, 0.32, 0.47], [-0.54, 0.365, 0.37],
    [-0.16, 0.38, 0.325], [0.28, 0.36, 0.33], [0.57, 0.27, 0.37],
    [0.79, 0.15, 0.43], [0.94, 0.017, 0.52],
  ];
  const rail = (i: number, side: number, level: number): Point => {
    const [x, beam, sheer] = stations[i];
    const width = [0.37, 0.82, 1, 1.01, 0.97][level];
    const y = [-0.10, 0.045, sheer * 0.65, sheer * 0.74, sheer][level];
    return [x * (level < 2 ? 0.9 + level * 0.05 : 1), y, beam * width * side];
  };
  const paint = ['#663a2a', '#79412d', GOLD, '#304b52'];
  for (let i = 0; i < stations.length - 1; i++) {
    for (const side of SIDES) {
      for (let h = 0; h < 4; h++) {
        cloth(g, rail(i, side, h), rail(i + 1, side, h), rail(i + 1, side, h + 1), rail(i, side, h + 1), paint[h]);
      }
      g.rod(rail(i, side, 4), rail(i + 1, side, 4), 0.026, GOLD, 'paint');
    }
    const a = rail(i, -1, 4), b = rail(i, 1, 4), c = rail(i + 1, 1, 4), d = rail(i + 1, -1, 4);
    g.quad(a, b, c, d, i % 2 ? DECK : '#bb844e');
  }
  for (const end of [0, stations.length - 1]) {
    for (let j = 0; j < 4; j++) {
      cloth(g, rail(end, -1, j), rail(end, 1, j), rail(end, 1, j + 1), rail(end, -1, j + 1), paint[j]);
    }
  }
  for (const side of SIDES) {
    for (const [x, z] of [[-0.47, 0.368], [-0.10, 0.38], [0.25, 0.36]]) {
      const at = side * z;
      g.rod([x, 0.181, at], [x, 0.181, at + side * 0.023], 0.051, GOLD, 'paint');
      g.rod([x, 0.181, at + side * 0.025], [x, 0.181, at + side * 0.032], 0.035, INK, 'paint');
    }
    // Lanterns and the gilt stern gallery rise behind the after sail.
    g.rod([-0.89, 0.46, side * 0.28], [-0.89, 0.68, side * 0.29], 0.019, OAK, 'paint');
    g.oval([-0.89, 0.70, side * 0.29], [0.059, 0.072, 0.055], '#ffd071');
    g.box([-0.89, 0.755, side * 0.29], [0.10, 0.028, 0.090], INK);
  }
  g.box([-0.77, 0.43, 0], [0.32, 0.12, 0.47], RED);
  g.box([-0.77, 0.505, 0], [0.36, 0.042, 0.52], DECK);
  g.rod([0.56, 0.32, 0], [1.20, 0.63, 0], 0.041, OAK, 'paint');
  g.oval([1.10, 0.588, 0], [0.055, 0.048, 0.052], GOLD);
}

function squareSail(g: ShipGeometry, mast: number, top: number, height: number, width: number, striped: boolean) {
  const point = (u: number, v: number): Point => {
    const z = u * width * (1 - 0.17 * v);
    const fullness = (1 - u * u) * (0.045 + 0.17 * Math.sin(Math.PI * v));
    return [mast + 0.05 + 0.28 * z + fullness + 0.11 * v, top - height * v - 0.06 * v * (1 - u * u), z];
  };
  for (let col = 0; col < 6; col++) {
    const a = col / 3 - 1, b = (col + 1) / 3 - 1;
    const color = striped && (col === 1 || col === 4) ? RED : col % 2 ? CANVAS : '#f8e9c8';
    for (let row = 0; row < 4; row++) {
      const v = row / 4, w = (row + 1) / 4;
      cloth(g, point(a, v), point(b, v), point(b, w), point(a, w), color);
    }
  }
  g.rod(point(-1.11, 0), point(1.11, 0), 0.025, OAK, 'paint');
}

function rig(g: ShipGeometry) {
  g.rod([-0.31, 0.32, 0], [-0.31, 1.71, 0], 0.038, OAK, 'paint');
  g.rod([0.38, 0.33, 0], [0.38, 1.21, 0], 0.028, OAK, 'paint');
  for (const side of SIDES) {
    g.rod([-0.30, 1.23, 0], [-0.65, 0.41, side * 0.31], 0.012, ROPE, 'paint');
    g.rod([0.38, 1.08, 0], [0.12, 0.34, side * 0.35], 0.011, ROPE, 'paint');
  }
  g.rod([-0.31, 1.45, 0], [0.39, 1.13, 0], 0.012, ROPE, 'paint');
  g.rod([0.38, 1.15, 0], [1.14, 0.61, 0], 0.011, ROPE, 'paint');
  squareSail(g, -0.31, 1.175, 0.53, 0.53, true);
  squareSail(g, -0.31, 1.46, 0.235, 0.368, false);
  squareSail(g, 0.38, 1.075, 0.44, 0.365, false);
  cloth(g, [0.49, 1.06, 0.015], [1.055, 0.638, 0.025], [0.61, 0.62, 0.083], [0.54, 0.75, 0.08], '#eaa65c');
  cloth(g, [0.38, 1.23, 0], [0.10, 1.20, -0.035], [0.20, 1.17, -0.018], [0.38, 1.14, 0], RED);
}

export function createBrig() {
  const g = new ShipGeometry(false);
  hull(g);
  rig(g);
  const mesh = g.finish();
  mesh.name = 'Gilt wooden pirate brig';
  return mesh;
}

export function createJollyRoger() {
  const g = new ShipGeometry(false);
  // Inclination and a broad fold keep the forked flag visible from the plan view.
  const at = (u: number, v: number, offset = 0): Point => {
    const fork = Math.max(0, u - 0.77) * Math.max(0, 1 - Math.abs(v - 0.5) * 2);
    return [-0.68 * u + 0.48 * fork, 0.04 - 0.325 * v - 0.035 * u + offset * 0.6,
      0.27 * v - 0.077 * Math.sin(3 * Math.PI * u) * u + offset];
  };
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 4; row++) {
      const u = col / 12, v = row / 4, e = (col + 1) / 12, f = (row + 1) / 4;
      cloth(g, at(u, v), at(e, v), at(e, f), at(u, f), INK);
    }
  }
  // A small woven skull-and-crossbones, painted into both faces without a texture.
  const emblem = [
    '0000111110000', '0001111111000', '0001001001000', '0001001001000',
    '0001110111000', '0000111110000', '0100101010010', '1111000001111',
    '0001110111000', '0000011100000', '0001110111000', '1110000000111',
  ];
  for (let row = 0; row < emblem.length; row++) {
    for (let col = 0; col < emblem[row].length; col++) {
      if (emblem[row][col] === '0') continue;
      const u = 0.225 + col * 0.036, v = 0.07 + row * 0.068;
      for (const offset of [-0.008, 0.008]) {
        cloth(g, at(u, v, offset), at(u + 0.036, v, offset), at(u + 0.036, v + 0.068, offset), at(u, v + 0.068, offset), '#fff1cd');
      }
    }
  }
  const flag = g.finish();
  flag.position.set(-0.312, 1.718, 0);
  flag.name = 'Jolly Roger';
  return flag;
}

export function createSailor(captain: boolean) {
  const g = new ShipGeometry(false);
  const coat = captain ? '#435d7b' : SEA;
  const skin = captain ? '#a46645' : '#d99a65';
  for (const side of SIDES) {
    g.box([side * 0.044, 0.049, 0.012], [0.078, 0.079, 0.105], INK);
    g.rod([side * 0.041, 0.07, 0], [side * 0.045, 0.15, 0], 0.034, '#574459', 'paint');
    const hand: Point = [side * 0.129, side > 0 ? 0.295 : 0.205, 0.016];
    g.rod([side * 0.055, 0.235, 0], hand, 0.027, coat, 'paint');
    g.oval(hand, [0.034, 0.037, 0.035], skin);
  }
  g.oval([0, 0.208, 0], [0.082, 0.091, 0.068], coat);
  g.box([0, 0.17, 0.01], [0.15, 0.035, 0.116], captain ? GOLD : CANVAS);
  g.oval([0, 0.344, 0], [0.108, 0.109, 0.101], skin);
  g.oval([-0.034, 0.350, 0.087], [0.018, 0.018, 0.012], INK);
  g.oval([0.041, 0.350, 0.088], [0.013, 0.016, 0.012], INK);
  if (captain) {
    const brim = (i: number, inset: boolean): Point => {
      const a = i * Math.PI / 6;
      const corner = (1 + Math.cos(3 * a)) / 2;
      const r = inset ? 0.078 : 0.12 + 0.04 * corner;
      return [Math.sin(a) * r, inset ? 0.418 : 0.423 + 0.078 * (1 - corner), Math.cos(a) * r];
    };
    for (let i = 0; i < 12; i++) {
      cloth(g, brim(i, true), brim(i, false), brim(i + 1, false), brim(i + 1, true), INK);
      g.rod(brim(i, false), brim(i + 1, false), 0.009, GOLD, 'paint');
    }
    g.oval([0, 0.453, -0.008], [0.084, 0.066, 0.078], INK);
  } else {
    g.oval([0, 0.408, 0], [0.111, 0.056, 0.105], '#e45446');
    g.oval([0.09, 0.395, -0.061], [0.045, 0.036, 0.039], RED);
    g.box([0.122, 0.372, -0.071], [0.077, 0.03, 0.042], RED, 'paint', [0, 0, -0.62]);
  }
  const sailor = g.finish();
  sailor.name = captain ? 'Captain in gilt hat' : 'Boarder in scarlet bandanna';
  return sailor;
}

export function createGangplank() {
  const g = new ShipGeometry(false);
  for (const side of SIDES) {
    g.box([side * 0.055, -0.012, -0.355], [0.103, 0.041, 0.71], side > 0 ? '#dcaa68' : DECK);
  }
  for (const z of [-0.16, -0.35, -0.54]) g.box([0, 0.016, z], [0.216, 0.023, 0.032], OAK);
  const plank = g.finish();
  plank.name = 'Hinged gangplank';
  return plank;
}
