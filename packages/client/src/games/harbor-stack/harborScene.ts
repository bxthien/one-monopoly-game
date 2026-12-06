import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { harborFleet } from './harborFleet.js';
import { harborWater } from './harborWater.js';
import type { Load } from './campaign.js';

const colors = ['#d63c76', '#008785', '#eba637', '#317daf', '#e06c45'];
const plotSites = [
  [-2.2, -1.5],
  [1.4, -1.5],
  [-2.2, 1.15],
  [1.4, 1.15],
];
export const tier = 0.65;
export type Pose = {
  x: number;
  y: number;
  width: number;
  count: number;
  time: number;
  released: boolean;
};
export function createHarbor(
  canvas: HTMLCanvasElement,
  playing: boolean,
  plots: number[],
  onPlot: (n: number) => void,
  revealPlot: number | null = null,
) {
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
  const camera = new T.OrthographicCamera(-9, 9, 7, -7, 0.1, 160);
  const geometry = new T.BoxGeometry(1, 1, 1);
  const round = new T.CylinderGeometry(1, 1, 1, 12);
  const materials = new Map<string, T.MeshStandardMaterial>();
  const buffers = new Set<T.BufferGeometry>([geometry, round]);
  const world = new T.Group();
  scene.add(world, new T.HemisphereLight(0xffffee, 0x649399, 1.78));
  const sun = new T.DirectionalLight(0xffefce, 2.4);
  sun.position.set(-6, 12, 8);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 14,
    bottom: -10,
    near: 0.1,
    far: 40,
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
      mat = new T.MeshStandardMaterial({ color, roughness: 0.82 });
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
  // Batch the little ribs, windows and quay fittings into one draw per material.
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
  function container(i: number) {
    const g = new T.Group(),
      c = colors[i % colors.length];
    solid(g, c, 0, 0, 0, 2.5, 0.61, 1.1);
    for (let k = -1.08; k <= 1.1; k += 0.22) solid(g, c, k, 0, 0.56, 0.048, 0.53, 0.045);
    for (const y of [-0.28, 0.28]) solid(g, '#e6e0cc', 0, y, 0.58, 2.46, 0.04, 0.025);
    stencil(g, 'ONE', -0.44, 0.045, 0.591, 0.67, 0.25);
    stencil(g, 'OCU ' + String(3104 + i), 0.7, 0.15, 0.591, 0.58, 0.105);
    for (const x of [-1.18, 1.18])
      for (const y of [-0.254, 0.254]) solid(g, '#9d987f', x, y, 0.567, 0.12, 0.082, 0.064);
    for (let k = -1.12; k < 1.14; k += 0.16) solid(g, c, k, 0.311, 0, 0.045, 0.024, 1.03);
    solid(g, '#493f39', 1.257, 0, 0, 0.026, 0.53, 0.024);
    for (const z of [-0.28, 0.28]) solid(g, '#bac6b7', 1.258, 0, z, 0.033, 0.51, 0.035);
    batch(g);
    return g;
  }
  function building(i: number, x: number, z: number) {
    const h = [1, 0.72, 1.8, 1.25][i];
    box(x, h / 2 + 0.04, z, 1.9, h, 1.45, ['#ffe8b9', '#fff2cf', '#b7e4de', '#eef4d9'][i]);
    box(x, h + 0.13, z, 2.12, 0.22, 1.64, ['#e86d53', '#189c98', '#518da3', '#c34170'][i]);
    for (let y = 0.38; y < h + 0.05; y += 0.52)
      for (const dx of [-0.64, 0, 0.64]) box(x + dx, y, z + 0.732, 0.33, 0.27, 0.04, '#24637a');
    if (i === 1)
      for (let k = 0; k < 7; k++)
        box(x - 0.85 + k * 0.28, 0.7, z + 0.87, 0.28, 0.1, 0.42, k % 2 ? '#fff4d6' : '#ee8060');
    if (i === 0) {
      for (const side of [-1, 1]) {
        const roof = box(x, h + 0.29, z + 0.34 * side, 2.18, 0.12, 0.88, '#b65641');
        roof.rotation.x = side * 0.38;
      }
      box(x + 0.64, h + 0.47, z - 0.25, 0.22, 0.39, 0.19, '#9a6954');
    }
    if (i === 2)
      for (let y = 0.64; y < h + 0.04; y += 0.52) {
        box(x, y, z + 0.8, 2.03, 0.07, 0.3, '#e9e1c7');
        box(x, y + 0.12, z + 0.94, 2.03, 0.11, 0.038, '#567a7a');
      }
    if (i === 3)
      for (const dx of [-0.52, 0.24]) box(x + dx, 0.4, z + 0.74, 0.56, 0.68, 0.04, '#697976');
    if (i !== 0) box(x + 0.5, h + 0.31, z - 0.24, 0.49, 0.25, 0.34, '#a5aeaa');
  }
  const landW = playing ? 9 : 8.6;
  box(0, -0.44, 0, landW, 0.63, 5.8, '#668f96');
  box(0, -0.09, 0, landW + 0.1, 0.18, 5.9, '#e8d5aa');
  for (let x = -3.8; x < 4; x += 0.75) {
    box(x, -0.1, 2.97, 0.37, 0.12, 0.05, '#36525d');
    if (Math.round((x + 3.8) / 0.75) % 3 === 0)
      solid(world, '#344851', x, -0.38, 2.99, 0.17, 0.25, 0.12, round);
  }
  const apron = document.createElement('canvas');
  apron.width = 768;
  apron.height = 512;
  const surface = apron.getContext('2d')!;
  surface.fillStyle = '#e4d7b8';
  surface.fillRect(0, 0, 768, 512);
  for (let i = 0; i < 9000; i++) {
    const frac = (n: number) => n - Math.floor(n);
    const x = frac(Math.sin(i * 12.9898) * 43758.5453) * 768,
      y = frac(Math.cos(i * 39.346) * 17739.413) * 512;
    surface.fillStyle = i % 3 ? '#726e5820' : '#fffae742';
    surface.fillRect(x, y, 1 + (i % 3), 1);
  }
  surface.strokeStyle = '#9f9c8755';
  surface.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    surface.beginPath();
    surface.moveTo(i * 112, 0);
    surface.lineTo(i * 112, 512);
    surface.stroke();
  }
  for (let i = 0; i < 5; i++) {
    surface.beginPath();
    surface.moveTo(0, i * 116);
    surface.lineTo(768, i * 116);
    surface.stroke();
  }
  const pavement = new T.CanvasTexture(apron);
  pavement.colorSpace = T.SRGBColorSpace;
  const concrete = new T.MeshStandardMaterial({ map: pavement, roughness: 0.97 });
  const pavementFace = new T.Mesh(panel, concrete);
  pavementFace.rotation.x = -Math.PI / 2;
  pavementFace.scale.set(landW + 0.08, 5.88, 1);
  pavementFace.position.y = 0.003;
  world.add(pavementFace);
  // Fender piles, mooring posts and an apron road give the quay a working waterline.
  box(0, 0.014, 2.55, landW - 0.17, 0.025, 0.58, '#657478');
  for (let x = -3.9; x <= 3.9; x += 0.68) {
    box(x, 0.035, 2.55, 0.28, 0.012, 0.045, '#ede7cd');
    box(x, -0.48, 2.922, 0.048, 0.5, 0.08, '#485d62');
  }
  for (const x of [-3.6, -1.6, 0.55, 2.6, 3.7]) {
    box(x, 0.064, 2.9, 0.26, 0.08, 0.16, '#5c6660');
    solid(world, '#b7853a', x, 0.15, 2.9, 0.092, 0.16, 0.092, round);
    solid(world, '#e7b546', x, 0.235, 2.9, 0.13, 0.055, 0.13, round);
  }
  box(1.35, -0.13, -3.32, 5.8, 0.26, 1.1, '#a5987a');
  for (let x = -1.2; x < 4; x += 0.46) box(x, 0.009, -3.32, 0.032, 0.018, 1.05, '#736f60');
  for (const x of [-1.2, 0.7, 2.5, 3.9])
    solid(world, '#52615e', x, -0.4, -3.7, 0.1, 0.9, 0.1, round);
  // A striped lighthouse stands offshore beyond the working quay.
  solid(world, '#c7bc96', -5.6, -0.47, -3.9, 1.12, 0.55, 1.12, round);
  for (let j = 0; j < 5; j++)
    solid(
      world,
      j % 2 ? '#d66950' : '#fff4d3',
      -5.6,
      j * 0.43,
      -3.9,
      0.42 - j * 0.035,
      0.44,
      0.42 - j * 0.035,
      round,
    );
  solid(world, '#ebb241', -5.6, 2.08, -3.9, 0.31, 0.32, 0.31, round);
  solid(world, '#294c59', -5.6, 2.31, -3.9, 0.46, 0.13, 0.46, round);
  const rocks = new T.DodecahedronGeometry(1, 0);
  buffers.add(rocks);
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4;
    solid(
      world,
      j % 2 ? '#84938a' : '#a0a997',
      -5.6 + Math.cos(a) * 0.94,
      -0.52,
      -3.9 + Math.sin(a) * 0.82,
      0.69,
      0.5,
      0.61,
      rocks,
    );
  }
  for (const dx of [-0.24, 0.24])
    for (const dz of [-0.24, 0.24]) box(-5.6 + dx, 2.11, -3.9 + dz, 0.035, 0.37, 0.035, '#465c5d');
  const picks: T.Object3D[] = [];
  let newBuilding: T.Group | undefined;
  let arrivalStart: number | undefined;
  if (!playing) {
    box(-0.39, 0.04, 0, 0.34, 0.024, 5.75, '#9baea8');
    box(0, 0.04, -0.17, 8.3, 0.024, 0.3, '#9baea8');
    for (let k = -3; k <= 3; k++) box(k, 0.059, -0.17, 0.34, 0.012, 0.04, '#fff6d9');
    for (const x of [-3.99, 3.83])
      for (const z of [-2.35, -0.85, 1.2, 2.42]) {
        solid(world, '#946e49', x, 0.23, z, 0.075, 0.46, 0.075, round);
        solid(world, '#668f68', x, 0.64, z, 0.29, 0.37, 0.28, rocks);
        solid(world, '#7da773', x + 0.12, 0.76, z - 0.05, 0.24, 0.25, 0.22, rocks);
      }
    for (const [p, [x, z]] of plotSites.entries()) {
      const lot = box(x, 0.022, z, 3.12, 0.045, 2.16, '#c2d2ae');
      const site = plots.indexOf(p);
      if (site >= 0) {
        const first = world.children.length;
        building(site, x, z);
        if (p === revealPlot && !reducedMotion) {
          newBuilding = new T.Group();
          for (const part of world.children.slice(first)) newBuilding.add(part);
          world.add(newBuilding);
        }
      } else {
        for (const dx of [-1, 1]) box(x + dx, 0.09, z, 0.08, 0.12, 1.12, '#fcf6d9');
        stencil(world, String(p + 1).padStart(2, '0'), x, 0.054, z, 1.25, 0.72, true);
        const hit = lot.clone();
        hit.visible = false;
        hit.userData.plot = p;
        scene.add(hit);
        picks.push(hit);
      }
    }
  } else {
    box(0, 0.012, 0, 3, 0.024, 1.25, '#6c969c');
    for (const x of [-1.46, 1.46]) box(x, 0.032, 0, 0.075, 0.03, 1.25, '#fff3d2');
    for (let k = 0; k < 4; k++) {
      const cargo = container(k);
      cargo.scale.setScalar(0.6);
      cargo.position.set(2 + (k % 2) * 1.65, 0.2 + Math.floor(k / 2) * 0.39, -1.8);
      world.add(cargo);
    }
  }
  if (playing) stencil(world, 'QUAY', 2.94, 0.017, 1.4, 1.35, 0.4, true);
  batch(world);
  const tower = new T.Group(),
    rig = new T.Group(),
    moving = new T.Group();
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
  for (const x of [-4.1, -3.8, -3.48])
    solid(railHouse, '#dcbc64', x, -0.55, 0.39, 0.035, 0.3, 0.035);
  solid(railHouse, '#e2c473', -3.79, -0.4, 0.39, 0.69, 0.035, 0.035);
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
  for (const x of [-0.55, 0.55]) {
    solid(trolley, '#53646a', x, 0, 0.48, 0.17, 0.29, 0.29, round);
    solid(trolley, '#525e5a', x, 0.12, -0.49, 0.16, 0.25, 0.24, round);
  }
  batch(trolley);
  const cables = [-0.54, 0.54].map((x) => solid(rig, '#344950', x, 3, 0, 0.028, 1, 0.028));
  const spreader = solid(rig, '#efae2d', 0, 3, 0, 1.38, 0.11, 0.62);
  const guide = new T.Group();
  rig.add(guide);
  for (const side of [-1, 1]) solid(guide, '#90d9ba', side * 0.48, 0, 0, 0.04, 0.012, 0.96);
  solid(guide, '#90d9ba', 0, 0, 0.47, 0.99, 0.012, 0.035);
  batch(guide);
  let spill: T.Group | undefined,
    spillAt = -5,
    spillX = 0,
    releaseLevel = -1;
  const crew = Array.from({ length: playing ? 2 : 2 + plots.length }, (_, i) => {
    const person = new T.Group();
    scene.add(person);
    for (const dx of [-0.047, 0.047]) solid(person, '#3d5362', dx, 0.11, 0, 0.066, 0.19, 0.07);
    solid(person, i < 2 ? '#e6a438' : '#498d8d', 0, 0.257, 0, 0.18, 0.18, 0.11);
    solid(person, '#dedbc3', 0, 0.24, 0.06, 0.17, 0.03, 0.014);
    solid(person, '#b98565', 0, 0.392, 0, 0.074, 0.1, 0.07, round);
    solid(person, i < 2 ? '#e6c864' : '#785844', 0, 0.45, 0, 0.087, 0.064, 0.08, round);
    batch(person);
    return person;
  });
  let impactAt = -10;
  let hanging = container(0);
  moving.add(hanging);
  let currentLevel = 0,
    centerY = 0,
    lastHeight = -1;
  const view = new T.Vector3();
  function draw(pose: Pose, landed: Load[]) {
    if (playing) {
      if (tower.children.length < landed.length) impactAt = pose.time;
      while (tower.children.length < landed.length) {
        const i = tower.children.length,
          load = landed[i],
          box = container(i);
        box.position.set(load.x, tier * (i + 0.5), 0);
        box.scale.x = load.width / 2.5;
        tower.add(box);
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
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio))
      renderer.setSize(width, height, false);
    const aspect = width / height;
    const half = Math.max(playing ? 3.95 : 4.9, (playing ? 5.95 : 8.35) / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    const targetY = playing ? pose.count * tier + 1.1 : 0.5;
    if (lastHeight < 0) centerY = targetY;
    else centerY += (targetY - centerY) * 0.12;
    lastHeight = targetY;
    view.set(0, centerY, playing ? 0 : -0.35);
    camera.position.copy(view).add(playing ? playEye : mapEye);
    camera.lookAt(view);
    const seaTime = reducedMotion ? 0 : pose.time;
    crew.forEach((person, i) => {
      const phase = seaTime * 0.19 + i * 2.23;
      person.position.set(
        2.86 * Math.sin(phase),
        0.044 + 0.009 * Math.abs(Math.sin(phase * 19)),
        i < 2 ? 2.12 : -0.18 + (i % 2) * 0.13,
      );
      person.rotation.y = Math.cos(phase) > 0 ? Math.PI / 2 : -Math.PI / 2;
    });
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
  const playEye = new T.Vector3(5, 5, 20),
    mapEye = new T.Vector3(8, 11, 16);
  function select(e: MouseEvent) {
    const b = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObjects(picks)[0];
    if (hit) onPlot(hit.object.userData.plot);
  }
  canvas.addEventListener('click', select);
  return {
    draw,
    dispose() {
      canvas.removeEventListener('click', select);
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
