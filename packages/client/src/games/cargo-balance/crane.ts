import * as THREE from 'three';
import { ModelKit } from '../harbor-race/scene/modelKit.js';

export interface CargoCraneOptions {
  railZMin: number;
  railZMax: number;
  shipHalfWidth: number;
  railY?: number;
  seawardRailX?: number;
  landwardRailX?: number;
  beamY?: number;
}

export interface CargoCraneFrame {
  /** World position of the spreader's underside, at the top of a carried container. */
  target: THREE.Vector3;
  time: number;
  delta: number;
  reducedMotion: boolean;
  stage: 'idle' | 'carrying' | 'lowering' | 'released' | 'raising';
  cargo: { width: number; length: number; height: number; rotation: number };
  guide?: {
    center: THREE.Vector3;
    width: number;
    length: number;
    rotation: number;
    orientation?: THREE.Quaternion;
    status: 'safe' | 'warning' | 'invalid';
  };
}

const yellow = '#efb62d',
  sunlight = '#ffd257',
  ochre = '#c28a22',
  dark = '#323943';
const steel = '#62717b',
  silver = '#a2acb1',
  graphite = '#373d41';
const portalPaint = '#86a0a5',
  portalEdge = '#cdd9d7',
  portalBrace = '#6a8790';
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;
const guideColors = { safe: '#3df8b0', warning: '#ffbf48', invalid: '#ff5258' };
const up = new THREE.Vector3(0, 1, 0);
const { clamp, damp } = THREE.MathUtils;
type Point = [number, number, number];

function brace(
  kit: ModelKit,
  a: Point,
  b: Point,
  width: number,
  depth: number,
  tint: string,
) {
  const from = new THREE.Vector3(...a),
    to = new THREE.Vector3(...b),
    along = to.clone().sub(from);
  const shape = new THREE.BoxGeometry(width, along.length(), depth);
  shape.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(up, along.normalize()),
  );
  kit.add(shape, tint, from.add(to).multiplyScalar(0.5).toArray());
}

function runway(land: number, sea: number, y: number, z0: number, z1: number) {
  const kit = new ModelKit(),
    length = z1 - z0,
    middle = (z0 + z1) / 2;
  for (const x of [land, sea]) {
    kit.box([x, y - 0.023, middle], [0.31, 0.058, length], '#7f8483');
    kit.box([x, y + 0.022, middle], [0.1, 0.056, length], dark);
    kit.box([x, y + 0.055, middle], [0.073, 0.024, length], silver);
    for (let z = z0 + 0.4; z < z1; z += 0.66) {
      kit.box([x, y + 0.009, z], [0.33, 0.036, 0.12], graphite);
      for (const side of [-1, 1])
        kit.cylinder(
          [x + side * 0.107, y + 0.038, z],
          0.024,
          0.029,
          0.027,
          silver,
          6,
        );
    }
    for (const z of [z0 + 0.19, z1 - 0.19]) {
      kit.box([x, y + 0.12, z], [0.3, 0.22, 0.22], graphite);
      kit.box([x, y + 0.235, z], [0.41, 0.067, 0.23], yellow);
    }
  }
  const mesh = kit.mesh('Crane runway with inlaid steel rails');
  mesh.castShadow = false;
  return mesh;
}

function portal(
  land: number,
  sea: number,
  railY: number,
  y: number,
  tip: number,
  base: number,
) {
  const kit = new ModelKit(),
    from = land - 0.83,
    span = tip - from,
    head = y + 2.15;
  for (const x of [land, sea]) {
    kit.box([x, railY + 0.32, 0], [0.51, 0.37, base * 2.36], graphite);
    kit.box([x, railY + 0.56, 0], [0.61, 0.12, base * 2.3], ochre);
    for (const z of [-base, base]) {
      for (const wheel of [-0.21, 0.21]) {
        kit.rod(
          [x - 0.224, railY + 0.206, z + wheel],
          [x + 0.224, railY + 0.206, z + wheel],
          0.14,
          dark,
          12,
        );
        kit.rod(
          [x - 0.239, railY + 0.206, z + wheel],
          [x + 0.239, railY + 0.206, z + wheel],
          0.074,
          silver,
          10,
        );
      }
      const topZ = Math.sign(z) * 0.68;
      brace(
        kit,
        [x, railY + 0.6, z],
        [x, y + 0.02, topZ],
        0.36,
        0.3,
        portalPaint,
      );
      brace(
        kit,
        [x + 0.18, railY + 0.66, z],
        [x + 0.18, y - 0.05, topZ],
        0.042,
        0.14,
        portalEdge,
      );
      kit.box([x, railY + 0.74, z], [0.43, 0.45, 0.37], graphite);
      for (let stripe = -1; stripe <= 1; stripe++) {
        const markZ = z + stripe * 0.101;
        brace(
          kit,
          [x + 0.218, railY + 0.59, markZ - 0.05],
          [x + 0.218, railY + 0.88, markZ + 0.05],
          0.052,
          0.035,
          sunlight,
        );
      }
    }
    for (const fraction of [0.3, 0.62, 0.88]) {
      const yy = railY + (y - railY) * fraction;
      kit.box(
        [x, yy, 0],
        [0.28, 0.19, base * (2.0 - fraction * 0.42)],
        portalPaint,
      );
    }
    brace(
      kit,
      [x, railY + 0.6, -base],
      [x, y - 0.25, 0.69],
      0.123,
      0.13,
      portalBrace,
    );
    brace(
      kit,
      [x, railY + 0.6, base],
      [x, y - 0.25, -0.69],
      0.123,
      0.13,
      portalBrace,
    );
  }
  for (const z of [-0.67, 0.67]) {
    kit.box(
      [(land + sea) / 2, y - 1.07, z],
      [sea - land + 0.36, 0.35, 0.27],
      portalPaint,
    );
    brace(
      kit,
      [land, y - 2.29, z],
      [sea, y - 0.36, z],
      0.18,
      0.16,
      portalBrace,
    );
    kit.box([(from + tip) / 2, y, z], [span, 0.21, 0.24], portalPaint);
    kit.box([(from + tip) / 2, y + 0.55, z], [span, 0.13, 0.16], portalEdge);
    kit.box(
      [(from + tip) / 2, y - 0.14, z],
      [span - 0.2, 0.069, 0.13],
      graphite,
    );
    const segments = Math.ceil(span / 0.91);
    for (let i = 0; i < segments; i++) {
      const a = from + (i / segments) * span,
        b = from + ((i + 1) / segments) * span;
      brace(
        kit,
        [a, y + (i % 2 === 0 ? 0.07 : 0.55), z],
        [b, y + (i % 2 === 0 ? 0.55 : 0.07), z],
        0.105,
        0.11,
        portalBrace,
      );
    }
    brace(
      kit,
      [land + 0.02, y + 0.53, z],
      [sea - 0.55, head, z * 0.57],
      0.19,
      0.19,
      portalPaint,
    );
    brace(
      kit,
      [sea + 0.47, y + 0.53, z],
      [sea - 0.55, head, z * 0.57],
      0.21,
      0.18,
      portalEdge,
    );
    kit.rod(
      [sea - 0.52, head - 0.08, z * 0.57],
      [tip - 0.46, y + 0.67, z],
      0.033,
      steel,
      7,
    );
    kit.rod(
      [sea - 0.47, head - 0.15, z * 0.54],
      [(sea + tip) / 2, y + 0.68, z],
      0.022,
      steel,
      6,
    );
  }
  kit.box([sea - 0.55, head, 0], [0.22, 0.17, 0.84], portalBrace);
  kit.box([tip - 0.09, y + 0.31, 0], [0.24, 0.72, 1.62], yellow);
  kit.box([tip - 0.18, y + 0.34, -0.84], [0.17, 0.28, 0.13], '#ff5744');
  kit.box([land - 0.08, y + 0.31, 0], [1.04, 0.58, 0.93], '#5b6670');
  kit.box([land - 0.08, y + 0.64, 0], [1.15, 0.097, 1.02], sunlight);
  for (let i = 0; i < 5; i++)
    kit.box(
      [land - 0.48 + i * 0.18, y + 0.36, -0.477],
      [0.13, 0.19, 0.027],
      dark,
    );

  // Service walkway and ladder sit on the landward face of the structure.
  const walkwayX = (land + sea + 0.23) / 2,
    walkwayWidth = sea - land + 1.13;
  kit.box([walkwayX, y + 0.02, 0.97], [walkwayWidth, 0.08, 0.42], graphite);
  kit.rod(
    [land - 0.44, y + 0.4, 1.17],
    [sea + 0.67, y + 0.4, 1.17],
    0.022,
    sunlight,
  );
  for (let x = land - 0.42; x <= sea + 0.68; x += 0.48)
    kit.rod([x, y + 0.05, 1.17], [x, y + 0.4, 1.17], 0.022, yellow);
  for (const x of [land - 0.52, land - 0.21])
    kit.rod([x, railY + 0.51, 0.9], [x, y + 0.35, 0.9], 0.024, ochre);
  for (let yy = railY + 0.62; yy < y + 0.31; yy += 0.26)
    kit.rod([land - 0.51, yy, 0.9], [land - 0.22, yy, 0.9], 0.018, silver, 6);
  return kit.mesh('STS crane portal and suspended truss boom');
}

function trolleyHousing(y: number) {
  const kit = new ModelKit();
  kit.box([0, y - 0.29, 0], [1.18, 0.23, 1.58], ochre);
  kit.box([0, y - 0.18, 0], [1.06, 0.13, 1.18], graphite);
  for (const [x, z] of corners) {
    kit.rod(
      [x * 0.39, y - 0.12, z * 0.55],
      [x * 0.39, y - 0.12, z * 0.71],
      0.11,
      steel,
      12,
    );
    kit.box([x * 0.48, y - 0.42, z * 0.47], [0.25, 0.13, 0.2], steel);
  }
  kit.box([-0.08, y - 0.57, -0.95], [0.7, 0.6, 0.58], '#42545d');
  kit.box([-0.08, y - 0.29, -0.95], [0.79, 0.09, 0.67], sunlight);
  kit.box([-0.08, y - 0.84, -0.95], [0.71, 0.075, 0.62], ochre);
  kit.box([-0.08, y - 0.55, -1.249], [0.6, 0.39, 0.025], '#6499a0');
  kit.box([0.277, y - 0.55, -0.95], [0.024, 0.38, 0.47], '#8eb1b9');
  kit.box([-0.433, y - 0.55, -0.95], [0.024, 0.38, 0.47], '#4c7780');
  kit.box([-0.09, y - 0.55, -1.266], [0.038, 0.42, 0.025], graphite);
  kit.box([0.294, y - 0.55, -0.94], [0.022, 0.41, 0.035], graphite);
  kit.box([-0.08, y - 0.687, -1.263], [0.66, 0.028, 0.027], '#c6dae0');
  return kit.mesh('Trolley drive and suspended operator cab');
}

function spreaderBeam() {
  const kit = new ModelKit();
  kit.box([0, 0.174, 0], [0.53, 0.175, 0.82], ochre);
  kit.box([0, 0.266, 0], [0.59, 0.046, 0.86], sunlight);
  kit.cylinder([0, 0.37, 0], 0.234, 0.275, 0.132, graphite, 24);
  kit.cylinder([0, 0.454, 0], 0.166, 0.191, 0.067, steel, 18);
  return kit.mesh('Telescopic spreader hydraulic frame and slew bearing');
}

function twistLock() {
  const kit = new ModelKit();
  kit.box([0, 0.097, 0], [0.17, 0.18, 0.17], yellow);
  kit.box([0, 0.187, 0], [0.194, 0.047, 0.187], sunlight);
  kit.cylinder([0, 0.028, 0], 0.051, 0.041, 0.075, graphite, 8);
  kit.cylinder([0, 0.254, 0], 0.041, 0.051, 0.107, steel, 12);
  return kit.mesh('Spreader corner twist lock');
}

function footprint() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      tint: { value: new THREE.Color(guideColors.safe) },
      dashed: { value: 0 },
    },
    vertexShader: `varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 tint;
      uniform float dashed;
      varying vec2 uv0;
      void main(){
        vec2 margin=min(uv0,1.-uv0);
        float edge=min(margin.x,margin.y);
        float border=1.-smoothstep(.017,.034,edge);
        float bracket=(1.-smoothstep(.12,.16,max(margin.x,margin.y)))*border;
        float bars=step(.54,fract((uv0.x+uv0.y)*19.));
        float alpha=.115+.53*border+.23*bracket+.11*dashed*bars*(1.-border);
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
  );
  mesh.name = 'Translucent cargo footprint';
  mesh.renderOrder = 3;
  return mesh;
}

function instances(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  name: string,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, 4);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.name = name;
  return mesh;
}

export function createCargoCrane(options: CargoCraneOptions) {
  const railY = options.railY ?? 0;
  const sea = options.seawardRailX ?? -options.shipHalfWidth - 1.18;
  const land = options.landwardRailX ?? sea - 3.1;
  const y = options.beamY ?? railY + 8.1;
  const tip = options.shipHalfWidth + 1.18;
  const base = 1.03;
  const group = new THREE.Group(),
    gantry = new THREE.Group(),
    trolley = new THREE.Group();
  group.name = 'Ship-to-shore crane';
  gantry.name = 'Longitudinal portal drive';
  trolley.name = 'Transverse trolley drive';
  group.add(
    runway(land, sea, railY, options.railZMin, options.railZMax),
    gantry,
  );
  gantry.add(portal(land, sea, railY, y, tip, base), trolley);
  trolley.add(trolleyHousing(y));
  const spreader = new THREE.Group(),
    cargoAnchor = new THREE.Group();
  spreader.name = 'Hoisted telescopic spreader';
  cargoAnchor.name = 'Container top attachment';
  spreader.add(spreaderBeam(), cargoAnchor);
  gantry.add(spreader);

  const steelMaterial = new THREE.MeshStandardMaterial({
    color: steel,
    metalness: 0.44,
    roughness: 0.44,
  });
  const ropeMaterial = new THREE.MeshStandardMaterial({
    color: '#343d45',
    metalness: 0.47,
    roughness: 0.59,
  });
  const column = new THREE.CylinderGeometry(1, 1, 1, 7);
  const beamShape = new THREE.BoxGeometry(1, 1, 1);
  const yellowMaterial = new THREE.MeshStandardMaterial({
    color: yellow,
    metalness: 0.19,
    roughness: 0.54,
  });
  const lightMaterial = new THREE.MeshBasicMaterial({
    color: '#8fffc1',
    toneMapped: false,
  });
  const lightShape = new THREE.BoxGeometry(0.07, 0.064, 0.142);
  const locks = corners.map(([, side]) => {
    const lock = twistLock();
    const light = new THREE.Mesh(lightShape, lightMaterial);
    light.name = 'Twist lock status LED';
    light.position.set(0, 0.128, side * 0.101);
    lock.add(light);
    spreader.add(lock);
    return lock;
  });
  const telescopes = [-1, 1].map(
    () => new THREE.Mesh(beamShape, steelMaterial),
  );
  const crossbars = [-1, 1].map(
    () => new THREE.Mesh(beamShape, yellowMaterial),
  );
  spreader.add(...telescopes, ...crossbars);
  const cables = instances(column, ropeMaterial, 'Four plumb wire ropes');
  const sheaves = instances(column, steelMaterial, 'Corner hoist sheaves');
  const reevingYoke = new THREE.Group();
  reevingYoke.name = 'Rotating upper rope yoke';
  const reevingShaft = new THREE.Mesh(beamShape, steelMaterial);
  const reevingCrossbars = [-1, 1].map(
    () => new THREE.Mesh(beamShape, steelMaterial),
  );
  reevingYoke.add(reevingShaft, ...reevingCrossbars);
  gantry.add(cables, sheaves, reevingYoke);

  const pad = footprint();
  const guideCore = new THREE.MeshBasicMaterial({
    color: guideColors.safe,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    toneMapped: false,
  });
  const guideGlow = new THREE.MeshBasicMaterial({
    color: guideColors.safe,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    toneMapped: false,
  });
  const rays = instances(column, guideCore, 'Four vertical alignment lasers');
  const glow = instances(column, guideGlow, 'Placement laser halos');
  rays.renderOrder = 5;
  glow.renderOrder = 4;
  group.add(pad, glow, rays);
  pad.visible = glow.visible = rays.visible = false;

  const pose = new THREE.Object3D(),
    corner = new THREE.Vector3(),
    projection = new THREE.Vector3();
  const slope = new THREE.Quaternion(),
    yawGuide = new THREE.Quaternion();
  const sway = new THREE.Vector2(),
    swayVelocity = new THREE.Vector2(),
    travelVelocity = new THREE.Vector2();
  let initialized = false,
    yaw = 0,
    lastStatus: string | undefined,
    lastAmber = false;

  function vertical(
    mesh: THREE.InstancedMesh,
    index: number,
    x: number,
    z: number,
    high: number,
    low: number,
    radius: number,
  ) {
    pose.position.set(x, (high + low) / 2, z);
    pose.scale.set(radius, Math.max(high - low, 0.001), radius);
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
  }

  function update(frame: CargoCraneFrame) {
    const { target, cargo, guide } = frame;
    const dt = clamp(frame.delta, 0.001, 0.05);
    const x = clamp(target.x, land - 0.42, tip - 0.43);
    const margin = Math.min(
      base + 0.4,
      (options.railZMax - options.railZMin) / 2,
    );
    const z = clamp(
      target.z,
      options.railZMin + margin,
      options.railZMax - margin,
    );
    const lowering = frame.stage === 'lowering',
      released = frame.stage === 'released';
    const snap = !initialized || frame.reducedMotion || released;
    const prevX = trolley.position.x,
      prevZ = gantry.position.z;
    trolley.position.x = snap ? x : damp(prevX, x, lowering ? 32 : 7.6, dt);
    gantry.position.z = snap ? z : damp(prevZ, z, lowering ? 32 : 6.2, dt);
    const rotationDelta = Math.atan2(
      Math.sin(cargo.rotation - yaw),
      Math.cos(cargo.rotation - yaw),
    );
    yaw += snap
      ? rotationDelta
      : damp(0, rotationDelta, lowering ? 32 : 11, dt);
    const velocityX = (trolley.position.x - prevX) / dt,
      velocityZ = (gantry.position.z - prevZ) / dt;
    if (snap || lowering) {
      sway.multiplyScalar(snap ? 0 : Math.exp(-19 * dt));
      swayVelocity.set(0, 0);
    } else {
      swayVelocity.x +=
        (-0.041 * clamp((velocityX - travelVelocity.x) / dt, -42, 42) -
          sway.x * 48 -
          swayVelocity.x * 8.5) *
        dt;
      swayVelocity.y +=
        (-0.041 * clamp((velocityZ - travelVelocity.y) / dt, -42, 42) -
          sway.y * 48 -
          swayVelocity.y * 8.5) *
        dt;
      sway.addScaledVector(swayVelocity, dt).clampLength(0, 0.08);
    }
    travelVelocity.set(snap ? 0 : velocityX, snap ? 0 : velocityZ);
    const hookY = Math.min(target.y, y - 1.06);
    spreader.position.set(
      trolley.position.x + sway.x,
      snap || lowering ? hookY : damp(spreader.position.y, hookY, 9.4, dt),
      sway.y,
    );
    spreader.rotation.y = yaw;
    initialized = true;

    const w = Math.max(0.14, cargo.width / 2 - 0.061),
      l = Math.max(0.21, cargo.length / 2 - 0.061);
    reevingYoke.position.set(
      spreader.position.x,
      y - 0.46,
      spreader.position.z,
    );
    reevingYoke.rotation.y = yaw;
    reevingShaft.scale.set(0.18, 0.11, 2 * l + 0.16);
    for (const [i, side] of ([-1, 1] as const).entries()) {
      const arm = telescopes[i],
        crossbar = crossbars[i];
      arm.position.set(0, 0.169, side * l * 0.54);
      arm.scale.set(0.194, 0.113, l + 0.06);
      crossbar.position.set(0, 0.137, side * l);
      crossbar.scale.set(w * 2 + 0.17, 0.135, 0.17);
      reevingCrossbars[i].position.z = side * l;
      reevingCrossbars[i].scale.set(2 * w + 0.16, 0.11, 0.15);
    }
    const amber = lowering || released || frame.stage === 'raising';
    if (amber !== lastAmber)
      lightMaterial.color.set(amber ? '#ffbc51' : '#8fffc1');
    lastAmber = amber;
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    corners.forEach(([sx, sz], i) => {
      const cx = sx * w,
        cz = sz * l;
      locks[i].position.set(cx, 0, cz);
      const wx = spreader.position.x + cx * cos + cz * sin;
      const wz = spreader.position.z - cx * sin + cz * cos;
      vertical(cables, i, wx, wz, y - 0.44, spreader.position.y + 0.29, 0.022);
      vertical(sheaves, i, wx, wz, y - 0.29, y - 0.5, 0.075);
    });
    cables.instanceMatrix.needsUpdate =
      sheaves.instanceMatrix.needsUpdate = true;

    const showing = !!guide && (frame.stage === 'carrying' || lowering);
    pad.visible = glow.visible = rays.visible = showing;
    if (!guide || !showing) return;
    if (lastStatus !== guide.status) {
      pad.material.uniforms.tint.value.set(guideColors[guide.status]);
      pad.material.uniforms.dashed.value = guide.status === 'invalid' ? 1 : 0;
      guideCore.color.set(guideColors[guide.status]);
      guideGlow.color.set(guideColors[guide.status]);
      lastStatus = guide.status;
    }
    guideCore.opacity = frame.reducedMotion
      ? 0.7
      : 0.67 + Math.sin(frame.time * 6.0) * 0.065;
    yawGuide.setFromAxisAngle(up, guide.rotation);
    slope.copy(guide.orientation ?? yawGuide);
    if (guide.orientation) slope.multiply(yawGuide);
    pad.quaternion.copy(slope);
    pad.position.copy(
      corner.set(0, 0.025, 0).applyQuaternion(slope).add(guide.center),
    );
    pad.scale.set(guide.width, 1, guide.length);
    const bottomY = spreader.position.y - cargo.height;
    corners.forEach(([sx, sz], i) => {
      projection.set(
        sx * Math.max(0, guide.width / 2 - 0.043),
        0.031,
        sz * Math.max(0, guide.length / 2 - 0.043),
      );
      projection.applyQuaternion(slope).add(guide.center);
      vertical(
        rays,
        i,
        projection.x,
        projection.z,
        bottomY,
        projection.y,
        0.014,
      );
      vertical(
        glow,
        i,
        projection.x,
        projection.z,
        bottomY,
        projection.y,
        0.033,
      );
    });
    rays.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    const materials = new Set<THREE.Material>(),
      shapes = new Set<THREE.BufferGeometry>();
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      shapes.add(obj.geometry);
      for (const material of Array.isArray(obj.material)
        ? obj.material
        : [obj.material])
        materials.add(material);
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
    });
    for (const material of materials) material.dispose();
    for (const shape of shapes) shape.dispose();
    group.removeFromParent();
    group.clear();
  }

  return { group, cargoAnchor, update, dispose };
}
