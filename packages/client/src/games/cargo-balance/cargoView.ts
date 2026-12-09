import * as T from 'three';
import { createCompactHarbor } from './compactHarbor.js';
import { createBalanceVessel } from './vessel.js';
import { createCargoModels } from './cargoModels.js';
import { createCargoCrane } from './crane.js';
import {
  createHarborEnvironment,
  LANDWARD_RAIL_X,
  QUAY_END,
  QUAY_Y,
  SEAWARD_RAIL_X,
} from './harborEnvironment.js';
import { CARGO, VESSELS, type CargoSnapshot, type CargoEvent, type CargoType } from './spec.js';

export type CargoPreset = 'quay' | 'bow' | 'top';
const angle = T.MathUtils.degToRad,
  clamp = T.MathUtils.clamp;

export function createCargoView(canvas: HTMLCanvasElement, initial: CargoSnapshot) {
  const attributes: WebGLContextAttributes = {
    alpha: false,
    antialias: true,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
  };
  const context = canvas.getContext('webgl2', attributes);
  if (!context) throw Error('WebGL 2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context, ...attributes }),
    scene = new T.Scene();
  const ext = context.getExtension('WEBGL_debug_renderer_info');
  const software =
    !!ext &&
    /swiftshader|software|llvmpipe|softpipe/i.test(
      String(context.getParameter(ext.UNMASKED_RENDERER_WEBGL)),
    );
  const maxDpr = Math.min(window.devicePixelRatio || 1, software ? 1 : 1.65);
  let dpr = maxDpr,
    disposed = false;
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.97;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const sun = new T.DirectionalLight('#fff0d3', 2.2);
  sun.position.set(14, 29, -18);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(software ? 1024 : 1536);
  Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 28, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.032;
  const fill = new T.HemisphereLight('#e3f5ff', '#527b81', 1.1);
  const rim = new T.DirectionalLight('#ffe4ba', 0.55);
  rim.position.set(-13, 10, 18);
  scene.add(sun, fill, rim);
  const seaOcclusion = new T.Mesh(
    new T.PlaneGeometry(38, 45).rotateX(-Math.PI / 2),
    new T.ShadowMaterial({ color: '#173e4a', opacity: 0.24, depthWrite: false }),
  );
  seaOcclusion.position.set(-0.5, 0.085, 0);
  seaOcclusion.receiveShadow = true;
  scene.add(seaOcclusion);
  const camera = new T.PerspectiveCamera(34, 1, 0.35, 250),
    ray = new T.Raycaster(),
    plane = new T.Plane();
  let dirty = true;
  let compact: ReturnType<typeof createCompactHarbor> | undefined;
  const env = createHarborEnvironment(scene, () => {
    dirty = true;
    if (compact) {
      compact.paint(scene);
      compact.invalidate();
    }
  });
  let models = createCargoModels(),
    vessel = createBalanceVessel(initial.vessel);
  const ship = VESSELS[initial.vessel];
  const crane = createCargoCrane({
    railZMin: -QUAY_END + 0.29,
    railZMax: QUAY_END - 0.29,
    shipHalfWidth: ship.width * 0.5,
    railY: QUAY_Y,
    landwardRailX: LANDWARD_RAIL_X,
    seawardRailX: SEAWARD_RAIL_X,
    beamY: 24,
  });
  scene.add(vessel.group, crane.group);
  const floating = new Map<number, T.Group>();
  let suspended: T.Group | undefined, carried: CargoType | undefined;
  const up = new T.Vector3(0, 1, 0),
    surfaceNormal = new T.Vector3(),
    spin = new T.Quaternion(),
    center = new T.Vector3(),
    guideCenter = new T.Vector3(),
    hook = new T.Vector3(),
    release = new T.Vector3();
  let oldPhase = initial.phase,
    lastCargo = initial.current,
    releaseClock = -10,
    firstPose = true;
  let width = 0,
    height = 0,
    ratio = 1,
    yaw = angle(111),
    tilt = angle(22),
    zoom = 1,
    targetYaw = yaw,
    targetTilt = tilt,
    targetZoom = 1;
  let preset: CargoPreset | 'free' = 'quay',
    framing: CargoPreset = 'quay',
    lastScene = initial;
  const focus = new T.Vector3(),
    purpose = new T.Vector3();
  const bowEnd = -ship.length / 2 - Math.min(4.75, ship.width * 0.45),
    sternEnd = ship.length / 2 + ship.sternDepth;
  const bounds: T.Vector3[] = [];
  for (const side of [-1, 1]) {
    bounds.push(
      new T.Vector3(side * ship.width * 0.51, -0.2, -ship.length / 2),
      new T.Vector3(side * ship.width * 0.45, ship.deckY, sternEnd),
      new T.Vector3(side * ship.width * 0.51, -0.2, ship.length / 2),
    );
    bounds.push(new T.Vector3(side * ship.width * 0.46, ship.deckY + 4.2, sternEnd - 1));
  }
  bounds.push(new T.Vector3(0, 0.3, bowEnd), new T.Vector3(0, ship.deckY + 2.6, bowEnd + 1.3));
  const gantryBounds = [
    new T.Vector3(-16.8, 24.7, 0),
    new T.Vector3(-9.2, 26.4, 0),
    new T.Vector3(ship.width / 2 + 1.36, 24.8, 0),
  ];
  const viewPoints = [...bounds, ...gantryBounds];
  let shiftX = 0,
    shiftY = 0,
    fit = 50;
  function compose(s: CargoSnapshot, dt: number, immediate: boolean) {
    const sinY = Math.sin(yaw),
      cosY = Math.cos(yaw),
      sinT = Math.sin(tilt),
      cosT = Math.cos(tilt),
      tan = Math.tan(angle(24));
    for (const p of gantryBounds) p.z = s.guide.aim.z;
    let minX = 0,
      maxX = 0,
      minY = 0,
      maxY = 0;
    const extents = (distance: number) => {
      minX = minY = Infinity;
      maxX = maxY = -Infinity;
      for (const p of viewPoints) {
        const x = p.x - focus.x,
          y = p.y - focus.y,
          z = p.z - focus.z;
        const along = x * sinY + z * cosY,
          depth = distance - (along * cosT + y * sinT);
        const px = (x * cosY - z * sinY) / (depth * tan * ratio),
          py = (y * cosT - along * sinT) / (depth * tan);
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
      }
    };
    let near = 20,
      far = 120;
    for (let i = 0; i < 13; i++) {
      const d = (far + near) * 0.5;
      extents(d);
      if (maxX - minX > 1.86 || maxY - minY > 1.83) near = d;
      else far = d;
    }
    extents(far);
    const eased = immediate ? 1 : 1 - Math.exp(-dt * 6.5);
    fit += (far - fit) * eased;
    shiftX += ((minX + maxX) * 0.5 - shiftX) * eased;
    shiftY += ((minY + maxY) * 0.5 - shiftY) * eased;
  }
  let lastRender = -100,
    lastShadow = -100,
    slowFrames = 0,
    fastFrames = 0,
    renderAge = 0,
    frameAverage = 1 / 60;
  let gpuFence: WebGLSync | null = null,
    gpuStart = 0;
  function presetCamera(next: CargoPreset) {
    preset = next;
    framing = next;
    const nextYaw = next === 'quay' ? angle(111) : next === 'bow' ? Math.PI : 0;
    targetYaw += Math.atan2(Math.sin(nextYaw - targetYaw), Math.cos(nextYaw - targetYaw));
    targetTilt = next === 'quay' ? angle(22) : next === 'bow' ? angle(11) : angle(89.97);
    targetZoom = 1;
    dirty = true;
  }
  function placeCamera(dt: number, reduced: boolean, s: CargoSnapshot) {
    const ease = firstPose || reduced ? 1 : 1 - Math.exp(-dt * 13);
    yaw += (targetYaw - yaw) * ease;
    tilt += (targetTilt - tilt) * ease;
    zoom += (targetZoom - zoom) * ease;
    const top = tilt > 1.32,
      bow = preset === 'bow';
    const cargoTop = s.cargo.reduce(
      (highest, c) => Math.max(highest, c.position.y + CARGO[c.type].height * 0.5),
      ship.deckY,
    );
    const elevated = Math.max(0, cargoTop - 5) * 0.46;
    purpose.set(
      top ? -0.3 : bow ? 0 : -1.75,
      top ? ship.deckY : bow ? 4.0 + elevated : 4.9 + elevated,
      top ? -0.35 : bow ? 1.0 : 0,
    );
    focus.lerp(purpose, firstPose || reduced ? 1 : 1 - Math.exp(-dt * 7));
    const shipSpan = ship.length + Math.min(4.75, ship.width * 0.45) + ship.sternDepth;
    const availableWidth = top
      ? ship.width + 10
      : bow
        ? ship.width + 12
        : shipSpan * 0.83 + ship.width * 0.48 + 5.0;
    const availableHeight = top ? shipSpan + 3 : bow ? 20 + elevated : 21.8 + elevated;
    const framed = framing === 'quay';
    camera.fov = framed ? 48 : 34;
    if (framed) compose(s, dt, firstPose || reduced);
    const distance =
      (framed ? fit : Math.max(availableWidth / ratio, availableHeight) / (2 * Math.tan(angle(17)))) /
      zoom;
    camera.updateProjectionMatrix();
    if (framed) {
      camera.projectionMatrix.elements[8] = shiftX;
      camera.projectionMatrix.elements[9] = shiftY;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    const horizontal = Math.cos(tilt) * distance;
    camera.position.set(
      focus.x + Math.sin(yaw) * horizontal,
      focus.y + Math.sin(tilt) * distance,
      focus.z + Math.cos(yaw) * horizontal,
    );
    camera.up.set(-Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), -Math.cos(yaw) * Math.sin(tilt));
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    ratio = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = ratio;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  let overloaded = 0;
  function useCompactModels() {
    suspended?.removeFromParent();
    suspended = undefined;
    carried = undefined;
    floating.forEach((mesh) => mesh.removeFromParent());
    floating.clear();
    vessel.dispose();
    models.dispose();
    models = createCargoModels(true);
    vessel = createBalanceVessel(initial.vessel, true);
    scene.add(vessel.group);
    renderer.shadowMap.enabled = false;
    seaOcclusion.visible = false;
    env.simplify();
    const structures = [
      'Crane runway with inlaid steel rails',
      'STS crane portal and suspended truss boom',
      'Trolley drive and suspended operator cab',
    ];
    const scenery = [
      ...env.scenery,
      ...structures.flatMap((name) => crane.group.getObjectByName(name) ?? []),
    ];
    compact = createCompactHarbor(renderer, scene, scenery);
    compact.paint(scene);
    dpr = Math.min(dpr, 0.72);
    renderer.setPixelRatio(dpr);
    dirty = true;
    canvas.dataset.quality = 'compact';
  }
  function draw(
    s: CargoSnapshot,
    events: readonly CargoEvent[],
    time: number,
    dt: number,
    reduced: boolean,
  ) {
    lastScene = s;
    for (const event of events) {
      if (event.kind === 'splash' && event.position) {
        env.splash(event.position, time, reduced);
        dirty = true;
      }
      if (event.kind === 'drop') {
        lastCargo = carried ?? initial.current;
        release.copy(hook);
        if (event.position)
          release.set(
            event.position.x,
            event.position.y + CARGO[lastCargo].height / 2,
            event.position.z,
          );
        releaseClock = time;
        dirty = true;
      }
    }
    const changed = s.phase !== oldPhase;
    oldPhase = s.phase;
    if (!width || !height) return;
    // Permit one outstanding GPU frame. A busy software compositor may queue dozens of
    // expensive frames while RAF itself still reports 60 Hz; polling never blocks input or simulation.
    const completedDraw = gpuFence !== null;
    let sample = dt;
    if (gpuFence) {
      const status = context!.clientWaitSync(gpuFence, 0, 0);
      if (status === context!.TIMEOUT_EXPIRED) return;
      context!.deleteSync(gpuFence);
      gpuFence = null;
      sample = Math.max(dt, (performance.now() - gpuStart) / 1000);
    }
    // A full-quality game starts on every device. Switch only after several completed GPU
    // frames exceed a playable budget, and only once to avoid repeated shader/model rebuilds.
    if (!compact && !firstPose && completedDraw) {
      overloaded = sample > 0.055 ? overloaded + 1 : Math.max(0, overloaded - 1);
      if (overloaded > 5) useCompactModels();
    }
    const cameraMoving =
      Math.abs(targetYaw - yaw) + Math.abs(targetTilt - tilt) + Math.abs(targetZoom - zoom) > 0.0005;
    const still = reduced && s.phase === 'aiming' && !cameraMoving;
    frameAverage += 0.07 * (Math.min(0.15, sample) - frameAverage);
    const minimum = still ? 0.09 : 0;
    if (!dirty && !changed && !events.length && time - lastRender < minimum) return;
    const renderDelta = Math.min(0.12, Math.max(0.001, time - lastRender));
    lastRender = time;
    // Memory-constrained mobile GPUs and software GL get a lower drawing buffer. Physics continues on its own clock.
    if (!firstPose && sample > 0.03) {
      slowFrames++;
      fastFrames = 0;
    } else if (sample > 0 && sample < 0.022) {
      fastFrames++;
      slowFrames = Math.max(0, slowFrames - 1);
    }
    if (slowFrames > 13 && dpr > 0.61) {
      dpr = Math.max(0.6, dpr * 0.84);
      renderer.setPixelRatio(dpr);
      slowFrames = 0;
    } else if (fastFrames > 240 && dpr < (compact ? Math.min(1, maxDpr) : maxDpr)) {
      dpr = Math.min(maxDpr, dpr + 0.12);
      renderer.setPixelRatio(dpr);
      fastFrames = 0;
    }
    vessel.group.position.copy(s.ship.position);
    vessel.group.quaternion.copy(s.ship.quaternion);
    vessel.group.updateMatrixWorld(true);
    vessel.update(time, reduced, clamp(s.weather.windKnots / 45, 0, 1));
    const living = new Set<number>();
    for (const c of s.cargo) {
      living.add(c.id);
      let model = floating.get(c.id);
      if (!model) {
        model = models.make(c.type);
        scene.add(model);
        compact?.paint(model);
        floating.set(c.id, model);
      }
      model.position.copy(c.position);
      model.quaternion.copy(c.quaternion);
    }
    for (const [id, model] of floating)
      if (!living.has(id)) {
        model.removeFromParent();
        floating.delete(id);
      }
    const aiming = s.phase === 'aiming',
      cargoType = aiming ? s.current : lastCargo,
      dimensions = CARGO[cargoType];
    if (aiming && carried !== cargoType) {
      suspended?.removeFromParent();
      suspended = models.make(cargoType);
      compact?.paint(suspended);
      suspended.position.set(0, -dimensions.height / 2, 0);
      crane.cargoAnchor.add(suspended);
      carried = cargoType;
    }
    if (suspended) suspended.visible = aiming;
    const { aim, surfaceY, releaseY, risk, legal } = s.guide;
    guideCenter.set(aim.x, surfaceY, aim.z);
    hook.set(aim.x, releaseY + dimensions.height / 2, aim.z);
    if (!aiming && releaseClock > 0) {
      const lift = clamp((time - releaseClock - 0.25) / 0.83, 0, 1);
      hook.copy(release);
      hook.y += 2.45 * lift * (2 - lift);
    }
    // A stacking target follows the actual upper face of its supporting box; a deck target follows the vessel.
    spin.copy(s.ship.quaternion);
    if (aiming && surfaceY > ship.deckY + 0.6) {
      let nearest = 0.55;
      for (const c of s.cargo) {
        const spec = CARGO[c.type],
          error = Math.abs(c.position.y + spec.height * 0.5 - surfaceY);
        if (
          error < nearest &&
          Math.hypot(c.position.x - aim.x, c.position.z - aim.z) <
            Math.hypot(spec.width, spec.length) * 0.59
        ) {
          spin.copy(c.quaternion);
          nearest = error;
        }
      }
    }
    // A rotated supporting box sets the inclination of the landing plane, never the new load’s yaw.
    surfaceNormal.copy(up).applyQuaternion(spin);
    spin.setFromUnitVectors(up, surfaceNormal);
    crane.update({
      target: hook,
      time,
      delta: renderDelta,
      reducedMotion: reduced,
      stage: aiming ? 'carrying' : time - releaseClock < 0.35 ? 'released' : 'raising',
      cargo: { ...dimensions, rotation: aim.rotated ? Math.PI / 2 : 0 },
      guide: aiming
        ? {
            center: guideCenter,
            width: dimensions.width,
            length: dimensions.length,
            rotation: aim.rotated ? Math.PI / 2 : 0,
            orientation: spin,
            status: legal
              ? risk === 'balanced'
                ? 'safe'
                : risk === 'tilting'
                  ? 'warning'
                  : 'invalid'
              : 'invalid',
          }
        : undefined,
    });
    env.update(time, s.weather, reduced);
    placeCamera(renderDelta, reduced, s);
    const shadowInterval = frameAverage > 0.037 ? 0.22 : frameAverage > 0.024 ? 0.11 : 0.055;
    if (dirty || time - lastShadow > shadowInterval) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = time;
    }
    if (compact) {
      compact.deck(vessel.group.children[0] as T.Mesh, floating, s.phase === 'aiming');
      compact.render(camera);
    } else renderer.render(scene, camera);
    gpuStart = performance.now();
    gpuFence = context!.fenceSync(context!.SYNC_GPU_COMMANDS_COMPLETE, 0);
    context!.flush();
    dirty = false;
    firstPose = false;
    renderAge++;
    if (renderAge % 8 === 1) {
      canvas.dataset.frames = String(renderAge);
      canvas.dataset.drawCalls = String(renderer.info.render.calls);
      canvas.dataset.pixelRatio = dpr.toFixed(2);
    }
  }
  const hit = new T.Vector3(),
    normal = new T.Vector3(),
    local = new T.Vector3(),
    inverse = new T.Quaternion(),
    support = new T.Vector3();
  function pick(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || !renderAge) return null;
    ray.setFromCamera(
      new T.Vector2(
        (2 * (clientX - rect.left)) / rect.width - 1,
        1 - (2 * (clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    let closest = Infinity,
      best: { x: number; z: number } | null = null;
    function face(pos: T.Vector3, rot: T.Quaternion, topY: number, w: number, l: number) {
      normal.set(0, 1, 0).applyQuaternion(rot);
      support.set(0, topY, 0).applyQuaternion(rot).add(pos);
      plane.setFromNormalAndCoplanarPoint(normal, support);
      if (!ray.ray.intersectPlane(plane, hit)) return;
      inverse.copy(rot).invert();
      local.copy(hit).sub(pos).applyQuaternion(inverse);
      if (Math.abs(local.x) > w / 2 || Math.abs(local.z) > l / 2) return;
      const distance = hit.distanceToSquared(ray.ray.origin);
      if (distance < closest) {
        closest = distance;
        best = { x: hit.x, z: hit.z };
      }
    }
    face(
      vessel.group.position,
      vessel.group.quaternion,
      ship.deckY,
      ship.width + 0.7,
      ship.length + 0.55,
    );
    for (const c of lastScene.cargo) {
      const obj = floating.get(c.id);
      if (obj) {
        const size = CARGO[c.type];
        face(obj.position, obj.quaternion, size.height / 2, size.width, size.length);
      }
    }
    return best;
  }
  return {
    draw,
    pick,
    preset: presetCamera,
    getPreset: () => preset,
    orbit(dx: number, dy: number) {
      preset = 'free';
      targetYaw -= dx * 0.008;
      targetTilt = clamp(targetTilt + dy * 0.006, angle(7), angle(89.97));
      dirty = true;
    },
    zoom(factor: number) {
      targetZoom = clamp(targetZoom * factor, 0.66, 2.05);
      dirty = true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (gpuFence) context!.deleteSync(gpuFence);
      observer.disconnect();
      floating.clear();
      compact?.dispose();
      suspended?.removeFromParent();
      crane.dispose();
      vessel.dispose();
      models.dispose();
      env.dispose();
      seaOcclusion.geometry.dispose();
      seaOcclusion.material.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      scene.clear();
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
