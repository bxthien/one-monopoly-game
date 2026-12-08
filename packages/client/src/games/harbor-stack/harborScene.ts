import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { harborFleet } from './harborFleet.js';
import { harborWater } from './harborWater.js';
import {
  BUILDINGS,
  GRID_SIZE,
  canPlaceTier,
  type BuildingTier,
  type CityCell,
  type Load,
} from './campaign.js';

export const tier = 0.65;

export type Pose = {
  x: number;
  y: number;
  width: number;
  count: number;
  time: number;
  released: boolean;
};

export interface HarborSceneOptions {
  playing: boolean;
  grid: readonly CityCell[];
  selectedTier: BuildingTier;
  selectedPlot: number | null;
  revealPlot: number | null;
  mapRotation: number;
  onPlot: (index: number) => void;
}

const CELL_STEP = 1.56;
const CELL_PAD = 1.34;
const HALF_GRID = (GRID_SIZE - 1) / 2;

export function plotWorldPos(index: number): [number, number] {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  return [(col - HALF_GRID) * CELL_STEP, (row - HALF_GRID) * CELL_STEP];
}

export function createHarbor(canvas: HTMLCanvasElement, options: HarborSceneOptions) {
  const { playing, grid, selectedTier, selectedPlot, revealPlot, mapRotation, onPlot } = options;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setClearColor('#d5e9e5');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-9, 9, 7, -7, 0.1, 180);
  const geometry = new T.BoxGeometry(1, 1, 1);
  const round = new T.CylinderGeometry(1, 1, 1, 12);
  const materials = new Map<string, T.MeshStandardMaterial>();
  const buffers = new Set<T.BufferGeometry>([geometry, round]);
  const world = new T.Group();
  scene.add(world, new T.HemisphereLight(0xffffee, 0x649399, 1.8));

  const sun = new T.DirectionalLight(0xffefce, 2.35);
  sun.position.set(-8, 15, 10);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 15,
    bottom: -13,
    near: 0.1,
    far: 52,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.0003;
  scene.add(sun);

  const fleet = harborFleet(scene, playing);
  const water = harborWater();
  scene.add(water.mesh);

  const transfers = new Map<string, T.MeshBasicMaterial>();
  const panel = new T.PlaneGeometry(1, 1);
  buffers.add(panel);

  function stencil(
    parent: T.Group,
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    flat = false,
  ) {
    let paint = transfers.get(text);
    if (!paint) {
      const ink = document.createElement('canvas');
      ink.width = 256;
      ink.height = 72;
      const ctx = ink.getContext('2d')!;
      ctx.fillStyle = '#fff7e3';
      ctx.textAlign = 'center';
      ctx.font = 'bold 54px monospace';
      ctx.fillText(text, 128, 54, 248);
      const texture = new T.CanvasTexture(ink);
      texture.colorSpace = T.SRGBColorSpace;
      paint = new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      transfers.set(text, paint);
    }
    const label = new T.Mesh(panel, paint);
    label.scale.set(w, h, 1);
    label.position.set(x, y, z);
    if (flat) label.rotation.x = -Math.PI / 2;
    parent.add(label);
  }

  function solid(
    parent: T.Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shape: T.BufferGeometry = geometry,
  ) {
    let mat = materials.get(color);
    if (!mat) {
      mat = new T.MeshStandardMaterial({ color, roughness: 0.78 });
      materials.set(color, mat);
    }
    const mesh = new T.Mesh(shape, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  function batch(group: T.Group) {
    const batches = new Map<T.Material, T.BufferGeometry[]>();
    for (const obj of [...group.children]) {
      if (!(obj instanceof T.Mesh) || Array.isArray(obj.material)) continue;
      obj.updateMatrix();
      const part = obj.geometry.clone().applyMatrix4(obj.matrix);
      const list = batches.get(obj.material) || [];
      list.push(part);
      batches.set(obj.material, list);
      group.remove(obj);
    }
    for (const [mat, parts] of batches) {
      const joined = mergeGeometries(parts);
      parts.forEach((p) => p.dispose());
      if (joined) {
        buffers.add(joined);
        const mesh = new T.Mesh(joined, mat);
        mesh.receiveShadow = true;
        mesh.castShadow = !(mat instanceof T.MeshBasicMaterial);
        group.add(mesh);
      }
    }
  }

  function box(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    return solid(world, c, x, y, z, w, h, d);
  }

  // Container / Floor block styled by active BuildingTier during stacking play
  function container(i: number) {
    const spec = BUILDINGS[selectedTier];
    const palette = [spec.color, spec.roof, i % 2 ? spec.color : spec.roof];
    const c = palette[i % palette.length];
    const g = new T.Group();
    solid(g, c, 0, 0, 0, 2.5, 0.61, 1.1);
    for (let k = -1.08; k <= 1.1; k += 0.22) solid(g, c, k, 0, 0.56, 0.048, 0.53, 0.045);
    for (const y of [-0.28, 0.28]) solid(g, spec.wall, 0, y, 0.58, 2.46, 0.045, 0.025);
    // Warm architectural windows on the front face
    for (const wx of [-0.84, -0.28, 0.28, 0.84]) {
      solid(g, '#fff6cf', wx, 0.01, 0.578, 0.28, 0.26, 0.024);
    }
    stencil(g, 'ONE', -0.44, 0.045, -0.58, 0.67, 0.25);
    for (const x of [-1.18, 1.18])
      for (const y of [-0.254, 0.254]) solid(g, '#9d987f', x, y, 0.567, 0.12, 0.082, 0.064);
    for (let k = -1.12; k < 1.14; k += 0.16) solid(g, c, k, 0.311, 0, 0.045, 0.024, 1.03);
    solid(g, '#493f39', 1.257, 0, 0, 0.026, 0.53, 0.024);
    batch(g);
    return g;
  }

  // Distinct 3D building towers for Tiers 0..3 scaled by actual stacked floors
  function buildTower(
    parent: T.Group,
    cell: NonNullable<CityCell>,
    x: number,
    z: number,
  ) {
    const spec = BUILDINGS[cell.tier];
    const ratio = Math.max(0.35, Math.min(1, cell.floors / spec.target));
    const baseHeights = [0.85, 1.45, 2.25, 3.25];
    const h = baseHeights[cell.tier] * (0.45 + 0.55 * ratio);
    const footprint = [0.92, 0.96, 1.0, 1.04][cell.tier];

    // Main facade body
    solid(parent, spec.wall, x, h / 2 + 0.05, z, footprint, h, footprint);
    // Colored cornice / roof band
    solid(parent, spec.color, x, h + 0.11, z, footprint + 0.1, 0.14, footprint + 0.1);

    // Windows on both visible faces
    const rows = Math.max(1, Math.floor(h / 0.42));
    for (let r = 0; r < rows; r++) {
      const wy = 0.28 + r * 0.4;
      if (wy > h - 0.05) break;
      for (const d of [-0.26, 0, 0.26]) {
        solid(parent, '#245d75', x + d, wy, z + footprint / 2 + 0.015, 0.16, 0.18, 0.02);
        solid(parent, '#245d75', x + footprint / 2 + 0.015, wy, z + d, 0.02, 0.18, 0.16);
        solid(parent, '#245d75', x + d, wy, z - footprint / 2 - 0.015, 0.16, 0.18, 0.02);
        solid(parent, '#245d75', x - footprint / 2 - 0.015, wy, z + d, 0.02, 0.18, 0.16);
      }
    }

    if (cell.tier === 0) {
      // Blue Coastal Cottage: pitched roof + chimney
      for (const side of [-1, 1]) {
        const slope = solid(
          parent,
          spec.roof,
          x,
          h + 0.25,
          z + 0.22 * side,
          footprint + 0.12,
          0.09,
          0.56,
        );
        slope.rotation.x = side * 0.42;
      }
      solid(parent, '#5a6f7d', x + 0.28, h + 0.36, z - 0.18, 0.14, 0.26, 0.14);
    } else if (cell.tier === 1) {
      // Red Port Market: striped front awning + rooftop sign box
      for (let k = 0; k < 5; k++) {
        solid(
          parent,
          k % 2 ? '#fff4d6' : spec.color,
          x - 0.36 + k * 0.18,
          0.34,
          z + footprint / 2 + 0.12,
          0.18,
          0.07,
          0.22,
        );
      }
      solid(parent, spec.roof, x, h + 0.28, z, 0.58, 0.2, 0.58);
    } else if (cell.tier === 2) {
      // Green Dockside Apartments: terraced balconies + rooftop garden
      for (let by = 0.55; by < h; by += 0.55) {
        solid(parent, '#e8f5f0', x, by, z, footprint + 0.14, 0.055, footprint + 0.14);
      }
      solid(parent, '#2fb593', x, h + 0.22, z, 0.72, 0.1, 0.72);
      solid(parent, '#4c756d', x - 0.18, h + 0.36, z - 0.12, 0.24, 0.2, 0.24);
    } else {
      // Gold ONE Grand Tower: stepped golden crown + illuminated spire
      solid(parent, spec.roof, x, h + 0.34, z, 0.74, 0.34, 0.74);
      solid(parent, '#be165e', x, h + 0.54, z, 0.54, 0.1, 0.54);
      solid(parent, '#f7d560', x, h + 0.72, z, 0.44, 0.26, 0.44);
      solid(parent, '#fff2ad', x, h + 1.08, z, 0.07, 0.52, 0.07, round);
    }
  }

  // Quay island dimensions: wide square apron for 6x6 city map, classic berth strip for crane stacking
  const landW = playing ? 9 : 11.2;
  const landD = playing ? 5.8 : 11.2;
  box(0, -0.44, 0, landW, 0.63, landD, '#668f96');
  box(0, -0.09, 0, landW + 0.12, 0.18, landD + 0.12, '#e8d5aa');

  // Waterfront fenders & mooring bollards along front edge
  const edgeZ = landD / 2;
  const edgeSpan = landW / 2 - 0.6;
  for (let x = -edgeSpan; x <= edgeSpan; x += 0.9) {
    box(x, -0.1, edgeZ + 0.07, 0.37, 0.12, 0.05, '#36525d');
    box(x, -0.48, edgeZ + 0.02, 0.048, 0.5, 0.08, '#485d62');
  }
  for (const x of [-edgeSpan + 0.3, -1.6, 0.6, 2.8, edgeSpan - 0.3]) {
    box(x, 0.064, edgeZ - 0.02, 0.26, 0.08, 0.16, '#5c6660');
    solid(world, '#b7853a', x, 0.15, edgeZ - 0.02, 0.092, 0.16, 0.092, round);
    solid(world, '#e7b546', x, 0.235, edgeZ - 0.02, 0.13, 0.055, 0.13, round);
  }

  // Concrete apron texture
  const apron = document.createElement('canvas');
  apron.width = 768;
  apron.height = 768;
  const surface = apron.getContext('2d')!;
  surface.fillStyle = '#e4d7b8';
  surface.fillRect(0, 0, 768, 768);
  for (let i = 0; i < 9000; i++) {
    const frac = (n: number) => n - Math.floor(n);
    const x = frac(Math.sin(i * 12.9898) * 43758.5453) * 768;
    const y = frac(Math.cos(i * 39.346) * 17739.413) * 768;
    surface.fillStyle = i % 3 ? '#726e5820' : '#fffae742';
    surface.fillRect(x, y, 1 + (i % 3), 1);
  }
  surface.strokeStyle = '#9f9c8748';
  surface.lineWidth = 1.6;
  for (let i = 0; i <= 8; i++) {
    surface.beginPath();
    surface.moveTo(i * 96, 0);
    surface.lineTo(i * 96, 768);
    surface.stroke();
    surface.beginPath();
    surface.moveTo(0, i * 96);
    surface.lineTo(768, i * 96);
    surface.stroke();
  }
  const pavement = new T.CanvasTexture(apron);
  pavement.colorSpace = T.SRGBColorSpace;
  const concrete = new T.MeshStandardMaterial({ map: pavement, roughness: 0.97 });
  const pavementFace = new T.Mesh(panel, concrete);
  pavementFace.rotation.x = -Math.PI / 2;
  pavementFace.scale.set(landW + 0.08, landD + 0.08, 1);
  pavementFace.position.y = 0.003;
  world.add(pavementFace);

  // Coastal road strip along south quay
  const roadZ = playing ? 2.55 : 5.02;
  box(0, 0.014, roadZ, landW - 0.3, 0.025, 0.56, '#657478');
  for (let x = -edgeSpan; x <= edgeSpan; x += 0.75) {
    box(x, 0.035, roadZ, 0.28, 0.012, 0.045, '#ede7cd');
  }

  // Timber north pier
  const pierZ = playing ? -3.32 : -6.12;
  box(1.5, -0.13, pierZ, 6.2, 0.26, 1.1, '#a5987a');
  for (let x = -1.3; x < 4.5; x += 0.46) box(x, 0.009, pierZ, 0.032, 0.018, 1.05, '#736f60');
  for (const x of [-1.2, 0.7, 2.5, 4.3])
    solid(world, '#52615e', x, -0.4, pierZ - 0.38, 0.1, 0.9, 0.1, round);

  // Offshore striped lighthouse
  const lhX = playing ? -5.6 : -7.4;
  const lhZ = playing ? -3.9 : -6.2;
  solid(world, '#c7bc96', lhX, -0.47, lhZ, 1.12, 0.55, 1.12, round);
  for (let j = 0; j < 5; j++) {
    solid(
      world,
      j % 2 ? '#d66950' : '#fff4d3',
      lhX,
      j * 0.43,
      lhZ,
      0.42 - j * 0.035,
      0.44,
      0.42 - j * 0.035,
      round,
    );
  }
  solid(world, '#ebb241', lhX, 2.08, lhZ, 0.31, 0.32, 0.31, round);
  solid(world, '#294c59', lhX, 2.31, lhZ, 0.46, 0.13, 0.46, round);
  const rocks = new T.DodecahedronGeometry(1, 0);
  buffers.add(rocks);
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4;
    solid(
      world,
      j % 2 ? '#84938a' : '#a0a997',
      lhX + Math.cos(a) * 0.94,
      -0.52,
      lhZ + Math.sin(a) * 0.82,
      0.69,
      0.5,
      0.61,
      rocks,
    );
  }

  const picks: T.Object3D[] = [];
  const validBeacons: T.Mesh[] = [];
  let newBuilding: T.Group | undefined;
  let arrivalStart: number | undefined;
  const hoverRing = new T.Group();

  if (!playing) {
    // Subtle road grid lines separating the 6x6 blocks
    const gridSpan = GRID_SIZE * CELL_STEP;
    for (let i = 0; i <= GRID_SIZE; i++) {
      const pos = (i - GRID_SIZE / 2) * CELL_STEP;
      box(pos, 0.016, 0, 0.08, 0.014, gridSpan, '#9ab0aa');
      box(0, 0.016, pos, gridSpan, 0.014, 0.08, '#9ab0aa');
    }

    // Coastal palm/pine trees on east & west edges
    for (const x of [-5.15, 5.15]) {
      for (const z of [-4.2, -1.6, 1.4, 3.8]) {
        solid(world, '#946e49', x, 0.23, z, 0.075, 0.46, 0.075, round);
        solid(world, '#668f68', x, 0.64, z, 0.29, 0.37, 0.28, rocks);
        solid(world, '#7da773', x + 0.12, 0.76, z - 0.05, 0.24, 0.25, 0.22, rocks);
      }
    }

    const activeSpec = BUILDINGS[selectedTier];

    // Render all 36 plots (6x6)
    for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
      const [x, z] = plotWorldPos(i);
      const cell = grid[i];
      const valid = canPlaceTier(grid, i, selectedTier);
      const isSelected = selectedPlot === i;

      const padColor = cell
        ? '#d9e0cc'
        : valid
          ? '#bfe4cb'
          : '#cfd7cc';
      const lot = box(x, 0.022, z, CELL_PAD, 0.044, CELL_PAD, padColor);

      if (cell) {
        const holder = i === revealPlot && !reducedMotion ? new T.Group() : world;
        buildTower(holder, cell, x, z);
        if (holder !== world) {
          newBuilding = holder;
          world.add(holder);
        }
      } else if (valid) {
        // Glowing corner markers indicating this plot satisfies the selected tier's adjacency rules
        const beaconMat = new T.MeshStandardMaterial({
          color: activeSpec.color,
          emissive: activeSpec.color,
          emissiveIntensity: 0.35,
          roughness: 0.5,
        });
        materials.set(`beacon-${i}`, beaconMat);
        const beacon = new T.Mesh(geometry, beaconMat);
        beacon.position.set(x, 0.052, z);
        beacon.scale.set(CELL_PAD - 0.18, 0.022, CELL_PAD - 0.18);
        scene.add(beacon);
        validBeacons.push(beacon);
      }

      if (isSelected) {
        const frameColor = '#e1007a';
        const half = CELL_PAD / 2 + 0.04;
        box(x, 0.068, z - half, CELL_PAD + 0.14, 0.05, 0.09, frameColor);
        box(x, 0.068, z + half, CELL_PAD + 0.14, 0.05, 0.09, frameColor);
        box(x - half, 0.068, z, 0.09, 0.05, CELL_PAD + 0.14, frameColor);
        box(x + half, 0.068, z, 0.09, 0.05, CELL_PAD + 0.14, frameColor);
      }

      // Generous invisible hitbox for both empty and occupied plots
      const hitHeight = cell ? 1.6 : 0.25;
      const hit = new T.Mesh(geometry, lot.material);
      hit.position.set(x, hitHeight / 2, z);
      hit.scale.set(CELL_PAD + 0.1, hitHeight, CELL_PAD + 0.1);
      hit.visible = false;
      hit.userData.plot = i;
      scene.add(hit);
      picks.push(hit);
    }

    // Hover ring indicator
    const hHalf = CELL_PAD / 2 + 0.03;
    for (const [hx, hz, hw, hd] of [
      [0, -hHalf, CELL_PAD + 0.1, 0.07],
      [0, hHalf, CELL_PAD + 0.1, 0.07],
      [-hHalf, 0, 0.07, CELL_PAD + 0.1],
      [hHalf, 0, 0.07, CELL_PAD + 0.1],
    ]) {
      solid(hoverRing, '#fff8d6', hx, 0.08, hz, hw, 0.04, hd);
    }
    hoverRing.visible = false;
    scene.add(hoverRing);
  } else {
    // Stacking berth pad
    box(0, 0.012, 0, 3, 0.024, 1.25, '#6c969c');
    for (const x of [-1.46, 1.46]) box(x, 0.032, 0, 0.075, 0.03, 1.25, '#fff3d2');
    for (let k = 0; k < 4; k++) {
      const cargo = container(k);
      cargo.scale.setScalar(0.6);
      cargo.position.set(2 + (k % 2) * 1.65, 0.2 + Math.floor(k / 2) * 0.39, -1.8);
      world.add(cargo);
    }
    stencil(world, 'QUAY', 2.94, 0.017, 1.4, 1.35, 0.4, true);
  }

  batch(world);

  // Crane & moving tower setup (only shown in Play Mode)
  const tower = new T.Group();
  const rig = new T.Group();
  const moving = new T.Group();
  scene.add(tower);
  if (playing) scene.add(rig, moving);

  const mast = new T.Group();
  rig.add(mast);
  mast.position.set(-4, 0, -0.95);
  for (const x of [-0.23, 0.23])
    for (const z of [-0.19, 0.19]) solid(mast, '#d59732', x, 0.5, z, 0.088, 1, 0.09);
  for (let k = 0; k < 6; k++) {
    solid(mast, '#ecad35', 0, k / 6, 0.19, 0.53, 0.021, 0.08);
    solid(mast, '#566264', -0.32, k / 6 + 0.08, 0.17, 0.18, 0.012, 0.06);
  }
  batch(mast);
  solid(rig, '#525e5b', -4, 0.12, -0.95, 0.92, 0.24, 0.83);
  const railHouse = new T.Group();
  rig.add(railHouse);
  for (let i = 0; i < 3; i++) solid(railHouse, '#68777a', -4.2, i * 0.12, -0.94, 0.8, 0.107, 0.8);
  solid(railHouse, '#405b5e', -3.79, -0.69, -0.02, 0.85, 0.07, 0.76);
  batch(railHouse);
  const beam = solid(rig, '#f9bd3d', 0, 4, -0.95, 8.9, 0.28, 0.4);
  const truss = new T.Group();
  rig.add(truss);
  solid(truss, '#d79a2c', 0, 0.48, -0.95, 8.85, 0.075, 0.27);
  for (let k = 0; k < 15; k++) {
    const brace = solid(truss, '#d79627', -4.1 + k * 0.585, 0.23, -0.96, 0.075, 0.73, 0.16);
    brace.rotation.z = k % 2 === 0 ? 0.94 : -0.94;
  }
  batch(truss);
  const cabinWindow = solid(rig, '#9cd3cd', -3.8, 4, 0.348, 0.6, 0.24, 0.022);
  const cabin = solid(rig, '#176478', -3.8, 4, 0, 0.78, 0.57, 0.68);
  const trolley = new T.Group();
  rig.add(trolley);
  solid(trolley, '#df9a34', 0, 0, 0, 1.31, 0.22, 1.33);
  batch(trolley);
  const cables = [-0.54, 0.54].map((x) => solid(rig, '#344950', x, 3, 0, 0.028, 1, 0.028));
  const spreader = solid(rig, '#efae2d', 0, 3, 0, 1.38, 0.11, 0.62);
  const guide = new T.Group();
  rig.add(guide);
  for (const side of [-1, 1]) solid(guide, '#90d9ba', side * 0.48, 0, 0, 0.04, 0.012, 0.96);
  solid(guide, '#90d9ba', 0, 0, 0.47, 0.99, 0.012, 0.035);
  batch(guide);

  let spill: T.Group | undefined;
  let spillAt = -5;
  let spillX = 0;
  let releaseLevel = -1;
  let impactAt = -10;
  let hanging = container(0);
  moving.add(hanging);
  let currentLevel = 0;
  let centerY = 0;
  let lastHeight = -1;
  const view = new T.Vector3();

  const playEye = new T.Vector3(5, 5, 20);
  const rotAngle = Math.PI / 4 + mapRotation * (Math.PI / 2);
  const mapRadius = 18.5;
  const mapEye = new T.Vector3(
    Math.sin(rotAngle) * mapRadius,
    13.2,
    Math.cos(rotAngle) * mapRadius,
  );

  function draw(pose: Pose, landed: Load[]) {
    if (playing) {
      if (tower.children.length < landed.length) impactAt = pose.time;
      while (tower.children.length < landed.length) {
        const i = tower.children.length;
        const load = landed[i];
        const block = container(i);
        block.position.set(load.x, tier * (i + 0.5), 0);
        block.scale.x = load.width / 2.5;
        tower.add(block);
      }
      if (currentLevel !== pose.count) {
        moving.remove(hanging);
        hanging = container(pose.count);
        moving.add(hanging);
        currentLevel = pose.count;
      }
      if (!pose.released && releaseLevel === pose.count) {
        if (spill) rig.remove(spill);
        spill = hanging.clone();
        spill.scale.x = pose.width / 2.5;
        rig.add(spill);
        spillAt = pose.time;
      }
      if (pose.released) spillX = pose.x;
      releaseLevel = pose.released ? pose.count : -1;
      if (spill) {
        const age = pose.time - spillAt;
        const side = spillX < (landed[landed.length - 1]?.x ?? 0) ? -1 : 1;
        spill.position.set(
          spillX + side * age * 1.5,
          (pose.count + 0.5) * tier - age * age * 6,
          age * 0.8,
        );
        spill.rotation.z = -side * age * 1.9;
        if (age > 0.73) {
          rig.remove(spill);
          spill = undefined;
        }
      }
      const rail = pose.count * tier + 3.6;
      mast.scale.y = rail;
      railHouse.position.y = rail;
      beam.position.y = rail;
      truss.position.y = rail;
      cabinWindow.position.y = rail - 0.31;
      cabin.position.y = rail - 0.4;
      trolley.position.set(pose.x, rail - 0.18, -0.45);
      const length = pose.released ? 0.45 : Math.max(0.1, rail - 0.25 - pose.y - 0.31);
      for (const [i, cable] of cables.entries()) {
        cable.position.set(pose.x + (i - 0.5) * 1.08, rail - 0.25 - length / 2, 0);
        cable.scale.y = length;
      }
      spreader.position.set(pose.x, rail - 0.25 - length, 0);
      guide.position.set(pose.x, pose.count * tier + 0.056, 0);
      guide.scale.x = pose.width * 0.87;
      const base = landed[landed.length - 1] ?? { x: 0, width: 3 };
      guide.visible = Math.abs(pose.x - base.x) < (base.width - pose.width * 0.14) / 2;
      if (landed.length && !reducedMotion) {
        const age = pose.time - impactAt;
        tower.children[landed.length - 1].position.y =
          tier * (landed.length - 0.5) + Math.sin(age * 27) * Math.exp(-age * 13) * 0.07;
      }
      moving.position.set(pose.x, pose.y, 0);
      moving.scale.x = pose.width / 2.5;
    }

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
      renderer.setSize(width, height, false);
    }
    const aspect = width / height;
    const half = playing
      ? Math.max(3.95, 5.95 / aspect)
      : Math.max(6.8, 9.4 / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();

    const targetY = playing ? pose.count * tier + 1.1 : 0.6;
    if (lastHeight < 0) centerY = targetY;
    else centerY += (targetY - centerY) * 0.12;
    lastHeight = targetY;
    view.set(0, centerY, playing ? 0 : 0);
    camera.position.copy(view).add(playing ? playEye : mapEye);
    camera.lookAt(view);

    const seaTime = reducedMotion ? 0 : pose.time;
    if (!playing && validBeacons.length > 0 && !reducedMotion) {
      const pulse = 0.22 + 0.22 * (0.5 + 0.5 * Math.sin(seaTime * 3.8));
      for (const beacon of validBeacons) {
        (beacon.material as T.MeshStandardMaterial).emissiveIntensity = pulse;
      }
    }
    fleet.animate(seaTime);
    water.uniforms.clock.value = seaTime;
    water.uniforms.tug.value.set(fleet.tug.position.x, fleet.tug.position.z, fleet.tug.rotation.y);

    if (newBuilding) {
      arrivalStart ??= pose.time;
      const progress = Math.min(1, (pose.time - arrivalStart) / 0.75);
      newBuilding.scale.y = 0.02 + 0.98 * (1 - (1 - progress) ** 3);
    }
    renderer.render(scene, camera);
  }

  function raycastPlot(e: MouseEvent): number | null {
    if (playing) return null;
    const b = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObjects(picks)[0];
    return hit ? (hit.object.userData.plot as number) : null;
  }

  function onClick(e: MouseEvent) {
    const plot = raycastPlot(e);
    if (plot !== null) onPlot(plot);
  }

  function onMove(e: MouseEvent) {
    if (playing) return;
    const plot = raycastPlot(e);
    if (plot !== null) {
      const [x, z] = plotWorldPos(plot);
      hoverRing.position.set(x, 0, z);
      hoverRing.visible = true;
      canvas.style.cursor = 'pointer';
    } else {
      hoverRing.visible = false;
      canvas.style.cursor = '';
    }
  }

  function onLeave() {
    hoverRing.visible = false;
    canvas.style.cursor = '';
  }

  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('mouseleave', onLeave);

  return {
    draw,
    dispose() {
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseleave', onLeave);
      fleet.dispose();
      water.dispose();
      pavement.dispose();
      concrete.dispose();
      sun.shadow.dispose();
      transfers.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      buffers.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
