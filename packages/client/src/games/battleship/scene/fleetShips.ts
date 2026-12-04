import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import type { ShipId } from '@one-games/battleship-shared';
import { ShipGeometry, type Point } from './shipGeometry.js';

const IVORY = '#eee8ce';
const STEEL = '#829ca3';
const GLASS = '#244956';
const DARK = '#273e49';
const ORANGE = '#f77435';
const TEAL = '#237d80';
const DECK = '#b3ae91';
const WHITE = '#f8f4df';

interface Livery { hull: string; sheer: string; stripe: string; beam: number }
const livery: Record<ShipId, Livery> = {
  ONE_INNOVATION: { hull: '#17545e', sheer: '#397880', stripe: '#e5934b', beam: .88 },
  ONE_APUS: { hull: '#3e496d', sheer: '#65759a', stripe: '#db716c', beam: .83 },
  FEEDER_VESSEL: { hull: '#a64b37', sheer: '#cf6851', stripe: '#dfb568', beam: .76 },
  BUNKER_BARGE: { hull: '#32685b', sheer: '#5c8572', stripe: '#deb55b', beam: .88 },
  PILOT_BOAT: { hull: '#283b4b', sheer: '#d15d38', stripe: '#ffc053', beam: .72 },
};

const deckY = .22;
type Station = [number, number];
const seagoing: Station[] = [
  [0, .55], [.018, .74], [.043, .88], [.09, .97], [.15, 1], [.76, 1],
  [.81, .965], [.86, .89], [.90, .77], [.94, .59], [.967, .40], [.987, .21], [1, .018],
];
const pram: Station[] = [
  [0, .66], [.027, .86], [.065, .97], [.12, 1], [.82, 1], [.90, .95],
  [.95, .81], [.984, .61], [1, .43],
];
const launch: Station[] = [
  [0, .70], [.052, .92], [.12, 1], [.55, 1], [.68, .94], [.78, .81],
  [.86, .63], [.92, .44], [.975, .19], [1, .018],
];

function hull(g: ShipGeometry, id: ShipId, length: number) {
  const { hull: tint, sheer, stripe, beam } = livery[id];
  const stations = id === 'BUNKER_BARGE' ? pram : id === 'PILOT_BOAT' ? launch : seagoing;
  const bands = [
    { y: -.155, beam: .52, length: .914, paint: '#864b3e' },
    { y: -.038, beam: .875, length: .981, paint: '#273f47' },
    { y: .012, beam: .934, length: .987, paint: tint },
    { y: .123, beam: .985, length: .999, paint: tint },
    { y: .174, beam: 1, length: 1, paint: stripe },
    { y: .187, beam: 1, length: 1, paint: sheer },
    { y: deckY, beam: .987, length: .998, paint: DECK },
  ];
  const waterLength = length - .09;
  const point = (i: number, j: number, side: number): Point => {
    const [u, width] = stations[i];
    const band = bands[j];
    const sheerLift = .067 * Math.pow(Math.max(0, (u - .74) / .26), 1.45) + .018 * Math.max(0, 1 - u * 7);
    return [(u - .5) * waterLength * band.length, band.y + sheerLift * j / (bands.length - 1), side * width * beam * .5 * band.beam];
  };
  const last = bands.length - 1;
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < last; j++) {
      g.quad(point(i, j, 1), point(i + 1, j, 1), point(i + 1, j + 1, 1), point(i, j + 1, 1), bands[j].paint);
      g.quad(point(i + 1, j, -1), point(i, j, -1), point(i, j + 1, -1), point(i + 1, j + 1, -1), bands[j].paint);
    }
    g.quad(point(i, last, -1), point(i, last, 1), point(i + 1, last, 1), point(i + 1, last, -1), DECK);
    g.quad(point(i, 0, 1), point(i, 0, -1), point(i + 1, 0, -1), point(i + 1, 0, 1), DARK);
  }
  for (let j = 0; j < last; j++) {
    const n = stations.length - 1;
    g.quad(point(0, j, -1), point(0, j, 1), point(0, j + 1, 1), point(0, j + 1, -1), bands[j].paint);
    g.quad(point(n, j, 1), point(n, j, -1), point(n, j + 1, -1), point(n, j + 1, 1), bands[j].paint);
  }
  // Narrow painted coaming tracks the full curve of the bows and the transom.
  for (const side of [-1, 1]) {
    const rail = stations.map((_, i): Point => {
      const [x, y, z] = point(i, last, side);
      return [x, y + .008, z];
    });
    for (let i = 1; i < rail.length; i++) g.rod(rail[i - 1], rail[i], .01, IVORY, 'paint');
  }
}

/** One transparent pair of enamel nameplates shares a texture and a draw call. */
function hullName(name: string, id: ShipId, length: number, sunk: boolean) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const lettering = name.toUpperCase();
  const font = '700 48px Arial, sans-serif';
  ctx.font = font;
  canvas.width = Math.min(1024, Math.ceil(ctx.measureText(lettering).width) + 10);
  canvas.height = 62;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = sunk ? '#b0c1be' : '#fff2d7';
  ctx.fillText(lettering, canvas.width / 2, canvas.height / 2 + 1, canvas.width - 8);

  const h = id === 'PILOT_BOAT' ? .115 : .15;
  const w = Math.min(length * .55, h * canvas.width / canvas.height);
  const mid = -length * .07;
  const z = livery[id].beam * .503;
  const y = id === 'PILOT_BOAT' ? .09 : .095;
  const vertices: number[] = [];
  for (const side of [1, -1]) {
    const left = mid - side * w / 2;
    const right = mid + side * w / 2;
    vertices.push(left, y - h / 2, side * z, right, y - h / 2, side * z,
      right, y + h / 2, side * z, left, y + h / 2, side * z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const mark = new Mesh(geometry, new MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  }));
  mark.name = name;
  return mark;
}

function railing(g: ShipGeometry, start: number, end: number, z: number, y: number, count: number) {
  for (let i = 0; i <= count; i++) {
    const x = start + (end - start) * i / count;
    g.rod([x, y, z], [x, y + .084, z], .009, IVORY);
  }
  g.rod([start, y + .08, z], [end, y + .08, z], .009, IVORY);
  g.rod([start, y + .042, z], [end, y + .042, z], .0057, STEEL);
}

function radar(g: ShipGeometry, x: number, roof: number, z: number, height: number) {
  g.rod([x, roof, z], [x, roof + height, z], .013, WHITE);
  g.box([x, roof + height, z], [.042, .022, .26], IVORY);
  g.rod([x, roof + .085, z - .096], [x, roof + .085, z + .096], .009, STEEL);
  g.oval([x, roof + .092, z - .085], [.017, .015, .017], '#d15343');
  g.oval([x, roof + .092, z + .085], [.017, .015, .017], '#22ba9f');
}

function bridge(g: ShipGeometry, x: number, width: number, beam: number, height: number) {
  const top = deckY + height;
  g.box([x, deckY + height * .39, 0], [width * .88, height * .78, beam * .72], IVORY);
  for (const side of [-1, 1]) {
    for (const u of [-.26, 0, .26]) {
      g.box([x + width * u, deckY + height * .48, side * beam * .364], [width * .09, .039, .012], GLASS, 'window');
    }
    g.box([x - .06, deckY + height * .14, side * beam * .368], [.06, .082, .012], TEAL);
    g.box([x + .06, deckY + height * .075, side * beam * .386], [.11, .02, .025], STEEL);
  }
  g.box([x, top - .067, 0], [width, .14, beam * .97], IVORY);
  g.box([x, top - .04, 0], [width * 1.02, .064, beam * .992], GLASS, 'window');
  for (const side of [-1, 1]) {
    for (const f of [-.37, -.14, .14, .37])
      g.box([x + width * f, top - .04, side * beam * .498], [.017, .065, .01], IVORY);
    g.box([x, top - .10, side * beam * .50], [width * 1.08, .025, .086], IVORY);
  }
  for (const f of [-.36, -.12, .12, .36])
    g.box([x + width * .511, top - .04, beam * f], [.012, .068, .017], IVORY);
  g.box([x, top + .008, 0], [width * 1.10, .036, beam * 1.08], WHITE);
  g.box([x - .055, top + .055, -beam * .16], [width * .28, .065, beam * .23], STEEL);
  g.oval([x + .052, top + .055, beam * .19], [.055, .05, .055], IVORY);
  radar(g, x + width * .26, top + .03, 0, .18);
}

function stack(g: ShipGeometry, x: number, z: number, base: number, height: number, color: string) {
  g.box([x, base + height * .43, z], [.16, height * .86, .17], color);
  g.box([x, base + height * .88, z], [.17, height * .16, .175], IVORY);
  for (const dz of [-.042, .042]) {
    g.rod([x, base + height * .91, z + dz], [x - .015, base + height + .032, z + dz], .032, DARK);
  }
}

function lifeboat(g: ShipGeometry, x: number, z: number, y: number) {
  g.box([x, y + .022, z], [.24, .043, .085], STEEL);
  g.oval([x, y + .075, z], [.162, .058, .073], ORANGE);
  g.oval([x - .016, y + .112, z], [.078, .032, .049], IVORY);
  g.box([x + .023, y + .123, z], [.017, .023, .075], GLASS, 'window');
}

const cargoPaint = ['#bf5d42', '#578a8f', '#ded8b9', '#e39e56', '#64849a', '#337775', '#bd6c60'];
function container(g: ShipGeometry, x: number, y: number, z: number, width: number, beam: number, height: number, tint: string) {
  g.box([x, y + height * .5, z], [width, height, beam], tint);
  // Corrugations and corner fittings keep recognizable container scale at close zoom.
  for (let i = 1; i < 6; i++) {
    const ribX = x - width * .5 + i * width / 6;
    g.box([ribX, y + height + .003, z], [.013, .007, beam * .94], tint);
    if (i % 2) for (const side of [-1, 1])
      g.box([ribX, y + height * .5, z + side * beam * .501], [.009, height * .94, .005], tint);
  }
}

function cargoCrane(g: ShipGeometry, x: number, length: number) {
  const base = deckY + .025;
  g.rod([x, base, 0], [x, base + .40, 0], .059, '#d99148', 'paint');
  g.rod([x, base + .34, 0], [x + .05, base + .65, 0], .026, '#e5af73', 'paint');
  g.rod([x, base + .34, 0], [x + length, base + .56, 0], .031, '#e7aa66', 'paint');
  g.rod([x + .05, base + .65, 0], [x + length, base + .56, 0], .0065, DARK);
  g.rod([x + length, base + .56, 0], [x + length, base + .38, 0], .0065, DARK);
  g.oval([x + length, base + .37, 0], [.026, .026, .017], ORANGE);
}

function freighter(g: ShipGeometry, id: ShipId, length: number) {
  const flag = id === 'ONE_INNOVATION';
  const feeder = id === 'FEEDER_VESSEL';
  const beam = livery[id].beam;
  const bays = flag ? 8 : feeder ? 5 : 7;
  const bayPitch = length * .79 / bays;
  const startX = -length * .419 + bayPitch * .5;
  const bridgeBay = flag ? 5 : 0;
  const cargoBeam = beam * .81;
  const lanes = feeder ? 2 : 3;
  for (let bay = 0; bay < bays; bay++) {
    const x = startX + bay * bayPitch;
    if (bay === bridgeBay) {
      bridge(g, x, bayPitch * .73, beam * .93, flag ? .57 : feeder ? .40 : .49);
      continue;
    }
    if (feeder && bay === 2) {
      cargoCrane(g, x, .49);
      continue;
    }
    g.box([x, deckY + .013, 0], [bayPitch * .927, .026, cargoBeam * 1.04], DARK);
    for (let lane = 0; lane < lanes; lane++) {
      const z = ((lane + .5) / lanes - .5) * cargoBeam;
      const secondTier = feeder ? bay === 1 : (bay + length) % 4 !== 0;
      const highCenterStack = flag && bay > 0 && bay % 3 !== 0 && lane === 1;
      const levels = 1 + Number(secondTier) + Number(highCenterStack);
      for (let layer = 0; layer < levels; layer++) {
        const color = cargoPaint[(bay * 4 + lane * 5 + layer * 3 + Math.round(length)) % cargoPaint.length];
        container(g, x, deckY + .03 + layer * .114, z, bayPitch * .896, cargoBeam / lanes * .95, .111, color);
      }
    }
  }
  const aft = -length * .442;
  g.box([aft, deckY + .046, 0], [.18, .085, beam * .58], IVORY);
  stack(g, aft, 0, deckY + .09, flag ? .24 : .18, flag ? TEAL : livery[id].hull);
  for (const side of [-1, 1]) {
    lifeboat(g, startX + bridgeBay * bayPitch - bayPitch * .23, side * beam * .405, deckY + .06);
    railing(g, -length * .40, -length * .21, side * beam * .48, deckY + .006, 4);
    railing(g, length * .10, length * .28, side * beam * .48, deckY + .006, 4);
    for (let i = 0; i < 4; i++) {
      const x = length * (-.065 + i * .052);
      g.box([x, .162, side * beam * .501], [.043, .018, .008], DARK);
    }
  }
}

function pressureTank(g: ShipGeometry, x: number, z: number, total: number, radius: number) {
  const y = deckY + .08 + radius;
  const half = total / 2 - radius;
  const head = radius * .74;
  g.rod([x - half, y, z], [x + half, y, z], radius, '#b9d5ce', 'paint');
  for (const side of [-1, 1]) {
    g.oval([x + side * half, y, z], [head, radius, radius], '#b9d5ce', 'paint');
    g.box([x + side * half * .65, deckY + .054, z], [.115, .10, radius * 1.47], STEEL);
    g.rod([x + side * half * .67 - .016, y, z], [x + side * half * .67 + .016, y, z], radius * 1.025, '#708984');
  }
  for (const f of [-.13, .35]) {
    g.rod([x + half * f, y + radius * .92, z], [x + half * f, y + radius + .037, z], .053, '#abb7a4');
    g.rod([x + half * f - .029, y + radius + .042, z], [x + half * f + .029, y + radius + .042, z], .008, ORANGE);
  }
}

function barge(g: ShipGeometry, length: number) {
  const x = -length * .318;
  bridge(g, x, .43, .63, .38);
  stack(g, x - .28, 0, deckY, .31, TEAL);
  for (const side of [-1, 1]) {
    pressureTank(g, length * .108, side * .175, length * .573, .144);
    railing(g, -length * .34, length * .33, side * .405, deckY + .015, 8);
    g.rod([-length * .18, deckY + .034, side * .349], [length * .32, deckY + .034, side * .349], .017, '#ce9a54');
  }
  g.rod([-length * .17, deckY + .29, 0], [length * .30, deckY + .29, 0], .014, ORANGE);
  for (const f of [-.17, .03, .23]) g.box([length * f, deckY + .14, 0], [.026, .28, .026], STEEL);
  lifeboat(g, x - .006, -.35, deckY + .065);
}

function pilot(g: ShipGeometry, length: number) {
  const x = -length * .05;
  g.box([x, deckY + .069, 0], [length * .46, .14, .50], ORANGE);
  const fore = x + length * .215, aft = x - length * .207;
  const lower = deckY + .137, upper = deckY + .363;
  const w1 = .248, w2 = .209;
  // Raked windshield, narrower roof and an open aft working deck identify the launch.
  const rear = aft + .05, front = fore - .155;
  for (const s of [-1, 1]) {
    const a: Point = [aft, lower, s * w1], b: Point = [fore, lower, s * w1], c: Point = [front, upper, s * w2], d: Point = [rear, upper, s * w2];
    if (s === 1) g.quad(a, b, c, d, GLASS, 'window'); else g.quad(b, a, d, c, GLASS, 'window');
    for (const k of [0, .37, .65, 1]) {
      g.rod([aft + (fore - aft) * k, lower, s * w1], [rear + (front - rear) * k, upper, s * w2], .012, IVORY, 'paint');
    }
  }
  g.quad([fore, lower, -w1], [front, upper, -w2], [front, upper, w2], [fore, lower, w1], GLASS, 'window');
  g.quad([aft, lower, w1], [rear, upper, w2], [rear, upper, -w2], [aft, lower, -w1], IVORY);
  g.rod([fore, lower, 0], [front, upper, 0], .013, IVORY, 'paint');
  g.box([(front + rear) / 2, upper + .015, 0], [front - rear + .10, .037, .507], IVORY);
  radar(g, front - .095, upper + .036, 0, .18);
  g.box([rear + .078, upper + .047, 0], [.09, .047, .18], ORANGE);
  for (const side of [-1, 1]) {
    railing(g, -length * .423, -length * .285, side * .295, deckY + .017, 2);
    g.rod([length * .19, deckY + .043, side * .308], [length * .33, deckY + .118, side * .217], .014, IVORY);
    g.rod([length * .33, deckY + .118, side * .217], [length * .438, deckY + .105, side * .094], .014, IVORY);
    const fender = [length * .1, .139, side * .356] as Point;
    g.rod([fender[0] - .04, fender[1], fender[2]], [fender[0] + .04, fender[1], fender[2]], .034, DARK);
  }
}

function foredeck(g: ShipGeometry, length: number, id: ShipId) {
  const x = length * .39;
  const windlassY = deckY + .049;
  g.box([x, windlassY, 0], [.09, .034, .14], STEEL);
  g.rod([x, windlassY + .036, -.079], [x, windlassY + .036, .079], .027, DARK);
  for (const side of [-1, 1]) {
    g.rod([length * .425, deckY + .048, side * .087], [length * .425, deckY + .085, side * .087], .018, DARK);
    g.rod([length * .368, deckY + .038, side * .193], [length * .368, deckY + .089, side * .193], .015, IVORY);
  }
  if (id !== 'PILOT_BOAT')
    g.rod([length * .445, deckY + .066, 0], [length * .445, deckY + .19, 0], .012, WHITE);
}

/** Centered at its waterline. Bow points along local +X and port along local -Z. */
export function createFleetShip(id: ShipId, length: number, isSunk = false, name?: string): Group {
  const g = new ShipGeometry(isSunk);
  hull(g, id, length);
  if (id === 'BUNKER_BARGE') barge(g, length);
  else if (id === 'PILOT_BOAT') pilot(g, length);
  else freighter(g, id, length);
  foredeck(g, length, id);
  const group = g.finish();
  group.name = name || 'Fleet vessel';
  group.userData.shipId = id;
  if (name && typeof document !== 'undefined') {
    const mark = hullName(name, id, length, isSunk);
    if (mark) group.add(mark);
  }
  if (isSunk) {
    // Settle the entire waterline while preserving the caller's position and heading.
    for (const child of group.children) {
      child.rotation.x = .065;
      child.position.y = -.108;
    }
  }
  return group;
}

export function disposeFleetShip(group: Group) {
  group.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
      if (mat instanceof MeshBasicMaterial) mat.map?.dispose();
      mat.dispose();
    }
  });
}
