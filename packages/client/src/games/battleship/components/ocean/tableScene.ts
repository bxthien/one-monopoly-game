import * as THREE from 'three';
import type { Coord, PlacedShip } from '@one-games/battleship-shared';
import type { BattleshipBoardProps } from '../BattleshipBoardProps.js';
import { createFleetShip, disposeFleetShip } from '../../scene/fleetShips.js';
import { createHarbor } from './harbor.js';
import { createWater } from './water.js';
import { createSignals } from './signals.js';

const ELEVATION = Math.PI * 0.267;
const HOME_ANGLE = Math.PI * 0.129;
const clamp = (value: number, a: number, b: number) => Math.max(a, Math.min(value, b));

// Free only resources owned by this scene; fleet models own their own factory resources.
function disposeObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>(),
    textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    if (object instanceof THREE.DirectionalLight) object.shadow.dispose();
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material)
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        materials.add(material);
        for (const item of Object.values(material))
          if (item instanceof THREE.Texture) textures.add(item);
      }
  });
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

function groundShadow(size: number) {
  const image = document.createElement('canvas');
  image.width = image.height = 256;
  const ctx = image.getContext('2d')!;
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 4;
  ctx.shadowColor = 'rgba(0,5,12,.9)';
  ctx.fillStyle = 'rgba(0,6,14,.7)';
  ctx.fillRect(31, 31, 194, 194);
  const texture = new THREE.CanvasTexture(image);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size + 5, size + 5),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.06;
  mesh.renderOrder = -2;
  return mesh;
}

// Only the most recently handled board receives short ambient refreshes. Idle charts use zero frames.
let activeWater: (() => void) | null = null;

export function createTableScene(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  inputGrid: HTMLElement,
  size: number,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const scene = new THREE.Scene();
  try {
    return initializeTable(renderer, scene, stage, inputGrid, size);
  } catch (error) {
    disposeObject(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}

function initializeTable(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  stage: HTMLElement,
  inputGrid: HTMLElement,
  size: number,
) {
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const gl = renderer.getContext(),
    vendor = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    vendor &&
    /swiftshader|llvmpipe|softpipe|software/i.test(
      String(gl.getParameter(vendor.UNMASKED_RENDERER_WEBGL)),
    );
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, software ? 1 : 1.6));

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 200);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const light = new THREE.DirectionalLight('#ffdfa8', 2.05);
  light.position.set(-12, 19, 8);
  const shadowExtent = (size + 3) * 0.72;
  light.castShadow = true;
  light.shadow.camera.left = light.shadow.camera.bottom = -shadowExtent;
  light.shadow.camera.right = light.shadow.camera.top = shadowExtent;
  light.shadow.camera.near = 8;
  light.shadow.camera.far = 43;
  light.shadow.mapSize.set(software ? 512 : 1024, software ? 512 : 1024);
  light.shadow.bias = -0.0007;
  light.shadow.normalBias = 0.016;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const rim = new THREE.DirectionalLight('#70d0ff', 1.15);
  rim.position.set(4, 7, -12);
  scene.add(light, rim, new THREE.HemisphereLight('#e8f1f2', '#426077', 1.65));
  const harbor = createHarbor(size);
  scene.add(harbor);
  harbor.traverse((part) => {
    if (part instanceof THREE.Mesh) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  const water = createWater(size);
  scene.add(water.group, groundShadow(size));
  const waterShadows = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.ShadowMaterial({ opacity: 0.34, color: '#082338', depthWrite: false }),
  );
  waterShadows.rotation.x = -Math.PI / 2;
  waterShadows.position.y = 0.008;
  waterShadows.receiveShadow = true;
  scene.add(waterShadows);
  const signals = createSignals(size);
  scene.add(signals.group);

  const fleet = new Map<string, { model: THREE.Group; shape: string }>();
  const raycaster = new THREE.Raycaster(),
    rayPoint = new THREE.Vector3();
  const waterline = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const samples: number[] = [];
  harbor.updateMatrixWorld(true);
  const vv = new THREE.Vector3();
  harbor.traverse((object) => {
    const mesh = object as THREE.Mesh;
    const positions = mesh.geometry?.attributes.position;
    if (!positions) return;
    for (let i = 0; i < positions.count; i += 4) {
      vv.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      samples.push(vv.x, vv.y, vv.z);
    }
  });
  const vpos = new THREE.Vector3();
  let angle = HOME_ANGLE,
    elevation = ELEVATION,
    magnification = 1;
  let w = 0,
    h = 0,
    frame = 0,
    timer = 0,
    deadline = 0,
    disposed = false,
    viewDirty = true,
    visible = true;
  let transition: {
    start: number;
    from: number;
    to: number;
    e0: number;
    e1: number;
    z0: number;
    z1: number;
  } | null = null;
  function project(x: number, z: number) {
    vpos.set(x, 0, z).project(camera);
    return { x: ((vpos.x + 1) * w) / 2, y: ((1 - vpos.y) * h) / 2 };
  }
  function configure() {
    const s = Math.sin(angle),
      c = Math.cos(angle),
      cv = Math.cos(elevation),
      sv = Math.sin(elevation);
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity;
    for (let i = 0; i < samples.length; i += 3) {
      const x = samples[i],
        y = samples[i + 1],
        z = samples[i + 2],
        sx = x * c - z * s,
        sy = y * cv - (x * s + z * c) * sv;
      left = Math.min(left, sx);
      right = Math.max(right, sx);
      bottom = Math.min(bottom, sy);
      top = Math.max(top, sy);
    }
    const padX = w < 480 ? 0.02 : 0.04,
      padY = w < 480 ? 0.043 : 0.05;
    const scale =
      Math.min(((1 - 2 * padX) * w) / (right - left), ((1 - 2 * padY) * h) / (top - bottom)) *
      magnification;
    const cx = (left + right) / 2,
      cy = (bottom + top) / 2;
    camera.left = cx - w / (2 * scale);
    camera.right = cx + w / (2 * scale);
    camera.top = cy + h / (2 * scale);
    camera.bottom = cy - h / (2 * scale);
    camera.position.set(40 * s * cv, 40 * sv, 40 * c * cv);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const half = size / 2,
      origin = project(-half, -half),
      col = project(-half + 1, -half),
      row = project(-half, -half + 1);
    const px = inputGrid.clientWidth / size;
    inputGrid.style.transform = `matrix(${(col.x - origin.x) / px},${(col.y - origin.y) / px},${(row.x - origin.x) / px},${(row.y - origin.y) / px},${origin.x},${origin.y})`;
    stage.style.setProperty('--ocean-bearing', `${-angle}rad`);
    viewDirty = false;
  }

  function render(now: number) {
    frame = 0;
    if (disposed || !visible || document.hidden || !w || !h) return;
    if (transition) {
      const t = clamp((now - transition.start) / 280, 0, 1),
        k = t * t * (3 - 2 * t);
      angle = transition.from + (transition.to - transition.from) * k;
      elevation = transition.e0 + (transition.e1 - transition.e0) * k;
      magnification = transition.z0 + (transition.z1 - transition.z0) * k;
      viewDirty = true;
      if (t === 1) transition = null;
    }
    if (viewDirty) configure();
    water.time.value = now / 1000;
    renderer.render(scene, camera);
    if (transition) request();
    else if (!reduced && !software && activeWater === request && now < deadline && !timer) {
      timer = window.setTimeout(() => {
        timer = 0;
        request();
      }, 240);
    }
  }
  function request() {
    if (!disposed && visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  function wake() {
    activeWater = request;
    deadline = performance.now() + 3000;
    request();
  }
  function resize() {
    const rect = stage.getBoundingClientRect(),
      width = Math.round(rect.width),
      height = Math.round(rect.height);
    if (!width || !height) return;
    if (width !== w || height !== h) {
      w = width;
      h = height;
      renderer.setSize(w, h, false);
      viewDirty = true;
      if (!frame) render(performance.now());
    } else request();
  }
  function animateView(to: number, endElevation: number, zoom: number) {
    if (reduced || software) {
      angle = to;
      elevation = endElevation;
      magnification = zoom;
      transition = null;
      viewDirty = true;
    } else
      transition = {
        start: performance.now(),
        from: angle,
        to,
        e0: elevation,
        e1: endElevation,
        z0: magnification,
        z1: zoom,
      };
    wake();
  }
  let fleetLayout = '';
  function updateFleet(ships: PlacedShip[]) {
    const layout = ships
      .map((s) => [s.id, s.origin.row, s.origin.col, s.orientation, s.length, s.isSunk].join('/'))
      .join(',');
    if (fleetLayout === layout) return;
    fleetLayout = layout;
    // A new placement or reveal changes the baked shadows; camera moves never do.
    renderer.shadowMap.needsUpdate = true;
    const seen = new Set<string>();
    for (const ship of ships) {
      seen.add(ship.id);
      const shape = `${ship.length}:${ship.isSunk}`;
      let entry = fleet.get(ship.id);
      if (entry?.shape !== shape) {
        if (entry) {
          scene.remove(entry.model);
          disposeFleetShip(entry.model);
        }
        entry = { shape, model: createFleetShip(ship.id, ship.length, ship.isSunk) };
        fleet.set(ship.id, entry);
        scene.add(entry.model);
      }
      const horizontal = ship.orientation === 'H';
      entry.model.position.set(
        ship.origin.col - size / 2 + (horizontal ? ship.length : 1) / 2,
        0.022,
        ship.origin.row - size / 2 + (horizontal ? 1 : ship.length) / 2,
      );
      entry.model.rotation.y = horizontal ? 0 : -Math.PI / 2;
    }
    for (const [id, entry] of fleet)
      if (!seen.has(id)) {
        scene.remove(entry.model);
        disposeFleetShip(entry.model);
        fleet.delete(id);
      }
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  const observerVisible =
    'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible) {
            resize();
            request();
          }
        })
      : null;
  observerVisible?.observe(stage);
  document.addEventListener('visibilitychange', request);
  return {
    update(props: BattleshipBoardProps) {
      updateFleet(props.ships);
      signals.update(props.shots, props.lastShot, props.previewCells || [], props.ships);
      request();
    },
    hover(cell: Coord | null) {
      signals.hover(cell);
      wake();
    },
    pick(clientX: number, clientY: number): Coord | null {
      if (!w || !h) return null;
      if (viewDirty) configure();
      const r = stage.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(
          (2 * (clientX - r.left)) / r.width - 1,
          1 - (2 * (clientY - r.top)) / r.height,
        ),
        camera,
      );
      if (!raycaster.ray.intersectPlane(waterline, rayPoint)) return null;
      const col = Math.floor(rayPoint.x + size / 2),
        row = Math.floor(rayPoint.z + size / 2);
      return row >= 0 && col >= 0 && row < size && col < size ? { row, col } : null;
    },
    quarterTurn(direction: number) {
      animateView(
        (transition?.to ?? angle) + (Math.sign(direction) * Math.PI) / 2,
        elevation,
        magnification,
      );
    },
    reset() {
      animateView(
        angle + Math.atan2(Math.sin(HOME_ANGLE - angle), Math.cos(HOME_ANGLE - angle)),
        ELEVATION,
        1,
      );
    },
    orbit(dx: number, dy: number) {
      transition = null;
      angle -= dx * 0.01;
      elevation = clamp(elevation + dy * 0.004, 0.52, 1.34);
      viewDirty = true;
      wake();
    },
    zoom(factor: number) {
      transition = null;
      magnification = clamp(magnification * factor, 0.8, 1.7);
      viewDirty = true;
      wake();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      observerVisible?.disconnect();
      document.removeEventListener('visibilitychange', request);
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
      if (activeWater === request) activeWater = null;
      for (const { model } of fleet.values()) {
        scene.remove(model);
        disposeFleetShip(model);
      }
      scene.remove(signals.group);
      signals.dispose();
      disposeObject(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type TableScene = ReturnType<typeof createTableScene>;
