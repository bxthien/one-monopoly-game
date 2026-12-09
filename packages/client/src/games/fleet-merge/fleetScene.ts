import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ModelKit, tablet, disposeTree } from '../harbor-race/scene/modelKit.js';
import { makeOcean } from '../harbor-race/scene/ocean.js';
import { fleetCatalog, tierPaint } from './fleetModels.js';
import { BUOY, type Playback, type Direction } from './engine.js';

const pitch = 1.72,
  homeAngle = 0.18,
  homeTilt = 0.53;
const pos = (i: number) => [((i % 4) - 1.5) * pitch, (Math.floor(i / 4) - 1.5) * pitch] as const;
type Piece = { value: number; root: T.Group; model: T.Group; from: number; to: number };
export type CameraAction = 'left' | 'right' | 'in' | 'out' | 'reset';
export function fleetScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color('#b8ded5');
  scene.fog = new T.FogExp2('#c6e4dd', 0.025);
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 100);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.enableDamping = false;
  orbit.minPolarAngle = 0.06;
  orbit.maxPolarAngle = 1.05;
  orbit.minDistance = 8;
  orbit.maxDistance = 26;
  orbit.enableZoom = true;
  orbit.enableRotate = true;
  orbit.mouseButtons.LEFT = null;
  orbit.mouseButtons.RIGHT = T.MOUSE.ROTATE;
  orbit.touches.ONE = null;
  orbit.touches.TWO = T.TOUCH.DOLLY_ROTATE;
  orbit.target.set(0, 0.06, 0);
  const world = new T.Group();
  scene.add(world, new T.HemisphereLight(0xfff9e0, 0x7ba6a5, 2));
  const sun = new T.DirectionalLight(0xffedc5, 2.7);
  sun.position.set(-5, 12, 7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 32 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.017;
  scene.add(sun);
  const ocean = makeOcean();
  ocean.mesh.geometry.scale(4, 1, 4);
  world.add(ocean.mesh);
  const kit = new ModelKit(),
    stone = '#c7bca4',
    rail = '#e6b54c',
    ink = '#315761',
    tar = '#344649';
  for (const side of [-1, 1]) {
    kit.box([0, -0.03, side * 3.67], [7.82, 0.47, 0.43], stone);
    kit.box([side * 3.67, -0.03, 0], [0.43, 0.47, 7], stone);
    for (let i = -3.55; i <= 3.56; i += 0.34) {
      kit.box([i, 0.217, side * 3.49], [0.23, 0.018, 0.076], rail);
      kit.box([side * 3.49, 0.217, i], [0.076, 0.018, 0.23], rail);
    }
    for (let i = -3; i <= 3; i += 1.5) {
      kit.cylinder([i, 0.28, side * 3.72], 0.095, 0.07, 0.17, tar);
      kit.cylinder([side * 3.72, 0.28, i], 0.095, 0.07, 0.17, tar);
      kit.add(new T.TorusGeometry(0.13, 0.043, 6, 12), tar, [i, 0.012, side * 3.43]);
    }
    for (const offset of [-0.15, 0.15])
      kit.rod([2.2 + offset, -0.16, side * 3.4], [2.2 + offset, 0.31, side * 3.4], 0.029, rail);
    for (let h = -0.12; h < 0.3; h += 0.12) kit.box([2.2, h, side * 3.4], [0.33, 0.03, 0.03], rail);
  }
  const inlays = new ModelKit();
  for (let i = 0; i < 16; i++) {
    const [x, z] = pos(i);
    inlays.add(tablet(1.56, 1.56, 0.022, 0.14, 0.012), '#b4ead7', [x, 0.015, z]);
    for (const side of [-1, 1]) {
      kit.box([x + side * 0.62, 0.056, z - 0.65], [0.16, 0.012, 0.025], '#b8e1cb');
      kit.box([x + side * 0.68, 0.056, z - 0.595], [0.025, 0.012, 0.13], '#b8e1cb');
    }
  }
  const glass = inlays.mesh('Shallow berth waters');
  glass.material.transparent = true;
  glass.material.opacity = 0.24;
  glass.material.depthWrite = false;
  glass.castShadow = false;
  world.add(glass);
  for (let line = 0; line <= 4; line++) {
    const a = (line - 2) * pitch;
    for (let j = 0; j < 24; j++) {
      const b = ((j - 11.5) * pitch) / 6;
      kit.box([a, 0.072, b], [0.022, 0.018, 0.18], '#d2e8c9');
      kit.box([b, 0.072, a], [0.18, 0.018, 0.022], '#d2e8c9');
    }
  }
  // A supply pier and four timber fingers run alongside the western seawall.
  kit.box([-4.84, -0.035, 0.4], [1, 0.2, 4.3], '#857e6b');
  for (let j = 0; j < 32; j++)
    kit.box([-4.84, 0.087, -1.66 + j * 0.132], [1.01, 0.035, 0.12], j % 4 ? '#c8ad83' : '#dac499');
  for (const z of [-1.5, -0.35, 0.8, 2.05]) {
    kit.box([-5.7, 0.015, z], [0.9, 0.14, 0.19], '#978166');
    for (const x of [-6.12, -5.33]) kit.cylinder([x, 0.1, z], 0.06, 0.065, 0.35, tar);
  }
  for (const z of [-1.2, -0.68, -0.16]) {
    kit.box([-4.8, 0.25, z], [0.72, 0.28, 0.38], '#528b8c');
    for (let j = 0; j < 6; j++)
      kit.box([-5.09 + j * 0.115, 0.4, z], [0.035, 0.025, 0.37], '#649e99');
  }
  // Mooring fixtures and expansion joints break up the long cast-concrete frame.
  for (const side of [-1, 1])
    for (let j = -3; j <= 3; j++) {
      kit.box([j, 0.216, side * 3.68], [0.013, 0.009, 0.32], '#9c9e8a');
      kit.box([side * 3.68, 0.216, j], [0.32, 0.009, 0.013], '#9c9e8a');
      kit.add(new T.TorusGeometry(0.112, 0.043, 7, 14).rotateY(Math.PI / 2), tar, [
        side * 3.44,
        0.02,
        j + 0.2,
      ]);
    }
  // Breakwater lamp, lens gallery and racks of cargo on the outlying quay.
  const lx = -4.18,
    lz = -3.48;
  kit.cylinder([lx, -0.04, lz], 0.67, 0.81, 0.45, '#a3a492');
  for (let i = 0; i < 5; i++)
    kit.cylinder(
      [lx, 0.31 + i * 0.24, lz],
      0.255 - i * 0.017,
      0.28 - i * 0.017,
      0.25,
      i % 2 ? '#c55f45' : '#f8e5bd',
    );
  kit.cylinder([lx, 1.47, lz], 0.29, 0.3, 0.09, ink);
  kit.cylinder([lx, 1.62, lz], 0.16, 0.17, 0.23, '#ffd066');
  kit.cylinder([lx, 1.8, lz], 0.035, 0.27, 0.16, ink);
  kit.box([2.7, 0.02, -4.04], [2.28, 0.28, 0.57], '#aa987c');
  for (let i = 0; i < 5; i++)
    kit.box(
      [1.82 + i * 0.39, 0.26, -4.05],
      [0.35, 0.22, 0.46],
      ['#cd755d', '#518b89', '#ceab60'][i % 3],
    );
  const pier = kit.mesh('Numbered harbor basin');
  world.add(pier);
  const grain = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const n = Math.sin(i * 94.73) * 459.13;
    const tone = 212 + Math.round((n - Math.floor(n)) * 42);
    grain.set([tone, tone, tone, 255], i * 4);
  }
  const texture = new T.DataTexture(grain, 64, 64);
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const uv = new Float32Array(pier.geometry.attributes.position.count * 2),
    vertex = pier.geometry.attributes.position;
  for (let i = 0; i < vertex.count; i++) {
    uv[i * 2] = vertex.getX(i) * 0.76;
    uv[i * 2 + 1] = (vertex.getZ(i) + vertex.getY(i)) * 0.76;
  }
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  pier.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
  pier.material.map = texture;
  const craneKit = new ModelKit();
  craneKit.box([0, 0.1, 0], [0.43, 0.2, 0.43], ink);
  craneKit.box([0, 0.72, 0], [0.15, 1.18, 0.15], rail);
  craneKit.box([0.35, 1.35, 0], [1.14, 0.13, 0.19], rail);
  craneKit.rod([0, 1.67, 0], [0.84, 1.39, 0], 0.032, tar);
  craneKit.rod([0, 1.67, 0], [0, 1.28, 0], 0.05, rail);
  craneKit.rod([0.83, 1.33, 0], [0.83, 0.89, 0], 0.014, tar);
  craneKit.box([0.83, 0.86, 0], [0.24, 0.07, 0.13], rail);
  craneKit.box([0.08, 1.12, 0.12], [0.25, 0.25, 0.23], '#276577');
  const crane = craneKit.mesh('Salvage crane');
  crane.position.set(3.66, 0.2, 2.7);
  crane.rotation.y = Math.PI;
  world.add(crane);
  const birds = new T.Group();
  world.add(birds);
  for (let i = 0; i < 3; i++) {
    const b = new ModelKit();
    b.rod([-0.23, 0.07, 0], [0, 0, 0], 0.025, '#fff8de');
    b.rod([0, 0, 0], [0.2, 0.1, 0.025], 0.027, '#fff8de');
    const bird = b.mesh('Harbor gull');
    bird.position.set(i * 0.55, 1.8 + i * 0.15, -4.7 + i * 0.17);
    birds.add(bird);
  }
  // Very soft cloud shadows drift offshore, leaving the playable berths unobstructed.
  const cloudMat = new T.MeshBasicMaterial({
    color: '#f5f8e9',
    transparent: true,
    opacity: 0.29,
    depthWrite: false,
  });
  const clouds = new T.Group();
  world.add(clouds);
  for (let i = 0; i < 7; i++) {
    const cloud = new T.Mesh(new T.SphereGeometry(1, 12, 7), cloudMat);
    cloud.scale.set(0.75, 0.19, 0.39);
    cloud.position.set(-7 + (i % 4) * 0.67, 1.1, -5 - Math.floor(i / 4) * 0.38);
    clouds.add(cloud);
  }
  const catalogs = fleetCatalog();
  const docked = catalogs.instance(32);
  docked.rotation.y = Math.PI / 2;
  docked.scale.setScalar(0.61);
  docked.position.set(-5.72, 0.075, 0.24);
  world.add(docked);
  const badges = new Map<string, T.SpriteMaterial>();
  function label(
    text: string,
    background: string,
    width: number,
    height: number,
    edge = '#fff4d5',
  ) {
    const key = text + background + edge;
    if (!badges.has(key)) {
      const sheet = document.createElement('canvas');
      sheet.width = 256;
      sheet.height = 92;
      const c = sheet.getContext('2d')!;
      c.fillStyle = background;
      c.beginPath();
      c.roundRect(4, 4, 248, 84, 28);
      c.fill();
      c.strokeStyle = edge;
      c.lineWidth = 8;
      c.stroke();
      c.fillStyle = '#fffcef';
      c.font = 'bold 70px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, 128, 48, 225);
      const map = new T.CanvasTexture(sheet);
      map.colorSpace = T.SRGBColorSpace;
      badges.set(key, new T.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
    }
    const sprite = new T.Sprite(badges.get(key));
    sprite.scale.set(width, height, 1);
    sprite.renderOrder = 4;
    return sprite;
  }
  let pieces: Piece[] = [],
    final: number[] = [],
    animation: Playback | null = null,
    started = -1,
    switched = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function clearPieces() {
    for (const p of pieces) {
      catalogs.release(p.value, p.model);
      p.root.removeFromParent();
    }
    pieces = [];
  }
  function piece(value: number, from: number, to: number) {
    const root = new T.Group(),
      model = catalogs.instance(value);
    model.rotation.y = 0.2;
    root.add(model);
    const caption = label(
      value === BUOY ? '✦' : String(value),
      value >= 1024 ? '#81345e' : '#133d46',
      0.85,
      0.37,
      tierPaint(value),
    );
    caption.position.set(0, 0.7, 0.4);
    root.add(caption);
    world.add(root);
    pieces.push({ value, root, model, from, to });
  }
  function stationary() {
    clearPieces();
    final.forEach((v, i) => {
      if (v) piece(v, i, i);
    });
    switched = true;
  }
  const effects = new T.Group();
  world.add(effects);
  const ringGeo = new T.RingGeometry(0.36, 0.39, 32).rotateX(-Math.PI / 2),
    dropGeo = new T.SphereGeometry(0.043, 5, 4);
  const foam = new T.MeshBasicMaterial({
    color: '#e3fff1',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const gold = new T.MeshBasicMaterial({
    color: '#ffdb68',
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const wakeGeo = new T.CircleGeometry(0.16, 12).rotateX(-Math.PI / 2);
  function sync(cells: number[], play: Playback | null) {
    final = cells;
    animation = reduced ? null : play;
    started = performance.now();
    effects.clear();
    clearPieces();
    switched = !animation;
    if (animation) {
      animation.travel.forEach((t) =>
        piece(t.value, play!.reverse ? t.to : t.from, play!.reverse ? t.from : t.to),
      );
      for (const t of animation.travel.filter((t) => t.from !== t.to)) {
        const w = new T.Mesh(wakeGeo, foam);
        w.userData.wake = t;
        effects.add(w);
      }
      for (const m of animation.merges) {
        const [x, z] = pos(m.at),
          burst = new T.Group();
        burst.position.set(x, 0.14, z);
        burst.userData.burst = true;
        const ring = new T.Mesh(ringGeo, gold);
        burst.add(ring);
        for (let j = 0; j < 7; j++) burst.add(new T.Mesh(dropGeo, foam));
        const popup = label('+' + m.points, '#936028', 0.83, 0.32);
        burst.add(popup);
        effects.add(burst);
      }
    } else stationary();
  }
  const highlight = new T.Mesh(new T.RingGeometry(0.58, 0.65, 36).rotateX(-Math.PI / 2), gold);
  world.add(highlight);
  highlight.visible = false;
  let frame = 0,
    w = 0,
    h = 0,
    autoDistance = 15,
    zoom = 1;
  function setCamera(yaw: number, tilt: number, rad: number) {
    camera.position.copy(orbit.target).add(new T.Vector3().setFromSphericalCoords(rad, tilt, yaw));
    orbit.update();
  }
  setCamera(homeAngle, homeTilt, autoDistance);
  function action(a: CameraAction) {
    if (a === 'reset') {
      zoom = 1;
      setCamera(homeAngle, homeTilt, autoDistance);
      return;
    }
    const step = a === 'left' ? -0.32 : a === 'right' ? 0.32 : 0;
    const radius = T.MathUtils.clamp(
      orbit.getDistance() * (a === 'in' ? 0.87 : a === 'out' ? 1.15 : 1),
      orbit.minDistance,
      orbit.maxDistance,
    );
    setCamera(orbit.getAzimuthalAngle() + step, orbit.getPolarAngle(), radius);
  }
  function render(ms: number) {
    frame = requestAnimationFrame(render);
    if (document.hidden) return;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      zoom = orbit.getDistance() / autoDistance;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      autoDistance = 14.9 * Math.max(1, 1.12 / camera.aspect);
      orbit.maxDistance = autoDistance * 1.65;
      setCamera(orbit.getAzimuthalAngle(), orbit.getPolarAngle(), autoDistance * zoom);
    }
    const age = ms - started,
      phase = T.MathUtils.clamp(age / 135, 0, 1),
      t = reduced ? 0 : ms / 1000;
    if (animation && phase === 1 && !switched) stationary();
    const eased = 1 - (1 - phase) ** 3;
    for (const p of pieces) {
      const [x, z] = pos(p.from),
        [tx, tz] = pos(p.to);
      p.root.position.set(
        x + (tx - x) * eased,
        0.085 + Math.sin(t * 1.8 + p.to) * 0.021,
        z + (tz - z) * eased,
      );
      p.model.rotation.z = Math.sin(t * 1.5 + p.to) * 0.014;
      let scale = 1;
      if (switched && animation && !animation.reverse) {
        if (p.to === animation.spawn) scale = 0.24 + 0.76 * Math.min(1, (age - 135) / 120);
        else if (animation.merges.some((m) => m.at === p.to))
          scale += 0.21 * Math.sin(Math.min(1, (age - 135) / 230) * Math.PI);
      }
      p.root.scale.setScalar(scale);
    }
    const splash = T.MathUtils.clamp((age - 115) / 500, 0, 1);
    for (const fx of effects.children) {
      const wake = fx.userData.wake;
      if (wake) {
        const [x, z] = pos(wake.from),
          [tx, tz] = pos(wake.to);
        fx.visible = phase < 1;
        fx.position.set(x + (tx - x) * eased * 0.8, 0.08, z + (tz - z) * eased * 0.8);
        fx.scale.set(tx === x ? 0.63 : 1.6, 1, tz === z ? 0.63 : 1.6);
      } else {
        fx.visible = splash > 0 && splash < 1 && !animation?.reverse;
        fx.children[0].scale.setScalar(1 + splash * 2);
        for (let j = 1; j <= 7; j++) {
          const a = (j * 2 * Math.PI) / 7;
          fx.children[j].position.set(
            Math.cos(a) * splash * 0.85,
            Math.sin(splash * Math.PI) * 0.48,
            Math.sin(a) * splash * 0.85,
          );
        }
        fx.children[8].position.set(0, 0.75 + splash * 0.65, 0);
      }
    }
    crane.rotation.y =
      Math.PI + (animation?.reverse && age < 650 ? 0.85 * Math.sin((age / 650) * Math.PI) : 0);
    highlight.rotation.y = t * 0.35;
    birds.position.x = Math.sin(t * 0.25) * 2.3;
    birds.rotation.y = 0.12 * Math.sin(t * 0.3);
    clouds.position.x = Math.sin(t * 0.06) * 1.4;
    docked.position.y = 0.075 + 0.025 * Math.sin(t);
    ocean.uniforms.seconds.value = t;
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(render);
  function cameraRelative(dir: Direction) {
    const order: Direction[] = ['up', 'right', 'down', 'left'];
    return order[
      (order.indexOf(dir) - Math.round(orbit.getAzimuthalAngle() / (Math.PI / 2)) + 8) % 4
    ];
  }
  return {
    sync,
    action,
    cameraRelative,
    orbitInput(enabled: boolean) {
      orbit.mouseButtons.LEFT = enabled ? T.MOUSE.ROTATE : null;
      orbit.touches.ONE = enabled ? T.TOUCH.ROTATE : null;
    },
    current(at: number) {
      highlight.visible = at >= 0;
      if (at >= 0) {
        const [x, z] = pos(at);
        highlight.position.set(x, 0.09, z);
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      orbit.dispose();
      clearPieces();
      catalogs.release(32, docked);
      catalogs.dispose();
      effects.clear();
      badges.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      ringGeo.dispose();
      dropGeo.dispose();
      wakeGeo.dispose();
      foam.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
