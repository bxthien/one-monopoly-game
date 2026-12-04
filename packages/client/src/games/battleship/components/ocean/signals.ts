import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  getShipCells,
  type Coord,
  type PlacedShip,
  type ShotRecord,
} from '@one-games/battleship-shared';

type PreviewCell = Coord & { valid: boolean };
type PaintedPart = [THREE.BufferGeometry, string];

function painted(parts: PaintedPart[]): THREE.BufferGeometry {
  const inputs = parts.map(([source, shade]) => {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute('uv');
    const color = new THREE.Color(shade);
    const rows = geometry.getAttribute('position').count;
    const rgb = new Float32Array(rows * 3);
    for (let index = 0; index < rows; index++) color.toArray(rgb, index * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    return geometry;
  });
  const result = mergeGeometries(inputs)!;
  for (const part of inputs) part.dispose();
  return result;
}

function drum(bottom: number, top: number, height: number, base: number, sides = 16) {
  return new THREE.CylinderGeometry(top, bottom, height, sides).translate(0, base + height / 2, 0);
}
function ripple(radius: number, tube: number, base: number) {
  return new THREE.TorusGeometry(radius, tube, 5, 28).rotateX(-Math.PI / 2).translate(0, base, 0);
}
function beam(x1: number, z1: number, x2: number, z2: number, width: number, y: number, height: number) {
  return new THREE.BoxGeometry(Math.hypot(x2 - x1, z2 - z1), height, width)
    .rotateY(-Math.atan2(z2 - z1, x2 - x1))
    .translate((x1 + x2) / 2, y, (z1 + z2) / 2);
}
function impact(sunk: boolean) {
  const mount = sunk ? '#314455' : '#a64148';
  const face = sunk ? '#535368' : '#f26e5e';
  const lip = sunk ? '#f1a7a6' : '#ffcb88';
  return painted([
    [drum(0.034, 0.041, 0.28, -0.22, 10), '#a4ac9b'],
    [drum(0.112, 0.158, 0.075, 0.025), mount],
    [drum(0.158, 0.155, 0.073, 0.1), lip],
    [drum(0.16, 0.142, 0.045, 0.156), face],
    [beam(-0.068, -0.068, 0.068, 0.068, 0.037, 0.211, 0.023), '#fff6d9'],
    [beam(-0.068, 0.068, 0.068, -0.068, 0.037, 0.211, 0.023), '#fff6d9'],
  ]);
}
function brackets(width: number, reach: number, cornerLength: number, paint: string, cap: string) {
  const tiles: PaintedPart[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * reach,
        z = sz * reach;
      tiles.push(
        [beam(x, z, x - sx * cornerLength, z, width, 0.056, 0.026), paint],
        [beam(x, z, x, z - sz * cornerLength, width, 0.056, 0.026), paint],
        [new THREE.BoxGeometry(width * 1.45, 0.049, width * 1.45).translate(x, 0.064, z), cap],
      );
    }
  return painted(tiles);
}
function hullOutline() {
  // The local ghost runs bow-first along +X. A single scaled mesh fits any legal footprint.
  const points = [
    [-0.49, -0.17],
    [-0.44, -0.27],
    [0.28, -0.27],
    [0.48, -0.055],
    [0.49, 0],
    [0.48, 0.055],
    [0.28, 0.27],
    [-0.44, 0.27],
    [-0.49, 0.17],
  ] as const;
  // Express thickness as paired outline points. Nonuniform scaling preserves the bow and side widths.
  const coordinates: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    const outer = ([x, z]: readonly [number, number]) => [x, 0.057, z];
    const inner = ([x, z]: readonly [number, number]) => [x * 0.952, 0.057, z * 0.9];
    for (const p of [outer(a), inner(a), outer(b), outer(b), inner(a), inner(b)]) coordinates.push(...p);
  }
  const rect = new THREE.BufferGeometry();
  rect.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  return rect;
}

export function createSignals(size: number) {
  const group = new THREE.Group();
  group.name = 'Chart signals';
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.09 });
  const ink = new THREE.MeshBasicMaterial({ vertexColors: true });
  const valid = new THREE.Color('#55f1c6');
  const invalid = new THREE.Color('#ff7b7e');
  const glass = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const luminous = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const outlineMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const meshes: THREE.Mesh[] = [];
  const half = size / 2;
  const tx = new THREE.Matrix4();
  const shape = (geometry: THREE.BufferGeometry, material: THREE.Material, capacity = size * size) => {
    const pool = new THREE.InstancedMesh(geometry, material, capacity);
    pool.count = 0;
    pool.frustumCulled = false;
    pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    meshes.push(pool);
    return pool;
  };
  const missed = shape(
    painted([
      [ripple(0.214, 0.011, 0.034), '#84d9db'],
      [ripple(0.154, 0.013, 0.038), '#ceeee3'],
      [new THREE.SphereGeometry(0.111, 12, 8).scale(1, 0.86, 1).translate(0, 0.104, 0), '#f0f0d8'],
      [drum(0.073, 0.057, 0.023, 0.179, 10), '#fffbe9'],
    ]),
    lit,
  );
  const hit = shape(impact(false), lit);
  const sunk = shape(impact(true), lit);
  const impactCells = shape(brackets(0.035, 0.465, 0.14, '#ffffff', '#ffffff'), ink);
  impactCells.name = 'Impact footprints';
  const hitInk = new THREE.Color('#ffc29b');
  const sunkInk = new THREE.Color('#f3a9b1');
  const tinted = shape(new THREE.PlaneGeometry(0.965, 0.965).rotateX(-Math.PI / 2), glass, size);
  const ghostCorners = shape(brackets(0.034, 0.46, 0.246, '#ffffff', '#ffffff'), luminous, size);
  // Underline the active row and column just inside their printed labels on all four rails.
  const railTicks = shape(
    painted([[new THREE.PlaneGeometry(0.7, 0.09).rotateX(-Math.PI / 2), '#9ef1da']]),
    ink,
    4,
  );
  railTicks.name = 'Active coordinate';
  const recent = new THREE.Mesh(brackets(0.044, 0.451, 0.32, '#f7c363', '#ffe5a0'), ink);
  const focus = new THREE.Mesh(brackets(0.036, 0.391, 0.162, '#b9faf2', '#ffffff'), ink);
  const silhouette = new THREE.Mesh(hullOutline(), outlineMaterial);
  meshes.push(recent, focus, silhouette);
  const locate = (mesh: THREE.Mesh, cell: Coord, y = 0) =>
    mesh.position.set(cell.col + 0.5 - half, y, cell.row + 0.5 - half);
  const inside = (c: Coord) => c.row >= 0 && c.row < size && c.col >= 0 && c.col < size;
  const key = (c: Coord) => c.row * size + c.col;
  const fits = (mesh: THREE.Mesh, enabled: boolean) => {
    if (enabled && mesh.parent !== group) group.add(mesh);
    if (!enabled && mesh.parent === group) group.remove(mesh);
  };
  const finish = (pool: THREE.InstancedMesh) => {
    pool.instanceMatrix.needsUpdate = true;
    if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
    fits(pool, pool.count > 0);
  };
  const insert = (pool: THREE.InstancedMesh, c: Coord, y: number, paint?: THREE.Color) => {
    tx.makeTranslation(c.col + 0.5 - half, y, c.row + 0.5 - half);
    pool.setMatrixAt(pool.count, tx);
    if (paint) pool.setColorAt(pool.count, paint);
    pool.count++;
  };
  let previousShots = '',
    previousPreview = '',
    lastHover = -1,
    lastRecent = -1;
  function update(
    shots: ShotRecord[],
    last: Coord | null | undefined,
    previews: PreviewCell[],
    vessels: PlacedShip[],
  ) {
    // Only projected vessels participate in marker height and sunk-state decisions.
    const shotKey =
      shots.map((s) => key(s) + s.outcome).join('/') +
      '|' +
      vessels.map((v) => [v.id, key(v.origin), v.orientation, v.length, +v.isSunk].join(':')).join('/');
    if (shotKey !== previousShots) {
      previousShots = shotKey;
      const decks = new Map<number, PlacedShip>();
      for (const v of vessels)
        for (const c of getShipCells(v.origin, v.length, v.orientation)) decks.set(key(c), v);
      missed.count = hit.count = sunk.count = impactCells.count = 0;
      for (const shot of shots) {
        if (!inside(shot)) continue;
        const v = decks.get(key(shot));
        if (shot.outcome === 'miss') insert(missed, shot, 0.012);
        else {
          // A marker stem sits in the cargo; its cross remains visible above the superstructure.
          const isSunk = shot.outcome === 'sunk' || v?.isSunk;
          const top = v ? (isSunk ? 0.76 : 0.87) : 0.055;
          insert(isSunk ? sunk : hit, shot, top);
          // From an oblique angle a deck-height peg can project onto the next row.
          // Keep a second mark at the corners of its actual square as the hull moves.
          insert(impactCells, shot, 0, isSunk ? sunkInk : hitInk);
        }
      }
      [missed, hit, sunk, impactCells].forEach(finish);
    }
    const currentRecent = last && inside(last) ? key(last) : -1;
    if (lastRecent !== currentRecent) {
      lastRecent = currentRecent;
      if (last) locate(recent, last, 0.007);
      fits(recent, currentRecent !== -1);
    }
    const previewKey = previews.map((p) => key(p) + (p.valid ? 'y' : 'n')).join('/');
    if (previewKey === previousPreview) return;
    previousPreview = previewKey;
    const cells = previews.filter(inside).slice(0, size);
    tinted.count = ghostCorners.count = 0;
    for (const c of cells) {
      const shade = c.valid ? valid : invalid;
      insert(tinted, c, 0.022, shade);
      insert(ghostCorners, c, 0.012, shade);
    }
    finish(tinted);
    finish(ghostCorners);
    fits(silhouette, cells.length > 0);
    if (cells.length) {
      const rows = cells.map((c) => c.row),
        cols = cells.map((c) => c.col);
      const left = Math.min(...cols),
        right = Math.max(...cols),
        near = Math.min(...rows),
        far = Math.max(...rows);
      const vertical = far - near > right - left;
      silhouette.rotation.y = vertical ? -Math.PI / 2 : 0;
      silhouette.scale.x = 1 + Math.max(far - near, right - left);
      silhouette.position.set(0.5 + (left + right) / 2 - half, 0.009, 0.5 + (near + far) / 2 - half);
      outlineMaterial.color.copy(cells.every((c) => c.valid) ? valid : invalid);
    }
  }
  function hover(coord: Coord | null) {
    const current = coord && inside(coord) ? key(coord) : -1;
    if (current === lastHover) return;
    lastHover = current;
    railTicks.count = 0;
    if (coord && current !== -1) {
      locate(focus, coord, 0.031);
      const x = coord.col + 0.5 - half;
      const z = coord.row + 0.5 - half;
      const rail = half + 0.1;
      for (const edge of [-rail, rail]) {
        tx.makeTranslation(x, 0.023, edge);
        railTicks.setMatrixAt(railTicks.count++, tx);
        tx.makeRotationY(Math.PI / 2).setPosition(edge, 0.023, z);
        railTicks.setMatrixAt(railTicks.count++, tx);
      }
    }
    finish(railTicks);
    fits(focus, current !== -1);
  }
  function dispose() {
    group.clear();
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    }
    [lit, ink, glass, luminous, outlineMaterial].forEach((mat) => mat.dispose());
  }
  return { group, update, hover, dispose };
}
