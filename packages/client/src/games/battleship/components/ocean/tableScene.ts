import * as THREE from 'three';
import type { Coord, PlacedShip } from '@one-games/battleship-shared';
import type { BattleshipBoardProps } from '../BattleshipBoardProps.js';
import { createFleetShip, disposeFleetShip } from '../../scene/fleetShips.js';
import { createHarbor } from './harbor.js';
import { createWater } from './water.js';
import { createSignals } from './signals.js';
import { createStrikeEffect } from './strikeEffect.js';
import { chartBeforeImpact, strikeTiming, strikeProgress } from '../shotPresentation.js';

import {
  aimChart,
  chartCellAtNDC,
  chartCellMatrix3d,
  HOME_BEARING,
  HOME_ELEVATION,
  screenNeighbor,
} from './chartProjection.js';
import { applyHullSwell, createHullResponse, type HullResponse } from './swell.js';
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

  const FOV_DEG = 34;
  const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.5, 200);
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motionPreference.matches;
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
  water.pixelRatio.value = renderer.getPixelRatio();
  water.motion.value = reduced ? 0 : 1;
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
  let strikeEffect: ReturnType<typeof createStrikeEffect> | undefined;
  scene.add(signals.group);
  let latestChart: BattleshipBoardProps | undefined;
  let resyncChart = false;
  let previousMask = false;

  const fleet = new Map<string, { model: THREE.Group; shape: string; response: HullResponse }>();
  const raycaster = new THREE.Raycaster();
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
  let angle = HOME_BEARING,
    elevation = HOME_ELEVATION,
    magnification = 1;
  let w = 0,
    h = 0,
    frame = 0,
    timer = 0,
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
  function configure() {
    const s = Math.sin(angle),
      c = Math.cos(angle),
      cv = Math.cos(elevation),
      sv = Math.sin(elevation);
    const aspect = w / h;
    const tanHalfFov = Math.tan((FOV_DEG * Math.PI) / 360);
    const usableX = tanHalfFov * aspect * 0.956;
    const usableY = tanHalfFov * 0.936;
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity;
    for (let i = 0; i < samples.length; i += 3) {
      const x = samples[i],
        y = samples[i + 1],
        z = samples[i + 2];
      const along = x * s + z * c;
      const sx = x * c - z * s,
        sy = y * cv - along * sv,
        depth = along * cv + y * sv;
      // Solve the four sides of the perspective frustum including each point's
      // depth. This uses the available frame while preserving the harbor skyline.
      left = Math.min(left, sx - depth * usableX);
      right = Math.max(right, sx + depth * usableX);
      bottom = Math.min(bottom, sy - depth * usableY);
      top = Math.max(top, sy + depth * usableY);
    }
    const distance = Math.max((right - left) / (2 * usableX), (top - bottom) / (2 * usableY));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    aimChart(camera, angle, elevation, distance / magnification);
    camera.translateX((left + right) / 2);
    camera.translateY((bottom + top) / 2);
    camera.updateMatrixWorld();
    water.orientLabels(angle);
    inputGrid.style.transform = chartCellMatrix3d(camera, size, w, h, inputGrid.clientWidth);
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
    const strike = latestChart?.strike;
    const phase = strike && strikeProgress(strike, now).phase;
    const mask = phase === 'flight' || phase === 'waiting';
    if (latestChart && (resyncChart || previousMask !== mask)) {
      const chart = chartBeforeImpact(latestChart, strike, mask);
      updateFleet(chart.ships, latestChart.shipNames);
      signals.update(chart.shots, chart.lastShot, latestChart.previewCells || [], chart.ships);
      previousMask = mask;
      resyncChart = false;
    }
    if (!strikeEffect && strike && phase !== 'done') {
      strikeEffect = createStrikeEffect(size);
      scene.add(strikeEffect.group);
    }
    strikeEffect?.update(strike, now, reduced);
    if (stage.dataset.strikePhase !== phase) {
      if (phase) stage.dataset.strikePhase = phase;
      else delete stage.dataset.strikePhase;
    }
    if (stage.dataset.strikeOutcome !== strike?.outcome) {
      if (strike) stage.dataset.strikeOutcome = strike.outcome;
      else delete stage.dataset.strikeOutcome;
    }
    const style = strike ? (strike.style ?? 'missile') : undefined;
    if (stage.dataset.strikeStyle !== style) {
      if (style) stage.dataset.strikeStyle = style;
      else delete stage.dataset.strikeStyle;
    }
    const aircraft = style === 'plane' ? (strike?.aircraft ?? 'b-52') : undefined;
    if (stage.dataset.strikeAircraft !== aircraft) {
      if (aircraft) stage.dataset.strikeAircraft = aircraft;
      else delete stage.dataset.strikeAircraft;
    }
    const seconds = reduced ? 0 : now / 1000;
    water.time.value = seconds;
    for (const { model, response } of fleet.values()) {
      applyHullSwell(model, response, seconds, reduced);
    }
    renderer.render(scene, camera);
    if (transition) {
      request();
    } else if (!timer) {
      const playing = phase === 'flight' || phase === 'impact';
      let delay: number | undefined;
      if (!reduced) {
        // Briefly increase the software refresh rate for the falling piece.
        delay = playing ? (software ? 1000 / 24 : 1000 / 48) : software ? 125 : 1000 / 24;
      } else if (strike && phase !== 'done') {
        const timing = strikeTiming(strike.style);
        const until = phase === 'waiting' ? 0 : phase === 'flight' ? timing.impact : timing.duration;
        delay = Math.max(1, Math.ceil(strike.startedAt + until - now) + 1);
      }
      if (delay !== undefined) {
        timer = window.setTimeout(() => {
          timer = 0;
          request();
        }, delay);
      }
    }
  }
  function request() {
    if (!disposed && visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  function updateMotionPreference() {
    reduced = motionPreference.matches;
    clearTimeout(timer);
    timer = 0;
    water.motion.value = reduced ? 0 : 1;
    request();
  }
  function resize() {
    // The matrix is applied in the stage's local CSS space. A parent transform
    // scales the canvas and inputs together; use the untransformed layout here.
    const layout = getComputedStyle(stage);
    const width = Number.parseFloat(layout.width);
    const height = Number.parseFloat(layout.height);
    if (!(width > 0 && height > 0)) return;
    if (width !== w || height !== h) {
      w = width;
      h = height;
      renderer.setSize(Math.round(w), Math.round(h), false);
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
    request();
  }
  let fleetLayout = '';
  function updateFleet(ships: PlacedShip[], names: BattleshipBoardProps['shipNames']) {
    const layout = ships
      .map((s) => [s.id, s.origin.row, s.origin.col, s.orientation, s.length, s.isSunk, names?.[s.id]].join('/'))
      .join(',');
    if (fleetLayout === layout) return;
    fleetLayout = layout;
    // A new placement or reveal changes the baked shadows; camera moves never do.
    renderer.shadowMap.needsUpdate = true;
    const seen = new Set<string>();
    for (const ship of ships) {
      seen.add(ship.id);
      const name = names?.[ship.id];
      const shape = `${ship.length}:${ship.isSunk}:${name ?? ''}`;
      const horizontal = ship.orientation === 'H';
      const response = createHullResponse(ship.length, horizontal, ship.isSunk);
      let entry = fleet.get(ship.id);
      if (entry?.shape !== shape) {
        if (entry) {
          scene.remove(entry.model);
          disposeFleetShip(entry.model);
        }
        entry = {
          shape,
          model: createFleetShip(ship.id, ship.length, ship.isSunk, name),
          response,
        };
        fleet.set(ship.id, entry);
        scene.add(entry.model);
      }
      entry.response = response;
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
    water.setShips(
      ships.map((ship) => {
        const horizontal = ship.orientation === 'H';
        return {
          cx: ship.origin.col - size / 2 + (horizontal ? ship.length : 1) / 2,
          cz: ship.origin.row - size / 2 + (horizontal ? 1 : ship.length) / 2,
          hx: horizontal ? ship.length * 0.44 : 0.34,
          hz: horizontal ? 0.34 : ship.length * 0.44,
        };
      }),
    );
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
  motionPreference.addEventListener('change', updateMotionPreference);
  return {
    update(props: BattleshipBoardProps) {
      if (
        latestChart?.strike?.id !== props.strike?.id ||
        latestChart?.strike?.startedAt !== props.strike?.startedAt ||
        latestChart?.strike?.style !== props.strike?.style ||
        latestChart?.strike?.aircraft !== props.strike?.aircraft
      ) {
        clearTimeout(timer);
        timer = 0;
      }
      latestChart = props;
      resyncChart = true;
      request();
    },
    hover(cell: Coord | null) {
      signals.hover(cell);
      request();
    },
    pick(clientX: number, clientY: number): Coord | null {
      if (!w || !h) return null;
      if (viewDirty) configure();
      const r = stage.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        (2 * (clientX - r.left)) / r.width - 1,
        1 - (2 * (clientY - r.top)) / r.height,
      );
      return chartCellAtNDC(camera, raycaster, pointer, size);
    },
    neighbor(cell: Coord, dx: number, dy: number) {
      return screenNeighbor(cell, dx, dy, angle, size);
    },
    plan(enabled: boolean) {
      const target = enabled ? 0 : HOME_BEARING;
      animateView(
        angle + Math.atan2(Math.sin(target - angle), Math.cos(target - angle)),
        enabled ? Math.PI / 2 : HOME_ELEVATION,
        1,
      );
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
        angle + Math.atan2(Math.sin(HOME_BEARING - angle), Math.cos(HOME_BEARING - angle)),
        HOME_ELEVATION,
        1,
      );
    },
    orbit(dx: number, dy: number) {
      transition = null;
      angle -= dx * 0.01;
      elevation = clamp(elevation + dy * 0.004, 0.52, 1.34);
      viewDirty = true;
      request();
    },
    zoom(factor: number) {
      transition = null;
      magnification = clamp(magnification * factor, 0.8, 1.7);
      viewDirty = true;
      request();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      observerVisible?.disconnect();
      document.removeEventListener('visibilitychange', request);
      motionPreference.removeEventListener('change', updateMotionPreference);
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
      for (const { model } of fleet.values()) {
        scene.remove(model);
        disposeFleetShip(model);
      }
      scene.remove(signals.group);
      if (strikeEffect) {
        scene.remove(strikeEffect.group);
        strikeEffect.dispose();
      }
      signals.dispose();
      disposeObject(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type TableScene = ReturnType<typeof createTableScene>;
