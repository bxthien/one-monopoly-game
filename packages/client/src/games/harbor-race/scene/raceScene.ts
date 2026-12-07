import * as THREE from 'three';
import type { RaceBoardProps } from '../boardTypes.js';
import { createHarborFleet } from './vessels.js';
import { createRaceHarbors } from './harbors.js';
import { createRaceRoute } from './route.js';
import { makeOcean } from './ocean.js';
import { disposeTree } from './modelKit.js';

export type CameraCommand = 'left' | 'right' | 'in' | 'out' | 'reset';
const HOME_YAW = (-13 * Math.PI) / 180,
  HOME_TILT = (54 * Math.PI) / 180;
const clamp = THREE.MathUtils.clamp;
const tangent = Math.tan((30 * Math.PI) / 360);

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const pixels = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const inset = Math.max(Math.abs(x - 63.5), Math.abs(y - 63.5)) / 63.5;
      const alpha = (1 - THREE.MathUtils.smoothstep(inset, 0.81, 0.998)) * 0.34,
        i = 4 * (x + 128 * y);
      pixels.data[i] = 42;
      pixels.data[i + 1] = 69;
      pixels.data[i + 2] = 65;
      pixels.data[i + 3] = Math.round(255 * alpha);
    }
  ctx.putImageData(pixels, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRaceScene(
  canvas: HTMLCanvasElement,
  getButton: (id: string) => HTMLButtonElement | undefined,
  onCamera: () => void,
) {
  const attributes: WebGLContextAttributes = {
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
    depth: true,
    stencil: false,
    premultipliedAlpha: true,
  };
  const context = canvas.getContext('webgl2', attributes);
  if (!context) throw new Error('WebGL 2 unavailable');
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...attributes });
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(30, 1, 0.25, 150);
  let disposed = false;
  try {
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const gl = renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info');
    const software =
      !!info &&
      /swiftshader|llvmpipe|softpipe|software/i.test(
        String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)),
      );
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, software ? 1.25 : 1.8));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const key = new THREE.DirectionalLight('#fff2d3', 2.02);
    key.position.set(-9, 18, -8);
    key.castShadow = true;
    key.shadow.mapSize.set(software ? 1024 : 1536, software ? 1024 : 1536);
    Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 3, far: 43 });
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.035;
    const rim = new THREE.DirectionalLight('#b3e9ef', 0.75);
    rim.position.set(10, 8, 10);
    scene.add(key, rim, new THREE.HemisphereLight('#fff9e4', '#739d9c', 1.55));
    const ocean = makeOcean(),
      harbors = createRaceHarbors(),
      route = createRaceRoute();
    scene.add(route, ocean.mesh, harbors.group);
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(19.5, 19.5).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, map: shadowTexture(), depthWrite: false }),
    );
    contact.position.set(0.25, -1.02, 0.37);
    scene.add(contact);
    const seaShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(15.41, 15.41).rotateX(-Math.PI / 2),
      new THREE.ShadowMaterial({ opacity: 0.23, color: '#23575a', depthWrite: false }),
    );
    seaShadow.position.y = -0.025;
    seaShadow.receiveShadow = true;
    scene.add(seaShadow);
    let props: RaceBoardProps | null = null,
      width = 1,
      height = 1,
      frame = 0,
      timer = 0,
      active = true,
      follow = true,
      reduced = false;
    let yaw = HOME_YAW,
      tilt = HOME_TILT,
      zoom = 1,
      desiredYaw = yaw,
      desiredTilt = tilt,
      desiredZoom = 1,
      lastTime = 0;
    const center = new THREE.Vector3(),
      to = new THREE.Vector3(),
      projected = new THREE.Vector3();
    let fleet: ReturnType<typeof createHarborFleet>;
    const request = () => {
      if (disposed || !active || document.hidden || frame) return;
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
      frame = requestAnimationFrame(draw);
    };
    fleet = createHarborFleet(scene, () => {
      renderer.shadowMap.needsUpdate = true;
      request();
    });
    let lastShadowUpdate = 0,
      animatedShadow = false;
    const selectRay = new THREE.Raycaster();
    const fitPoints: THREE.Vector3[] = [];
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        fitPoints.push(
          new THREE.Vector3(x * 8.19, -0.91, z * 8.19),
          new THREE.Vector3(x * 8.19, 0.19, z * 8.19),
          new THREE.Vector3(x * 7.0, 1.3, z * 7.0),
        );
      }
    const projectedBound = fitPoints.map(() => ({ forward: 0, right: 0, up: 0 }));
    let fitYaw = Infinity,
      fitTilt = Infinity,
      fitAspect = 0,
      homeDistance = 30,
      shiftX = 0,
      shiftY = 0;
    // Perspective makes the near rail wider than the far one. Fit and center the actual
    // projected silhouette, allowing the board to fill shorter or narrower tables equally.
    function fitFrame(aspect: number, sy: number, cy: number, st: number, ct: number) {
      if (yaw === fitYaw && tilt === fitTilt && aspect === fitAspect) return;
      fitYaw = yaw;
      fitTilt = tilt;
      fitAspect = aspect;
      fitPoints.forEach((p, i) => {
        const along = p.x * sy + p.z * cy,
          q = projectedBound[i];
        q.forward = along * ct + p.y * st;
        q.right = (p.x * cy - p.z * sy) / (tangent * aspect);
        q.up = (-along * st + p.y * ct) / tangent;
      });
      let low = 12,
        high = 135,
        minX = 0,
        maxX = 0,
        minY = 0,
        maxY = 0;
      const bounds = (distance: number) => {
        minX = minY = Infinity;
        maxX = maxY = -Infinity;
        for (const point of projectedBound) {
          const w = 1 / (distance - point.forward),
            x = point.right * w,
            y = point.up * w;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      };
      for (let i = 0; i < 18; i++) {
        const distance = (low + high) * 0.5;
        bounds(distance);
        if (maxX - minX > 1.88 || maxY - minY > 1.87) low = distance;
        else high = distance;
      }
      bounds(high);
      homeDistance = high;
      shiftX = (minX + maxX) / 2;
      shiftY = (minY + maxY) / 2;
    }
    function aim() {
      const sy = Math.sin(yaw),
        cy = Math.cos(yaw),
        st = Math.sin(tilt),
        ct = Math.cos(tilt),
        aspect = width / height;
      fitFrame(aspect, sy, cy, st, ct);
      const dist = homeDistance / zoom;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = shiftX;
      camera.projectionMatrix.elements[9] = shiftY;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.position.set(sy * ct * dist, st * dist, cy * ct * dist).add(center);
      camera.up.set(-sy * st, ct, -cy * st);
      camera.lookAt(center);
      camera.updateMatrixWorld();
    }
    function positionButtons() {
      if (!props) return;
      for (const id of props.selectableShipIds ?? []) {
        const button = getButton(id),
          point = fleet.boundsPoint(id);
        if (!button || !point) continue;
        projected.copy(point);
        projected.y += 0.2;
        projected.project(camera);
        button.style.left = `${((projected.x + 1) * 50).toFixed(2)}%`;
        button.style.top = `${((1 - projected.y) * 50).toFixed(2)}%`;
        button.hidden = Math.abs(projected.x) > 1.02 || Math.abs(projected.y) > 1.02;
      }
    }
    function draw(time: number) {
      frame = 0;
      if (disposed || !props || !active || document.hidden) return;
      const dt = Math.min(100, Math.max(1, time - lastTime));
      lastTime = time;
      const ease = reduced ? 1 : 1 - Math.exp(-dt / 72),
        won = props.state.phase === 'finished';
      yaw += (desiredYaw - yaw) * ease;
      tilt += (desiredTilt - tilt) * ease;
      zoom += (desiredZoom - zoom) * ease;
      fleet.update(time, reduced);
      to.set(0, 0, 0);
      const focus = follow ? fleet.focus() : null;
      if (focus && !won) {
        to.x = clamp(focus.x * 0.11, -0.65, 0.65);
        to.z = clamp(focus.z * 0.11, -0.65, 0.65);
      }
      if (won && follow && !reduced && lastWinAt > 0 && time - lastWinAt < 5200)
        desiredYaw += 0.000061 * dt;
      center.lerp(to, reduced ? 1 : 1 - Math.exp(-dt / 250));
      aim();
      harbors.update(time, reduced, props.state);
      ocean.uniforms.seconds.value = reduced ? 0 : time / 1000;
      ocean.uniforms.motion.value = reduced ? 0 : 1;
      positionButtons();
      const busy = fleet.busy();
      if ((busy && time - lastShadowUpdate > 140) || (animatedShadow && !busy)) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowUpdate = time;
      }
      animatedShadow = busy;
      renderer.render(scene, camera);
      canvas.dataset.playback = busy ? 'active' : 'idle';
      if (won && !reportedWin && !busy) {
        if (victoryStillFrom === 0) victoryStillFrom = time;
        if (reduced || restoredWin || time - victoryStillFrom > (props.fast ? 150 : 750)) {
          reportedWin = true;
          props.onVictoryReady?.();
        }
      }
      const moving =
        Math.abs(desiredYaw - yaw) + Math.abs(desiredTilt - tilt) + Math.abs(desiredZoom - zoom) >
          0.0005 || center.distanceToSquared(to) > 0.0001;
      if (moving && !reduced) {
        request();
        return;
      }
      if (!reduced || busy) {
        const fps = busy ? (software ? 22 : 40) : software ? 6 : 16;
        timer = window.setTimeout(
          () => {
            timer = 0;
            request();
          },
          Math.max(2, 1000 / fps - 6),
        );
      }
    }
    let lastWinAt = 0,
      victoryStillFrom = 0,
      reportedWin = false,
      restoredWin = false;
    const resolveUnseenVictory = () => {
      if (!reportedWin && props?.state.phase === 'finished' && (!active || document.hidden)) {
        reportedWin = true;
        props.onVictoryReady?.();
      }
    };
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (w > 1 && h > 1 && (w !== width || h !== height)) {
        width = w;
        height = h;
        renderer.setSize(w, h, false);
        aim();
      }
      request();
    };
    const measures = new ResizeObserver(resize);
    measures.observe(canvas);
    const observer = new IntersectionObserver((entries) => {
      active = entries[0]?.isIntersecting ?? true;
      if (active) request();
      else resolveUnseenVictory();
    });
    observer.observe(canvas);
    const visibility = () => {
      if (!document.hidden) request();
      else resolveUnseenVictory();
    };
    document.addEventListener('visibilitychange', visibility);
    resize();
    return {
      sync(next: RaceBoardProps) {
        if (next.state.phase === 'finished' && props?.state.phase !== 'finished') {
          lastWinAt = performance.now();
          restoredWin = props === null;
        }
        if (next.state.phase !== 'finished') {
          reportedWin = false;
          victoryStillFrom = 0;
          restoredWin = false;
        }
        if (props?.state.revision !== next.state.revision) renderer.shadowMap.needsUpdate = true;
        props = next;
        resolveUnseenVictory();
        reduced = next.reducedMotion ?? false;
        follow = next.follow ?? true;
        fleet.sync(next.state, next.selectedShipId, next.selectableShipIds ?? [], {
          fast: next.fast,
          muted: !next.soundEnabled,
        });
        if (reduced) {
          yaw = desiredYaw;
          tilt = desiredTilt;
          zoom = desiredZoom;
        }
        request();
      },
      command(command: CameraCommand) {
        if (command === 'reset') {
          desiredYaw += Math.atan2(Math.sin(HOME_YAW - desiredYaw), Math.cos(HOME_YAW - desiredYaw));
          desiredTilt = HOME_TILT;
          desiredZoom = 1;
        }
        if (command === 'right' || command === 'left')
          desiredYaw += ((command === 'right' ? 1 : -1) * Math.PI) / 4;
        if (command === 'in' || command === 'out')
          desiredZoom = clamp(desiredZoom * (command === 'in' ? 1.22 : 1 / 1.22), 0.73, 2.15);
        onCamera();
        request();
      },
      orbit(dx: number, dy: number) {
        desiredYaw -= dx * 0.009;
        desiredTilt = clamp(desiredTilt + dy * 0.005, 0.53, Math.PI / 2 - 0.01);
        request();
      },
      magnify(ratio: number) {
        desiredZoom = clamp(desiredZoom * ratio, 0.73, 2.15);
        request();
      },
      pick(x: number, y: number) {
        if (!props) return null;
        const rect = canvas.getBoundingClientRect(),
          px = (x - rect.left) / rect.width,
          py = (y - rect.top) / rect.height;
        selectRay.setFromCamera(new THREE.Vector2(px * 2 - 1, 1 - py * 2), camera);
        const ship = fleet.pick(selectRay);
        if (ship && (props.selectableShipIds ?? []).includes(ship)) return ship;
        let nearest: string | null = null,
          best = width < 470 ? 20 : 15;
        for (const id of props.selectableShipIds ?? []) {
          const p = fleet.boundsPoint(id);
          if (!p) continue;
          projected.copy(p).project(camera);
          const dist = Math.hypot(
            ((projected.x + 1) / 2 - px) * rect.width,
            ((1 - projected.y) / 2 - py) * rect.height,
          );
          if (dist < best) {
            nearest = id;
            best = dist;
          }
        }
        return nearest;
      },
      dispose() {
        disposed = true;
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        measures.disconnect();
        observer.disconnect();
        document.removeEventListener('visibilitychange', visibility);
        fleet.dispose();
        disposeTree(scene);
        renderer.dispose();
        if (!context.isContextLost()) renderer.forceContextLoss();
      },
    };
  } catch (error) {
    disposed = true;
    disposeTree(scene);
    renderer.dispose();
    throw error;
  }
}
