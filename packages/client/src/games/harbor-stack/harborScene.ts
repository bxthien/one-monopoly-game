import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-9, 9, 7, -7, 0.1, 160);
  const geometry = new T.BoxGeometry(1, 1, 1);
  const round = new T.CylinderGeometry(1, 1, 1, 12);
  const materials = new Map<string, T.MeshStandardMaterial>();
  const buffers = new Set<T.BufferGeometry>([geometry, round]);
  const world = new T.Group();
  scene.add(world, new T.HemisphereLight(0xfffbe9, 0x80b4b0, 2.1));
  const sun = new T.DirectionalLight(0xffefce, 2.4);
  sun.position.set(-6, 12, 8);
  scene.add(sun);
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
        group.add(new T.Mesh(joined, mat));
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
    solid(g, '#fff5d7', 0.75, 0.06, 0.599, 0.48, 0.14, 0.02);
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
  }
  function boat(x: number, z: number, s: number) {
    const g = new T.Group();
    world.add(g);
    g.position.set(x, -0.46, z);
    g.scale.setScalar(s);
    solid(g, '#1d5465', 0, 0, 0, 2.55, 0.42, 0.88);
    solid(g, '#dc6952', 0, -0.14, 0, 2.4, 0.18, 0.8);
    solid(g, '#fff5da', -0.75, 0.41, 0, 0.68, 0.42, 0.72);
    solid(g, '#34899c', -0.75, 0.49, 0.37, 0.5, 0.11, 0.025);
    solid(g, '#dc9556', 0.37, 0.36, 0, 1.22, 0.29, 0.66);
    batch(g);
    return g;
  }
  box(0, -1.02, 0, 200, 0.6, 200, '#72cbd0');
  for (let k = 0; k < 135; k++) {
    const x = Math.sin(k * 187.12) * 23,
      z = Math.cos(k * 85.91) * 21;
    box(x, -0.709, z, 0.24 + (k % 7) * 0.16, 0.01, 0.035, k % 3 ? '#a4dddb' : '#54b6c1');
  }
  const vessel = boat(5, 3, 1);
  boat(-7, -4, 0.7);
  const landW = playing ? 9 : 8.6;
  box(0, -0.44, 0, landW, 0.63, 5.8, '#668f96');
  box(0, -0.09, 0, landW + 0.1, 0.18, 5.9, '#e8d5aa');
  for (let x = -3.8; x < 4; x += 0.75) {
    box(x, -0.1, 2.97, 0.37, 0.12, 0.05, '#36525d');
    if (Math.round((x + 3.8) / 0.75) % 3 === 0)
      solid(world, '#344851', x, -0.38, 2.99, 0.17, 0.25, 0.12, round);
  }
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
  const picks: T.Object3D[] = [];
  if (!playing) {
    box(-0.39, 0.04, 0, 0.34, 0.024, 5.75, '#9baea8');
    box(0, 0.04, -0.17, 8.3, 0.024, 0.3, '#9baea8');
    for (let k = -3; k <= 3; k++) box(k, 0.059, -0.17, 0.34, 0.012, 0.04, '#fff6d9');
    for (const x of [-3.99, 3.83])
      for (const z of [-2.35, -0.85, 1.2, 2.42]) {
        solid(world, '#946e49', x, 0.23, z, 0.075, 0.46, 0.075, round);
        solid(world, '#5a9b78', x, 0.55, z, 0.27, 0.47, 0.27, round);
      }
    for (const [p, [x, z]] of plotSites.entries()) {
      const lot = box(x, 0.022, z, 3.12, 0.045, 2.16, '#c2d2ae');
      const site = plots.indexOf(p);
      if (site >= 0) building(site, x, z);
      else {
        for (const dx of [-1, 1]) box(x + dx, 0.09, z, 0.08, 0.12, 1.12, '#fcf6d9');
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
  batch(world);
  const tower = new T.Group(),
    rig = new T.Group(),
    moving = new T.Group();
  scene.add(tower);
  if (playing) scene.add(rig, moving);
  const mast = solid(rig, '#e3a32d', -4, 2, -0.95, 0.29, 4, 0.33);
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
  const trolley = solid(rig, '#d68c23', 0, 4, -0.45, 0.48, 0.27, 1.35);
  const cable = solid(rig, '#334f59', 0, 3, 0, 0.035, 1, 0.035);
  let hanging = container(0);
  moving.add(hanging);
  let currentLevel = 0,
    centerY = 0,
    lastHeight = -1;
  const view = new T.Vector3();
  function draw(pose: Pose, landed: Load[]) {
    if (playing) {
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
      const rail = pose.count * tier + 3.6;
      mast.scale.y = rail;
      mast.position.y = rail / 2;
      beam.position.y = rail;
      truss.position.y = rail;
      cabinWindow.position.y = rail - 0.31;
      cabin.position.y = rail - 0.4;
      trolley.position.set(pose.x, rail - 0.18, -0.45);
      const length = pose.released ? 0.45 : Math.max(0.1, rail - 0.25 - pose.y - 0.31);
      cable.position.set(pose.x, rail - 0.25 - length / 2, 0);
      cable.scale.y = length;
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
    const half = Math.max(playing ? 3.6 : 3.7, (playing ? 5.7 : 6.4) / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    const targetY = playing ? pose.count * tier + 1.1 : 0.5;
    if (lastHeight < 0) centerY = targetY;
    else centerY += (targetY - centerY) * 0.12;
    lastHeight = targetY;
    view.set(0, centerY, 0);
    camera.position.copy(view).add(playing ? playEye : mapEye);
    camera.lookAt(view);
    vessel.position.y = -0.46 + Math.sin(pose.time * 1.5) * 0.045;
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
      buffers.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
