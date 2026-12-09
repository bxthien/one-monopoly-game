import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { harborFleet } from './harborFleet.js';
import { harborWater } from './harborWater.js';
import {
  BUILDINGS,
  GRID_SIZE,
  canPlaceTier,
  cellBonusSummary,
  isGoldenFloor,
  type BuildingTier,
  type CityCell,
  type Load,
} from './campaign.js';

export const tier = 0.65;

export type Pose = {
  trolleyX: number;
  x: number;
  y: number;
  width: number;
  count: number;
  time: number;
  released: boolean;
  tilt: number;
  sway: number;
  fever: boolean;
};

export interface HarborSceneOptions {
  playing: boolean;
  grid: readonly CityCell[];
  selectedTier: BuildingTier;
  selectedPlot: number | null;
  revealPlot: number | null;
  onPlot: (index: number) => void;
  onTapPlay?: () => void;
}

export interface HarborSceneHandle {
  draw: (pose: Pose, landed: Load[]) => void;
  quarterTurn: (dir: number) => void;
  zoomBy: (factor: number) => void;
  resetCamera: () => void;
  triggerLandingFx: (x: number, y: number, perfect: boolean, golden: boolean) => void;
  dispose: () => void;
}

const CELL_STEP = 1.56;
const CELL_PAD = 1.34;
const HALF_GRID = (GRID_SIZE - 1) / 2;

export function plotWorldPos(index: number): [number, number] {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  return [(col - HALF_GRID) * CELL_STEP, (row - HALF_GRID) * CELL_STEP];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createCorrugatedBumpTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 256; x++) {
    const wave = Math.round(128 + 115 * Math.sin((x / 256) * Math.PI * 24));
    ctx.fillStyle = `rgb(${wave},${wave},${wave})`;
    ctx.fillRect(x, 0, 1, 64);
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  return tex;
}

function createPortApronTexture(isMap: boolean): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ddd2b7';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle concrete grain & weathered speckles (inspired by harbor-stack-bg.webp)
  for (let i = 0; i < 14000; i++) {
    const frac = (n: number) => n - Math.floor(n);
    const x = frac(Math.sin(i * 12.9898) * 43758.5453) * 1024;
    const y = frac(Math.cos(i * 39.346) * 17739.413) * 1024;
    ctx.fillStyle = i % 3 ? 'rgba(84,78,62,0.14)' : 'rgba(255,250,234,0.22)';
    ctx.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
  }

  // Concrete slab expansion joints
  ctx.strokeStyle = 'rgba(110,104,88,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = i * 128;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  // Crisp industrial yellow painted harbor safety border & lane markings
  ctx.strokeStyle = 'rgba(232,179,48,0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 976, 976);
  if (!isMap) {
    ctx.setLineDash([28, 18]);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(80, 740);
    ctx.lineTo(944, 740);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function createHarbor(canvas: HTMLCanvasElement, options: HarborSceneOptions): HarborSceneHandle {
  const { playing, grid, selectedTier, selectedPlot, revealPlot, onPlot, onTapPlay } = options;

  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const gl = renderer.getContext();
  const vendorExt = gl.getExtension('WEBGL_debug_renderer_info');
  const isSoftware =
    vendorExt &&
    /swiftshader|llvmpipe|softpipe|software/i.test(
      String(gl.getParameter(vendorExt.UNMASKED_RENDERER_WEBGL)),
    );
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isSoftware ? 1 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new T.Scene();
  const skyLow = new T.Color('#c7e6ea');
  const skyMid = new T.Color('#a4d7eb');
  const skyHigh = new T.Color('#f4d2a6');
  const liveSky = skyLow.clone();
  scene.background = liveSky;
  scene.fog = new T.Fog(liveSky, 26, 78);

  // Cinematic 3D PerspectiveCamera in both modes:
  // Play Mode uses a crisp 26° telephoto lens at the classic (5, 5, 20) 3/4 harbor angle;
  // Map Mode uses a 36° lens over the 6x6 port city island.
  const camera = new T.PerspectiveCamera(playing ? 26 : 36, 1, 0.3, 180);

  const geometry = new T.BoxGeometry(1, 1, 1);
  const round = new T.CylinderGeometry(1, 1, 1, 14);
  const sphere = new T.SphereGeometry(1, 10, 8);
  const ringGeo = new T.RingGeometry(0.95, 1.35, 32);
  const panel = new T.PlaneGeometry(1, 1);
  const rocks = new T.DodecahedronGeometry(1, 0);

  const corrugatedBump = createCorrugatedBumpTexture();
  const pavementTex = createPortApronTexture(!playing);

  const materials = new Map<string, T.MeshStandardMaterial>();
  const buffers = new Set<T.BufferGeometry>([geometry, round, sphere, ringGeo, panel, rocks]);
  const world = new T.Group();

  // Warm sunlit industrial harbor lighting
  const hemi = new T.HemisphereLight('#fffdf0', '#4f858f', 1.45);
  const sun = new T.DirectionalLight('#ffebbd', 2.6);
  sun.position.set(-10, 17, 12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 16,
    bottom: -14,
    near: 1,
    far: 56,
  });
  sun.shadow.mapSize.set(isSoftware ? 512 : 2048, isSoftware ? 512 : 2048);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0004;

  const rim = new T.DirectionalLight('#7ad6f5', 0.85);
  rim.position.set(12, 8, -12);
  scene.add(world, hemi, sun, rim);

  const fleet = harborFleet(scene, playing);
  const water = harborWater();
  scene.add(water.mesh);

  const transfers = new Map<string, T.MeshBasicMaterial>();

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
      ctx.fillStyle = '#fff9e8';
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
    opts?: { bump?: boolean; metalness?: number; roughness?: number; emissive?: string; emissiveIntensity?: number },
  ) {
    const key = `${color}|${opts?.bump ? 1 : 0}|${opts?.metalness ?? 0}|${opts?.roughness ?? 0.76}|${opts?.emissive ?? ''}`;
    let mat = materials.get(key);
    if (!mat) {
      mat = new T.MeshStandardMaterial({
        color,
        roughness: opts?.roughness ?? 0.76,
        metalness: opts?.metalness ?? 0.06,
        bumpMap: opts?.bump ? corrugatedBump : null,
        bumpScale: opts?.bump ? 0.06 : 0,
        emissive: opts?.emissive ? new T.Color(opts.emissive) : new T.Color('#000000'),
        emissiveIntensity: opts?.emissiveIntensity ?? 0,
      });
      materials.set(key, mat);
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

  // Corrugated steel container / architectural floor module for Play Mode
  function container(i: number, goldenOverride = false) {
    const spec = BUILDINGS[selectedTier];
    const isGold = goldenOverride || isGoldenFloor(i);
    const bodyColor = isGold ? '#f0b62b' : i % 2 === 0 ? spec.color : spec.roof;
    const g = new T.Group();
    solid(g, bodyColor, 0, 0, 0, 2.5, 0.61, 1.12, geometry, {
      bump: true,
      metalness: isGold ? 0.45 : 0.18,
      roughness: isGold ? 0.35 : 0.58,
      emissive: isGold ? '#c97e00' : undefined,
      emissiveIntensity: isGold ? 0.22 : 0,
    });
    // Steel corner frame & top/bottom rails
    for (const y of [-0.285, 0.285]) {
      solid(g, isGold ? '#fff3b8' : spec.wall, 0, y, 0.575, 2.48, 0.045, 0.03);
      solid(g, isGold ? '#fff3b8' : spec.wall, 0, y, -0.575, 2.48, 0.045, 0.03);
    }
    for (const x of [-1.21, 1.21]) {
      for (const y of [-0.26, 0.26]) {
        solid(g, '#525c59', x, y, 0.56, 0.13, 0.09, 0.07, geometry, { metalness: 0.45, roughness: 0.5 });
      }
    }
    // Warm sunlit windows on front/back faces
    for (const wx of [-0.82, -0.28, 0.28, 0.82]) {
      solid(g, isGold ? '#fffbe0' : '#fff5c7', wx, 0.01, 0.572, 0.28, 0.26, 0.025, geometry, {
        emissive: '#ffdf8a',
        emissiveIntensity: isGold ? 0.45 : 0.18,
        roughness: 0.25,
      });
    }
    // Branded ONE magenta stripe on golden bonus containers
    if (isGold) {
      solid(g, '#be165e', 0, 0, 0.576, 0.68, 0.26, 0.024);
      stencil(g, 'ONE', 0, 0.01, 0.592, 0.62, 0.22);
    } else {
      stencil(g, 'ONE', -0.45, 0.02, -0.585, 0.66, 0.24);
    }
    solid(g, '#3d4547', 1.258, 0, 0, 0.028, 0.54, 0.03);
    batch(g);
    return g;
  }

  // Detailed 3D architecture for all 4 building tiers on the 6x6 harbor island
  function buildTower(
    parent: T.Group,
    cell: NonNullable<CityCell>,
    plotIdx: number,
    x: number,
    z: number,
  ) {
    const spec = BUILDINGS[cell.tier];
    const bonus = cellBonusSummary(grid, plotIdx);
    const ratio = Math.max(0.38, Math.min(1, cell.floors / spec.target));
    const baseHeights = [0.92, 1.55, 2.45, 3.6];
    const h = baseHeights[cell.tier] * (0.45 + 0.55 * ratio);
    const footprint = [0.94, 0.98, 1.02, 1.06][cell.tier];

    // District bonus golden plaza ring under Grand Gold Towers
    if (bonus.district) {
      solid(parent, '#f2be35', x, 0.06, z, CELL_PAD - 0.04, 0.04, CELL_PAD - 0.04, geometry, {
        emissive: '#d69012',
        emissiveIntensity: 0.24,
        metalness: 0.3,
        roughness: 0.45,
      });
    }

    // Main architectural body
    solid(parent, spec.wall, x, h / 2 + 0.05, z, footprint, h, footprint, geometry, {
      roughness: cell.tier === 3 ? 0.35 : 0.72,
      metalness: cell.tier === 3 ? 0.22 : 0.05,
    });
    // Colored base plinth + top cornice band
    solid(parent, spec.color, x, 0.14, z, footprint + 0.06, 0.16, footprint + 0.06);
    solid(parent, spec.color, x, h + 0.11, z, footprint + 0.1, 0.14, footprint + 0.1);

    // Multi-sided reflective windows
    const rows = Math.max(1, Math.floor(h / 0.4));
    const winColor = cell.tier === 3 ? '#fff3ba' : '#215a73';
    for (let r = 0; r < rows; r++) {
      const wy = 0.34 + r * 0.39;
      if (wy > h - 0.06) break;
      for (const d of [-0.28, 0, 0.28]) {
        const winOpts =
          cell.tier === 3
            ? { emissive: '#ffdf78', emissiveIntensity: 0.3, roughness: 0.2, metalness: 0.3 }
            : { roughness: 0.25, metalness: 0.2 };
        solid(parent, winColor, x + d, wy, z + footprint / 2 + 0.014, 0.17, 0.19, 0.02, geometry, winOpts);
        solid(parent, winColor, x + footprint / 2 + 0.014, wy, z + d, 0.02, 0.19, 0.17, geometry, winOpts);
        solid(parent, winColor, x + d, wy, z - footprint / 2 - 0.014, 0.17, 0.19, 0.02, geometry, winOpts);
        solid(parent, winColor, x - footprint / 2 - 0.014, wy, z + d, 0.02, 0.19, 0.17, geometry, winOpts);
      }
    }

    if (cell.tier === 0) {
      // Tier 0 (Blue): Sloped nautical roof + chimney + side shrub
      for (const side of [-1, 1]) {
        const slope = solid(parent, spec.roof, x, h + 0.27, z + 0.23 * side, footprint + 0.14, 0.09, 0.58);
        slope.rotation.x = side * 0.44;
      }
      solid(parent, '#556c78', x + 0.28, h + 0.38, z - 0.18, 0.15, 0.28, 0.15);
      solid(parent, '#568c64', x - 0.46, 0.18, z + 0.42, 0.18, 0.18, 0.18, rocks);
    } else if (cell.tier === 1) {
      // Tier 1 (Red): Striped port market awnings + rooftop cupola sign
      for (let k = 0; k < 5; k++) {
        solid(
          parent,
          k % 2 ? '#fff4d6' : spec.color,
          x - 0.36 + k * 0.18,
          0.38,
          z + footprint / 2 + 0.13,
          0.18,
          0.075,
          0.24,
        );
      }
      solid(parent, spec.roof, x, h + 0.29, z, 0.62, 0.22, 0.62);
      solid(parent, '#fff3cf', x, h + 0.45, z, 0.36, 0.1, 0.36);
    } else if (cell.tier === 2) {
      // Tier 2 (Green): Terraced wrap-around balconies + lush rooftop garden
      for (let by = 0.56; by < h; by += 0.54) {
        solid(parent, '#ecf7f2', x, by, z, footprint + 0.15, 0.055, footprint + 0.15);
      }
      solid(parent, '#29ab8b', x, h + 0.22, z, 0.78, 0.1, 0.78);
      solid(parent, '#4e8a62', x - 0.2, h + 0.38, z - 0.14, 0.24, 0.24, 0.24, rocks);
      solid(parent, '#6da871', x + 0.22, h + 0.34, z + 0.16, 0.18, 0.18, 0.18, rocks);
    } else {
      // Tier 3 (Gold): Stepped ONE Grand Skyscraper with magenta band & glowing spire
      solid(parent, spec.roof, x, h + 0.36, z, 0.78, 0.38, 0.78, geometry, {
        metalness: 0.35,
        roughness: 0.35,
      });
      solid(parent, '#be165e', x, h + 0.58, z, 0.62, 0.12, 0.62);
      solid(parent, '#f7d55e', x, h + 0.78, z, 0.46, 0.28, 0.46, geometry, {
        metalness: 0.45,
        roughness: 0.3,
        emissive: '#d69012',
        emissiveIntensity: 0.25,
      });
      solid(parent, '#fff3b0', x, h + 1.22, z, 0.075, 0.64, 0.075, round, {
        emissive: '#ffe985',
        emissiveIntensity: 0.7,
      });
    }
  }

  // Harbor Quay Island
  const landW = playing ? 9.4 : 11.4;
  const landD = playing ? 6.0 : 11.4;
  box(0, -0.46, 0, landW, 0.66, landD, '#5d838a');
  box(0, -0.09, 0, landW + 0.14, 0.18, landD + 0.14, '#e5d3a8');

  // Hanging black rubber tire fenders & sea ladders along waterfront wall (inspired by harbor-stack-bg.webp)
  const edgeZ = landD / 2;
  const edgeSpan = landW / 2 - 0.7;
  for (let x = -edgeSpan; x <= edgeSpan; x += 1.25) {
    solid(world, '#242d32', x, -0.34, edgeZ + 0.08, 0.24, 0.24, 0.12, round, { roughness: 0.9 });
    box(x, -0.1, edgeZ + 0.07, 0.36, 0.1, 0.05, '#3b545e');
  }
  // Yellow iron ladder descending into water
  for (const lx of [-2.1, 2.1]) {
    box(lx - 0.14, -0.34, edgeZ + 0.06, 0.04, 0.52, 0.04, '#c79634');
    box(lx + 0.14, -0.34, edgeZ + 0.06, 0.04, 0.52, 0.04, '#c79634');
    for (const ly of [-0.18, -0.32, -0.46]) {
      box(lx, ly, edgeZ + 0.07, 0.28, 0.035, 0.035, '#d9a73b');
    }
  }
  for (const x of [-edgeSpan + 0.25, -1.6, 0.6, 2.8, edgeSpan - 0.25]) {
    box(x, 0.064, edgeZ - 0.02, 0.26, 0.08, 0.16, '#56605c');
    solid(world, '#c79332', x, 0.15, edgeZ - 0.02, 0.092, 0.16, 0.092, round);
    solid(world, '#edb844', x, 0.235, edgeZ - 0.02, 0.13, 0.055, 0.13, round);
  }

  const concrete = new T.MeshStandardMaterial({ map: pavementTex, roughness: 0.94 });
  const pavementFace = new T.Mesh(panel, concrete);
  pavementFace.rotation.x = -Math.PI / 2;
  pavementFace.scale.set(landW + 0.08, landD + 0.08, 1);
  pavementFace.position.y = 0.004;
  pavementFace.receiveShadow = true;
  world.add(pavementFace);

  // Coastal service road
  const roadZ = playing ? 2.55 : 5.02;
  box(0, 0.015, roadZ, landW - 0.3, 0.025, 0.56, '#5c6b70');
  for (let x = -edgeSpan; x <= edgeSpan; x += 0.78) {
    box(x, 0.034, roadZ, 0.28, 0.012, 0.045, '#f2dfa8');
  }

  // Timber north pier
  const pierZ = playing ? -3.38 : -6.16;
  box(1.5, -0.13, pierZ, 6.4, 0.26, 1.12, '#a39374');
  for (let x = -1.4; x < 4.6; x += 0.46) box(x, 0.009, pierZ, 0.032, 0.018, 1.06, '#706b5c');
  for (const x of [-1.2, 0.7, 2.5, 4.3]) solid(world, '#52615e', x, -0.4, pierZ - 0.38, 0.1, 0.9, 0.1, round);

  // Offshore striped lighthouse
  const lhX = playing ? -5.8 : -7.6;
  const lhZ = playing ? -4.1 : -6.3;
  solid(world, '#c7bc96', lhX, -0.47, lhZ, 1.14, 0.56, 1.14, round);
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
  solid(world, '#ffd15c', lhX, 2.08, lhZ, 0.31, 0.32, 0.31, round, {
    emissive: '#ffcf54',
    emissiveIntensity: 0.65,
  });
  solid(world, '#294c59', lhX, 2.31, lhZ, 0.46, 0.13, 0.46, round);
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

  // Drifting fluffy clouds & soaring seagulls for atmospheric depth
  const clouds: { group: T.Group; speed: number; baseZ: number }[] = [];
  for (let c = 0; c < 6; c++) {
    const cg = new T.Group();
    const y = playing ? 6.2 + c * 2.4 : 8.5 + (c % 3) * 1.4;
    const z = playing ? -10 - (c % 3) * 4 : -13 + c * 4.5;
    solid(cg, '#ffffff', 0, 0, 0, 2.4, 0.72, 1.3, sphere, { roughness: 0.95 });
    solid(cg, '#fffdf7', -1.0, -0.12, 0.2, 1.45, 0.58, 1.0, sphere, { roughness: 0.95 });
    solid(cg, '#fffdf7', 1.05, -0.1, -0.15, 1.55, 0.6, 1.05, sphere, { roughness: 0.95 });
    cg.position.set(-18 + c * 7.5, y, z);
    scene.add(cg);
    clouds.push({ group: cg, speed: 0.38 + (c % 3) * 0.18, baseZ: z });
  }

  const gulls: { group: T.Group; leftWing: T.Mesh; rightWing: T.Mesh; radius: number; y: number; offset: number }[] = [];
  for (let b = 0; b < 3; b++) {
    const bg = new T.Group();
    solid(bg, '#ffffff', 0, 0, 0, 0.24, 0.08, 0.1);
    const lw = solid(bg, '#f8fafc', -0.18, 0.02, 0, 0.24, 0.03, 0.12);
    const rw = solid(bg, '#f8fafc', 0.18, 0.02, 0, 0.24, 0.03, 0.12);
    scene.add(bg);
    gulls.push({ group: bg, leftWing: lw, rightWing: rw, radius: 6.2 + b * 2.1, y: 4.8 + b * 1.6, offset: b * 2.1 });
  }

  const picks: T.Object3D[] = [];
  const validBeacons: T.Mesh[] = [];
  let newBuilding: T.Group | undefined;
  let arrivalStart: number | undefined;
  const hoverRing = new T.Group();

  if (!playing) {
    const gridSpan = GRID_SIZE * CELL_STEP;
    for (let i = 0; i <= GRID_SIZE; i++) {
      const pos = (i - GRID_SIZE / 2) * CELL_STEP;
      box(pos, 0.016, 0, 0.08, 0.014, gridSpan, '#9ab0aa');
      box(0, 0.016, pos, gridSpan, 0.014, 0.08, '#9ab0aa');
    }

    for (const x of [-5.25, 5.25]) {
      for (const z of [-4.2, -1.6, 1.4, 3.8]) {
        solid(world, '#946e49', x, 0.23, z, 0.075, 0.46, 0.075, round);
        solid(world, '#5e8b61', x, 0.64, z, 0.3, 0.38, 0.28, rocks);
        solid(world, '#79a86f', x + 0.12, 0.76, z - 0.05, 0.24, 0.25, 0.22, rocks);
      }
    }

    const activeSpec = BUILDINGS[selectedTier];

    for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
      const [x, z] = plotWorldPos(i);
      const cell = grid[i];
      const valid = canPlaceTier(grid, i, selectedTier);
      const isSelected = selectedPlot === i;

      const padColor = cell ? '#d9e0cc' : valid ? '#bfe6cc' : '#cfd7cc';
      const lot = box(x, 0.022, z, CELL_PAD, 0.044, CELL_PAD, padColor);

      if (cell) {
        const holder = i === revealPlot && !reducedMotion ? new T.Group() : world;
        buildTower(holder, cell, i, x, z);
        if (holder !== world) {
          newBuilding = holder;
          world.add(holder);
        }
      } else if (valid) {
        const beaconMat = new T.MeshStandardMaterial({
          color: activeSpec.color,
          emissive: activeSpec.color,
          emissiveIntensity: 0.35,
          roughness: 0.45,
        });
        materials.set(`beacon-${i}`, beaconMat);
        const beacon = new T.Mesh(geometry, beaconMat);
        beacon.position.set(x, 0.052, z);
        beacon.scale.set(CELL_PAD - 0.18, 0.024, CELL_PAD - 0.18);
        scene.add(beacon);
        validBeacons.push(beacon);
      }

      if (isSelected) {
        const frameColor = '#e1007a';
        const half = CELL_PAD / 2 + 0.04;
        box(x, 0.072, z - half, CELL_PAD + 0.14, 0.052, 0.09, frameColor);
        box(x, 0.072, z + half, CELL_PAD + 0.14, 0.052, 0.09, frameColor);
        box(x - half, 0.072, z, 0.09, 0.052, CELL_PAD + 0.14, frameColor);
        box(x + half, 0.072, z, 0.09, 0.052, CELL_PAD + 0.14, frameColor);
      }

      const hitHeight = cell ? 1.85 : 0.25;
      const hit = new T.Mesh(geometry, lot.material);
      hit.position.set(x, hitHeight / 2, z);
      hit.scale.set(CELL_PAD + 0.1, hitHeight, CELL_PAD + 0.1);
      hit.visible = false;
      hit.userData.plot = i;
      scene.add(hit);
      picks.push(hit);
    }

    const hHalf = CELL_PAD / 2 + 0.03;
    for (const [hx, hz, hw, hd] of [
      [0, -hHalf, CELL_PAD + 0.1, 0.07],
      [0, hHalf, CELL_PAD + 0.1, 0.07],
      [-hHalf, 0, 0.07, CELL_PAD + 0.1],
      [hHalf, 0, 0.07, CELL_PAD + 0.1],
    ]) {
      solid(hoverRing, '#fff8d6', hx, 0.085, hz, hw, 0.04, hd);
    }
    hoverRing.visible = false;
    scene.add(hoverRing);
  } else {
    // Stacking berth pad with painted yellow alignment markings
    box(0, 0.012, 0, 3.1, 0.024, 1.32, '#5c848a');
    for (const x of [-1.48, 1.48]) box(x, 0.032, 0, 0.08, 0.03, 1.32, '#f5d25c');
    for (let k = 0; k < 4; k++) {
      const cargo = container(k, false);
      cargo.scale.setScalar(0.58);
      cargo.position.set(2.3 + (k % 2) * 1.65, 0.2 + Math.floor(k / 2) * 0.39, -1.85);
      world.add(cargo);
    }
    stencil(world, 'QUAY', 3.05, 0.017, 1.45, 1.35, 0.4, true);
  }

  batch(world);

  // Crane & Swaying Tower groups
  const tower = new T.Group();
  const rig = new T.Group();
  const moving = new T.Group();
  scene.add(tower);
  if (playing) scene.add(rig, moving);

  // Towering yellow STS Gantry Crane (inspired by harbor-stack-bg.webp)
  const mast = new T.Group();
  rig.add(mast);
  mast.position.set(-4.15, 0, -0.95);
  for (const x of [-0.25, 0.25])
    for (const z of [-0.21, 0.21]) solid(mast, '#dea02c', x, 0.5, z, 0.1, 1, 0.1, geometry, { metalness: 0.25, roughness: 0.55 });
  for (let k = 0; k < 6; k++) {
    solid(mast, '#f5ba38', 0, k / 6, 0.21, 0.58, 0.025, 0.08);
    solid(mast, '#566264', -0.34, k / 6 + 0.08, 0.17, 0.2, 0.014, 0.06);
  }
  batch(mast);
  solid(rig, '#495654', -4.15, 0.14, -0.95, 1.0, 0.28, 0.9);
  const railHouse = new T.Group();
  rig.add(railHouse);
  for (let i = 0; i < 3; i++) solid(railHouse, '#68777a', -4.3, i * 0.12, -0.94, 0.84, 0.107, 0.84);
  solid(railHouse, '#405b5e', -3.85, -0.69, -0.02, 0.88, 0.07, 0.78);
  batch(railHouse);
  const beam = solid(rig, '#f7be38', 0, 4, -0.95, 9.2, 0.3, 0.44, geometry, { metalness: 0.22, roughness: 0.5 });
  const truss = new T.Group();
  rig.add(truss);
  solid(truss, '#d99a26', 0, 0.48, -0.95, 9.1, 0.08, 0.28);
  for (let k = 0; k < 15; k++) {
    const brace = solid(truss, '#d79627', -4.2 + k * 0.6, 0.23, -0.96, 0.078, 0.74, 0.16);
    brace.rotation.z = k % 2 === 0 ? 0.94 : -0.94;
  }
  batch(truss);
  const cabinWindow = solid(rig, '#9cd3cd', -3.9, 4, 0.36, 0.62, 0.26, 0.024);
  const cabin = solid(rig, '#176478', -3.9, 4, 0, 0.82, 0.6, 0.72);
  const trolley = new T.Group();
  rig.add(trolley);
  solid(trolley, '#e5a02d', 0, 0, 0, 1.38, 0.24, 1.36);
  for (const x of [-0.54, 0.54]) {
    solid(trolley, '#495a60', x, -0.02, 0.45, 0.19, 0.3, 0.3, round, { metalness: 0.35, roughness: 0.45 });
    solid(trolley, '#495754', x, 0.12, -0.49, 0.17, 0.25, 0.25, round, { metalness: 0.35, roughness: 0.45 });
  }
  batch(trolley);
  const cables = [-0.54, 0.54].map((x) => solid(rig, '#25353a', x, 3, 0, 0.032, 1, 0.032));
  const spreader = solid(rig, '#f5b82e', 0, 3, 0, 1.52, 0.12, 0.72, geometry, { metalness: 0.25, roughness: 0.45 });
  const guide = new T.Group();
  rig.add(guide);
  for (const side of [-1, 1]) solid(guide, '#72e3b3', side * 0.48, 0, 0, 0.045, 0.015, 0.98);
  solid(guide, '#72e3b3', 0, 0, 0.48, 1.0, 0.015, 0.04);
  batch(guide);

  // Two dock workers walking along the quay apron (matching the lively port atmosphere)
  const crew = playing
    ? Array.from({ length: 2 }, (_, i) => {
        const person = new T.Group();
        scene.add(person);
        for (const dx of [-0.047, 0.047]) solid(person, '#3d5362', dx, 0.11, 0, 0.066, 0.19, 0.07);
        solid(person, '#e6a438', 0, 0.257, 0, 0.18, 0.18, 0.11);
        solid(person, '#dedbc3', 0, 0.24, 0.06, 0.17, 0.03, 0.014);
        solid(person, '#b98565', 0, 0.392, 0, 0.074, 0.1, 0.07, round);
        solid(person, '#f0cc52', 0, 0.45, 0, 0.087, 0.064, 0.08, round);
        batch(person);
        return person;
      })
    : [];

  // 3D Particle & Shockwave Pool (Dust, Golden Sparks, Perfect Ring, Water Splash)
  interface FxParticle {
    mesh: T.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    gravity: number;
  }
  const fxParticles: FxParticle[] = [];
  const fxRings: { mesh: T.Mesh; life: number; maxLife: number }[] = [];

  function spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    palette: string[],
    speed: number,
    upBias: number,
    gravity: number,
  ) {
    if (reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const color = palette[i % palette.length];
      let mat = materials.get(`fx-${color}`);
      if (!mat) {
        mat = new T.MeshStandardMaterial({ color, roughness: 0.6, transparent: true, opacity: 0.92 });
        materials.set(`fx-${color}`, mat);
      }
      const m = new T.Mesh(sphere, mat);
      const s = 0.08 + Math.random() * 0.1;
      m.scale.setScalar(s);
      m.position.set(x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.4);
      scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      fxParticles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: upBias + Math.random() * speed * 0.85,
        vz: Math.sin(a) * spd,
        life: 0.48 + Math.random() * 0.35,
        maxLife: 0.82,
        gravity,
      });
    }
  }

  function spawnShockwave(x: number, y: number, color: string) {
    if (reducedMotion) return;
    const mat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const ring = new T.Mesh(ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y, 0);
    ring.scale.setScalar(0.5);
    scene.add(ring);
    fxRings.push({ mesh: ring, life: 0.55, maxLife: 0.55 });
  }

  let cameraBump = 0;
  function triggerLandingFx(x: number, y: number, perfect: boolean, golden: boolean) {
    cameraBump = perfect ? 0.24 : 0.12;
    spawnParticles(
      x,
      y,
      0,
      perfect ? 20 : 10,
      golden || perfect ? ['#fff4b8', '#f5c036', '#ffffff', '#ff85b3'] : ['#f2ecd8', '#d4ccb4', '#ffffff'],
      perfect ? 2.8 : 1.7,
      perfect ? 1.5 : 0.8,
      4.8,
    );
    if (perfect || golden) {
      spawnShockwave(x, y + 0.04, golden ? '#ffd447' : '#7bf2c6');
    }
  }

  let spill: T.Group | undefined;
  let spillAt = -5;
  let spillX = 0;
  let spillSplashed = false;
  let releaseLevel = -1;
  let impactAt = -10;
  let hanging = container(0);
  moving.add(hanging);
  let currentLevel = 0;
  let centerY = 0;
  let lastHeight = -1;
  let lastFrameTime = 0;
  const view = new T.Vector3();

  // Free 3D Orbit & Zoom Camera State:
  // Play Mode home matches the exact classic (5, 5, 20) 3/4 waterfront crane perspective.
  const HOME_AZ = playing ? Math.atan2(5, 20) : Math.PI / 4;
  const HOME_EL = playing ? Math.atan2(5, Math.hypot(5, 20)) : 0.62;
  const HOME_ZOOM = 1;
  let camAz = HOME_AZ;
  let camEl = HOME_EL;
  let camZoom = HOME_ZOOM;
  let targetAz = HOME_AZ;
  let targetEl = HOME_EL;
  let targetZoom = HOME_ZOOM;
  let dragging = false;

  const baseDist = playing ? 19.2 : 21.8;

  function quarterTurn(dir: number) {
    targetAz += Math.sign(dir) * (Math.PI / 4);
  }
  function zoomBy(factor: number) {
    targetZoom = clamp(targetZoom * factor, 0.65, 1.9);
  }
  function resetCamera() {
    targetAz = HOME_AZ;
    targetEl = HOME_EL;
    targetZoom = HOME_ZOOM;
  }

  // Pointer drag-to-orbit + scroll-wheel zoom + click-to-select/drop
  let dragState: { id: number; startX: number; startY: number; lastX: number; lastY: number; moved: boolean } | null =
    null;

  function raycastPlot(clientX: number, clientY: number): number | null {
    if (playing) return null;
    const b = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(((clientX - b.left) / b.width) * 2 - 1, 1 - ((clientY - b.top) / b.height) * 2),
      camera,
    );
    const hit = ray.intersectObjects(picks)[0];
    return hit ? (hit.object.userData.plot as number) : null;
  }

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0 || dragState) return;
    dragState = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  }

  function onPointerMove(e: PointerEvent) {
    if (!dragState) {
      if (!playing && e.pointerType !== 'touch') {
        const plot = raycastPlot(e.clientX, e.clientY);
        if (plot !== null) {
          const [x, z] = plotWorldPos(plot);
          hoverRing.position.set(x, 0, z);
          hoverRing.visible = true;
          canvas.style.cursor = 'pointer';
        } else {
          hoverRing.visible = false;
          canvas.style.cursor = 'grab';
        }
      }
      return;
    }
    if (e.pointerId !== dragState.id) return;
    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    if (!dragState.moved && dist < 6) return;
    if (!dragState.moved) {
      dragState.moved = true;
      dragging = true;
      hoverRing.visible = false;
      canvas.style.cursor = 'grabbing';
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore synthetic pointers */
      }
    }
    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    camAz = targetAz = camAz - dx * 0.0085;
    camEl = targetEl = clamp(camEl + dy * 0.0055, playing ? 0.08 : 0.34, playing ? 0.72 : 1.28);
  }

  function onPointerUp(e: PointerEvent) {
    if (!dragState || e.pointerId !== dragState.id) return;
    const wasDrag = dragState.moved;
    dragState = null;
    dragging = false;
    canvas.style.cursor = playing ? 'crosshair' : 'grab';
    if (canvas.hasPointerCapture(e.pointerId)) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
    if (!wasDrag) {
      if (playing) {
        onTapPlay?.();
      } else {
        const plot = raycastPlot(e.clientX, e.clientY);
        if (plot !== null) onPlot(plot);
      }
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const clamped = clamp(e.deltaY, -160, 160);
    zoomBy(Math.exp(-clamped * 0.0016));
  }

  function onLeave() {
    hoverRing.visible = false;
    if (!dragging) canvas.style.cursor = playing ? 'crosshair' : 'grab';
  }

  canvas.style.cursor = playing ? 'crosshair' : 'grab';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mouseleave', onLeave);

  function draw(pose: Pose, landed: Load[]) {
    const dt = lastFrameTime > 0 ? clamp(pose.time - lastFrameTime, 0, 0.05) : 0.016;
    lastFrameTime = pose.time;

    // Smooth camera easing toward target orbit/zoom
    if (!dragging) {
      const ease = reducedMotion ? 1 : 0.14;
      camAz += (targetAz - camAz) * ease;
      camEl += (targetEl - camEl) * ease;
    }
    camZoom += (targetZoom - camZoom) * (reducedMotion ? 1 : 0.16);
    if (cameraBump > 0) cameraBump = Math.max(0, cameraBump - dt * 1.4);

    if (playing) {
      if (tower.children.length < landed.length) impactAt = pose.time;
      while (tower.children.length < landed.length) {
        const i = tower.children.length;
        const load = landed[i];
        const block = container(i, Boolean(load.golden));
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
        spillSplashed = false;
      }
      if (pose.released) spillX = pose.x;
      releaseLevel = pose.released ? pose.count : -1;

      if (spill) {
        const age = pose.time - spillAt;
        const side = spillX < (landed[landed.length - 1]?.x ?? 0) ? -1 : 1;
        const sy = (pose.count + 0.5) * tier - age * age * 7.5;
        const sx = spillX + side * age * 1.8;
        const sz = age * 1.4;
        spill.position.set(sx, sy, sz);
        spill.rotation.z = -side * age * 2.3;
        if (!spillSplashed && sy <= -0.55) {
          spillSplashed = true;
          spawnParticles(sx, -0.5, sz, 24, ['#ffffff', '#d4f4ff', '#8ee0f0'], 3.2, 3.6, 8.5);
          spawnShockwave(sx, -0.58, '#e8fbff');
        }
        if (age > 1.05) {
          rig.remove(spill);
          spill = undefined;
        }
      }

      // Gentle alive tower sway proportional to cumulative off-center lean & height
      const swayAngle = reducedMotion ? 0 : pose.sway * Math.sin(pose.time * 1.65);
      tower.rotation.z = swayAngle;

      const rail = pose.count * tier + 3.65;
      mast.scale.y = rail;
      railHouse.position.y = rail;
      beam.position.y = rail;
      truss.position.y = rail;
      cabinWindow.position.y = rail - 0.31;
      cabin.position.y = rail - 0.4;

      // Physically aligned trolley + taut twin cables + flush container spreader
      const trolleyX = pose.trolleyX;
      trolley.position.set(trolleyX, rail - 0.18, -0.45);
      const topY = rail - 0.28;
      // Spreader sits flush on top of container while suspended, retracts near trolley once released
      const spreaderX = pose.released ? trolleyX : pose.x;
      const spreaderY = pose.released ? topY - 0.48 : pose.y + 0.355;
      const spreaderTilt = pose.released ? 0 : pose.tilt;
      spreader.position.set(spreaderX, spreaderY, 0);
      spreader.rotation.z = spreaderTilt;

      const cosT = Math.cos(spreaderTilt);
      const sinT = Math.sin(spreaderTilt);
      for (const [i, cable] of cables.entries()) {
        const offset = (i - 0.5) * 1.08;
        const topX = trolleyX + offset;
        const botX = spreaderX + offset * cosT;
        const botY = spreaderY + 0.04 + offset * sinT;
        const dx = botX - topX;
        const dy = Math.max(0.08, topY - botY);
        cable.position.set((topX + botX) * 0.5, (topY + botY) * 0.5, 0);
        cable.scale.y = Math.hypot(dx, dy);
        cable.rotation.z = Math.atan2(dx, dy);
      }
      guide.position.set(pose.x, pose.count * tier + 0.056, 0);
      guide.scale.x = pose.width * 0.87;
      const base = landed[landed.length - 1] ?? { x: 0, width: 3 };
      guide.visible = Math.abs(pose.x - base.x) < (base.width - pose.width * 0.14) / 2;

      if (landed.length && !reducedMotion) {
        const age = pose.time - impactAt;
        tower.children[landed.length - 1].position.y =
          tier * (landed.length - 0.5) + Math.sin(age * 27) * Math.exp(-age * 13) * 0.085;
      }
      moving.position.set(pose.x, pose.y, 0);
      moving.rotation.z = pose.released ? 0 : pose.tilt;
      moving.scale.x = pose.width / 2.5;

      // Dynamic sky color shift as tower rises toward sunset clouds
      const alt = clamp(pose.count / 16, 0, 1);
      if (alt < 0.5) {
        liveSky.copy(skyLow).lerp(skyMid, alt * 2);
      } else {
        liveSky.copy(skyMid).lerp(skyHigh, (alt - 0.5) * 2);
      }
      scene.background = liveSky;
      if (scene.fog instanceof T.Fog) scene.fog.color.copy(liveSky);
    }

    // Update 3D FX particles & shockwave rings
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        fxParticles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, (p.life / p.maxLife) * 0.14));
    }
    for (let i = fxRings.length - 1; i >= 0; i--) {
      const r = fxRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        scene.remove(r.mesh);
        (r.mesh.material as T.Material).dispose();
        fxRings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.6 + prog * 2.4);
      (r.mesh.material as T.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
    }

    // Animate clouds & seagulls
    const seaTime = reducedMotion ? 0 : pose.time;
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 24) c.group.position.x = -24;
    }
    for (const g of gulls) {
      const a = seaTime * 0.34 + g.offset;
      g.group.position.set(Math.cos(a) * g.radius, g.y + Math.sin(seaTime * 1.4 + g.offset) * 0.35, Math.sin(a) * g.radius);
      g.group.rotation.y = -a;
      const flap = Math.sin(seaTime * 7.5 + g.offset) * 0.42;
      g.leftWing.rotation.z = flap;
      g.rightWing.rotation.z = -flap;
    }

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
      renderer.setSize(width, height, false);
    }
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    const targetY = playing ? pose.count * tier + 1.15 : 0.7;
    if (lastHeight < 0) centerY = targetY;
    else centerY += (targetY - centerY) * 0.12;
    lastHeight = targetY;
    view.set(0, centerY - cameraBump * 0.4, 0);

    const dist = (baseDist / camZoom) * (aspect < 1.15 ? 1.18 : 1);
    const cosEl = Math.cos(camEl);
    camera.position.set(
      view.x + Math.sin(camAz) * cosEl * dist,
      view.y + Math.sin(camEl) * dist,
      view.z + Math.cos(camAz) * cosEl * dist,
    );
    camera.lookAt(view);

    crew.forEach((person, i) => {
      const phase = seaTime * 0.19 + i * 2.23;
      person.position.set(
        2.86 * Math.sin(phase),
        0.044 + 0.009 * Math.abs(Math.sin(phase * 19)),
        2.12,
      );
      person.rotation.y = Math.cos(phase) > 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    if (!playing && validBeacons.length > 0 && !reducedMotion) {
      const pulse = 0.22 + 0.25 * (0.5 + 0.5 * Math.sin(seaTime * 4));
      for (const beacon of validBeacons) {
        (beacon.material as T.MeshStandardMaterial).emissiveIntensity = pulse;
      }
    }
    fleet.animate(seaTime);
    water.uniforms.clock.value = seaTime;
    water.uniforms.tug.value.set(fleet.tug.position.x, fleet.tug.position.z, fleet.tug.rotation.y);

    if (newBuilding) {
      arrivalStart ??= pose.time;
      const progress = Math.min(1, (pose.time - arrivalStart) / 0.72);
      newBuilding.scale.y = 0.02 + 0.98 * (1 - (1 - progress) ** 3);
    }
    renderer.render(scene, camera);
  }

  return {
    draw,
    quarterTurn,
    zoomBy,
    resetCamera,
    triggerLandingFx,
    dispose() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('mouseleave', onLeave);
      fxRings.forEach((r) => (r.mesh.material as T.Material).dispose());
      fleet.dispose();
      water.dispose();
      corrugatedBump.dispose();
      pavementTex.dispose();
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
