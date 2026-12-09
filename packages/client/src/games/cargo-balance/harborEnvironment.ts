import * as T from 'three';
import { simplifyTraffic } from './trafficGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ModelKit, disposeTree } from '../harbor-race/scene/modelKit.js';
import { OCEAN_SWELL_GLSL } from '../battleship/components/ocean/swell.js';
import type { Weather, XYZ } from './spec.js';

export const QUAY_FACE_X = -7.45,
  QUAY_Y = 1.25,
  QUAY_END = 21;
export const SEAWARD_RAIL_X = -8.7,
  LANDWARD_RAIL_X = -16.1;
const seaColors = {
  deep: new T.Color('#126079'),
  shallows: new T.Color('#319e98'),
  sky: new T.Color('#afd5da'),
  foam: new T.Color('#e5f4db'),
};

function water() {
  const uniforms = {
    clock: { value: 0 },
    strength: { value: 0.38 },
    wind: { value: 0 },
    pilot: { value: new T.Vector3() },
    ...Object.fromEntries(Object.entries(seaColors).map(([key, value]) => [key, { value }])),
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float clock,strength;varying vec3 sea;${OCEAN_SWELL_GLSL}
      void main(){vec3 p=position;vec3 w=oceanSwell(p.xz*.6,clock*.84);p.y+=w.x*.42*strength;sea=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float clock,strength,wind;uniform vec3 deep,shallows,sky,foam,pilot;varying vec3 sea;
      ${OCEAN_SWELL_GLSL}
      float hash(vec2 p){return fract(sin(dot(p,vec2(17.19,77.71)))*4373.478);}
      float noise(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec2 p=sea.xz;vec3 view=normalize(cameraPosition-sea);float farView=smoothstep(45.,115.,distance(cameraPosition,sea));
        vec3 w=oceanSwell(p*.6,clock*.84);vec2 breeze=vec2(cos(wind),sin(wind));vec2 crossB=vec2(-breeze.y,breeze.x);
        float phase1=dot(p,breeze)*2.15+.75*sin(dot(p,crossB)*1.63)+noise(p*.55)*3.-clock*1.06;
        float phase2=dot(p,crossB)*4.5+dot(p,breeze)*1.35+noise(p*.67)*3.2+clock*1.6;
        float fine=(1.-farView)*strength;vec2 slope=.47*w.yz*strength+(breeze*.107*cos(phase1)+crossB*.073*cos(phase2))*fine;
        vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));vec3 sun=normalize(vec3(-.42,.74,-.52));
        float fresnel=.045+.66*pow(1.-max(0.,dot(normal,view)),3.2);
        vec2 coast=vec2(max(0.,p.x-(${QUAY_FACE_X})),max(0.,abs(p.y)-${QUAY_END}.));
        float depth=1.-exp(-.062*length(coast));float sand=clamp(depth+.14*noise(p*.10)-.095,0.,1.);
        vec3 color=mix(shallows,deep,sand);color*=.84+.18*noise(p*.30)+.13*sin(phase1)*fine+.04*sin(phase2);
        color=mix(color,sky,fresnel*.88);float flash=pow(max(0.,dot(reflect(-sun,normal),view)),115.);
        color+=vec3(.92,.76,.45)*flash*.82;
        float wall=p.x-(${QUAY_FACE_X});float edge=smoothstep(0.,.18,${QUAY_END}.-abs(p.y));
        float wash=exp(-2.0*max(wall,0.))*smoothstep(.17,.89,sin(wall*9.-clock*1.02+noise(p*1.5)*3.4));
        float crest=smoothstep(1.19,1.39,sin(phase1)+.42*sin(phase2))*.068*(1.-farView);
        vec2 d=p-pilot.xy;float c=cos(pilot.z),s=sin(pilot.z);vec2 local=vec2(d.x*c-d.y*s,d.x*s+d.y*c);float trail=-local.x;
        float wake=exp(-2.7*abs(abs(local.y)-(.53+trail*.20)))*exp(-.31*max(0.,trail))*smoothstep(.35,1.2,trail);
        color=mix(color,foam,clamp(edge*step(0.,wall)*wash*.68+crest+wake*(.54+.15*sin(phase2)),0.,.88));
        color=mix(color,sky,farView*.59);gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(460, 460, 110, 110).rotateX(-Math.PI / 2), material);
  mesh.name = 'Tidal basin';
  function simplify() {
    mesh.geometry.dispose();
    mesh.geometry = new T.PlaneGeometry(460, 460, 12, 12).rotateX(-Math.PI / 2);
    material.dispose();
    mesh.material = new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 chart;varying float horizon;void main(){chart=position.xz;horizon=clamp((distance(position,cameraPosition)-38.)/95.,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 deep,shallows,sky,foam,pilot;uniform float clock,strength;varying vec2 chart;varying float horizon;
        void main(){vec2 p=chart;float t=clock*.68;
          float waves=sin(dot(p,vec2(1.7,3.9))+1.15*sin(.9*p.x+.53*p.y)-t);
          float crossWave=sin(dot(p,vec2(-.7,2.3))+.56*cos(p.x*.7)-t*.64);
          float coast=max(0.,p.x-(${QUAY_FACE_X}));float shallow=clamp(1.-coast*.044-max(0.,abs(p.y)-${QUAY_END}.)*.06,0.,1.);
          vec3 color=mix(deep,shallows,.14+.70*shallow)*(.98+.11*waves+.04*crossWave);
          float curl=clamp((waves+.43*crossWave-1.13)*.69,0.,.23)*min(strength,1.4);
          float edge=step(0.,p.x-(${QUAY_FACE_X}))*step(abs(p.y),${QUAY_END}.)*max(0.,1.-coast*1.6);
          vec2 wakeDelta=p-pilot.xy;float c=cos(pilot.z),s=sin(pilot.z);float trail=-dot(wakeDelta,vec2(c,-s));
          float wake=max(0.,1.-abs(abs(dot(wakeDelta,vec2(s,c)))-(.48+trail*.20))*2.3)*clamp(1.-trail*.16,0.,1.)*step(.3,trail);
          color=mix(color,foam,curl+edge*(.23+.22*crossWave)+.30*wake);gl_FragColor=vec4(mix(color,sky,.12+.58*horizon),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mesh.renderOrder = 1;
  }
  return { mesh, uniforms, simplify };
}

// Equirectangular radiance supplies daylight reflections for the hull, wet paint and polished coil steel.
function skyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [p, c] of [
    [0, '#87b7d1'],
    [0.35, '#c0dce7'],
    [0.48, '#f4e9d2'],
    [0.54, '#a6c1c0'],
    [1, '#5a9094'],
  ] as const)
    sky.addColorStop(p, c);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  const sun = ctx.createRadialGradient(190, 87, 0, 190, 87, 29);
  sun.addColorStop(0, '#fff7d3');
  sun.addColorStop(0.12, '#fff9dc');
  sun.addColorStop(0.33, '#ffeac39a');
  sun.addColorStop(1, '#fff1cc00');
  ctx.fillStyle = sun;
  ctx.fillRect(155, 52, 70, 70);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}

function quay() {
  const kit = new ModelKit();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, angle = 0) =>
    kit.box([x, y, z], [w, h, d], c, angle);
  const rim = QUAY_FACE_X,
    y = QUAY_Y;
  box(rim - 12, -1.01, 0, 24, 4.52, QUAY_END * 2, '#b7ad97');
  box(rim - 0.1, 0.75, 0, 0.24, 0.58, QUAY_END * 2, '#e4d5ae');
  box(rim - 0.12, y + 0.031, 0, 0.23, 0.063, QUAY_END * 2, '#e4b452');
  for (let z = -20.65; z < 21; z += 0.92)
    box(rim - 0.126, y + 0.068, z, 0.249, 0.022, 0.32, '#414b49', -0.22);
  for (let z = -18.6; z <= 20; z += 5.2) {
    box(rim + 0.085, 0.17, z, 0.21, 1.58, 1.12, '#4a5353');
    for (const zz of [-0.27, 0.27]) box(rim + 0.255, 0.17, z + zz, 0.22, 1.26, 0.22, '#303c3d');
    kit.cylinder([rim - 0.51, y + 0.098, z], 0.28, 0.33, 0.19, '#8c775a', 16);
    kit.cylinder([rim - 0.51, y + 0.31, z], 0.14, 0.17, 0.37, '#3e4c4d', 12);
    box(rim - 0.51, y + 0.53, z, 0.53, 0.15, 0.36, '#525e5b');
    for (const x of [-0.19, 0.19])
      kit.cylinder([rim - 0.51 + x, y + 0.57, z], 0.092, 0.12, 0.16, '#565f5b', 10);
  }
  for (let z = -20; z < 21; z += 4.05) {
    box(rim - 12, y + 0.004, z, 23.75, 0.009, 0.028, '#988f7e');
    box(-18.66, y + 0.012, z + 0.2, 0.075, 0.025, 1.5, '#f1e7bb');
  }
  for (const x of [-18.3, -21.8]) box(x, y + 0.009, 0, 0.075, 0.025, 40, '#e7d7a6');
  const cargoColors = ['#b65867', '#588f93', '#bc8557', '#d9bc80', '#466d80', '#dae2d3'];
  function crate(x: number, z: number, level: number, idx: number) {
    const w = 1.56,
      h = 1.45,
      d = 3.65,
      base = y + level * h;
    box(x, base + h / 2, z, w, h, d, cargoColors[idx % 6]);
    for (let i = 0; i < 12; i++)
      box(
        x + w * 0.503,
        base + h * 0.51,
        z - d * 0.44 + i * d * 0.08,
        0.035,
        h * 0.86,
        0.042,
        cargoColors[(idx + 1) % 6] === '#dae2d3' ? '#9aaeab' : '#ae9d88',
      );
    for (const sign of [-1, 1]) {
      box(x, base + h * 0.5, z + sign * d * 0.501, 0.035, h * 0.93, 0.034, '#a0a89e');
      box(x + sign * w * 0.43, base + h * 0.51, z + d * 0.508, 0.05, h * 0.91, 0.04, '#ccd0b6');
    }
  }
  for (let col = 0; col < 3; col++)
    for (let slot = 0; slot < 8; slot++) {
      const n = slot * 7 + col * 3,
        x = -23.3 - col * 2.15,
        z = -15.85 + slot * 4.23;
      const stack = 1 + (n % 4 === 0 ? 2 : n % 3 === 0 ? 1 : 0);
      for (let l = 0; l < stack; l++) crate(x, z, l, n + l * 3);
    }
  // Distance softens the logistics district behind the near quay so the playable vessel stays dominant.
  // The warehouses sit on continuous dry land at the rear edge of the container yard.
  box(-114, -2.1, 0, 165.2, 5.9, 235, '#a6ac9b');
  for (const direction of [-1, 1])
    for (let j = 0; j < 23; j++) {
      const z = direction * (21 + j * 3.7),
        x = -32.1 + 0.62 * Math.sin(z * 0.29);
      const stone = new T.IcosahedronGeometry(1, 0);
      stone.scale(1.1 + (j % 3) * 0.34, 0.68 + (j % 4) * 0.16, 1.4 + (j % 2) * 0.6);
      kit.add(stone, j % 3 === 0 ? '#849e95' : '#8ba097', [x, -0.13, z], j * 0.51);
    }
  for (let i = 0; i < 9; i++) {
    const x = -90 - (i % 3) * 5,
      z = -67 + i * 16.7,
      g = new T.IcosahedronGeometry(1, 0);
    g.scale(13 + (i % 3) * 6, 3.3 + ((i * 3) % 5), 15 + (i % 4) * 3.2);
    kit.add(g, i % 2 ? '#8baba7' : '#7f9fa3', [x, -0.4, z]);
  }
  for (let z = -45; z <= 49; z += 13) {
    box(-48, 2.5, z, 8, 5, 10, '#96a6a0');
    box(-48, 5.17, z, 8.35, 0.34, 10.4, '#81979a');
    for (let j = 0; j < 6; j++) box(-43.94, 3.5, z - 4 + j * 1.55, 0.1, 0.62, 0.94, '#668791');
    for (let j = 0; j < 3; j++) box(-43.91, 1.6, z - 3 + j * 3, 0.12, 2.5, 1.9, '#708d91');
    box(-48, 5.47, z + 1.9, 1.8, 0.56, 2.55, '#94a39e');
  }
  for (let i = 0; i < 3; i++) {
    const x = -57 + i * 4,
      z = -27 + i * 20;
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        kit.rod([x + a * 2.1, 0, z + b * 2.2], [x + a * 1.6, 10.8, z + b * 1.8], 0.19, '#879da0', 5);
    box(x, 10.8, z, 7.5, 0.67, 4.4, '#8c9fa0');
    box(x + 4.6, 11.4, z, 17.2, 0.4, 0.7, '#8c9fa0');
    kit.rod([x - 2, 11.2, z], [x - 2, 16, z], 0.22, '#829599');
    kit.rod([x - 2, 16, z], [x + 11.4, 11.6, z], 0.09, '#93a3a3');
  }
  const mesh = kit.mesh('Working quay, container yard and distant terminal');
  return mesh;
}

function windsock() {
  const root = new T.Group(),
    pole = new ModelKit();
  pole.cylinder([0, 2, 0], 0.061, 0.105, 4, '#879b96', 10);
  pole.cylinder([0, 0.095, 0], 0.25, 0.33, 0.19, '#8d9588', 10);
  const sock = new T.Group();
  sock.position.y = 3.93;
  const bands = new ModelKit();
  for (let i = 0; i < 5; i++) {
    const near = 0.4 - i * 0.057,
      far = near - 0.057,
      g = new T.CylinderGeometry(far, near, 0.36, 16, 1, true).rotateZ(-Math.PI / 2);
    bands.add(g, i % 2 ? '#faf1d8' : '#dc7351', [0.18 + i * 0.36, 0, 0]);
  }
  sock.add(bands.mesh('Wind direction and velocity'));
  root.add(pole.mesh('Anemometer mast'), sock);
  root.position.set(-9.7, QUAY_Y, -16.8);
  return { root, sock };
}

function splashEffect() {
  const group = new T.Group(),
    geometry = new T.SphereGeometry(1, 5, 4),
    material = new T.MeshBasicMaterial({
      color: '#d8f4df',
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
  const count = 52,
    drops = new T.InstancedMesh(geometry, material, count),
    matrix = new T.Object3D();
  drops.frustumCulled = false;
  group.add(drops);
  const ringMat = new T.MeshBasicMaterial({
    color: '#d9f4e4',
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const ring = new T.Mesh(new T.RingGeometry(0.92, 1, 64).rotateX(-Math.PI / 2), ringMat);
  group.add(ring);
  group.visible = false;
  const seeds = Array.from({ length: count }, (_, i) => ({
    a: i * 2.399963,
    r: 1.2 + ((i * 19) % 31) * 0.079,
    h: 2.9 + ((i * 13) % 29) * 0.12,
    size: 0.043 + ((i * 11) % 17) * 0.006,
  }));
  let start = -1,
    calm = false;
  return {
    group,
    trigger(p: XYZ, t: number, reduced: boolean) {
      group.position.set(p.x, 0.065, p.z);
      group.visible = true;
      start = t;
      calm = reduced;
    },
    update(t: number) {
      if (!group.visible) return;
      const age = t - start;
      if (age > 2) {
        group.visible = false;
        return;
      }
      drops.visible = !calm && age < 1.36;
      material.opacity = Math.max(0, 1 - age / 1.45);
      if (drops.visible) {
        seeds.forEach((s, i) => {
          const r = 0.28 + age * s.r;
          matrix.position.set(
            r * Math.cos(s.a),
            Math.max(-0.35, s.h * age - 5.6 * age * age),
            r * Math.sin(s.a),
          );
          matrix.scale.set(s.size, s.size * (1.1 + 1.4 * Math.max(0, 1 - age)), s.size);
          matrix.updateMatrix();
          drops.setMatrixAt(i, matrix.matrix);
        });
        drops.instanceMatrix.needsUpdate = true;
      }
      ring.scale.setScalar(calm ? 1.6 : 0.65 + age * 2.4);
      ringMat.opacity = Math.max(0, 0.72 - age * 0.35);
    },
  };
}

export function createHarborEnvironment(scene: T.Scene, invalidate: () => void) {
  const group = new T.Group(),
    sea = water(),
    dock = quay(),
    wind = windsock(),
    splash = splashEffect(),
    sky = skyTexture();
  scene.background = sky;
  scene.environment = sky;
  scene.environmentIntensity = 0.27;
  scene.fog = new T.FogExp2('#bad2d4', 0.0055);
  group.add(sea.mesh, dock, wind.root, splash.group);
  scene.add(group);
  let disposed = false,
    compactTraffic = false;
  const traffic: T.Mesh[] = [];
  const loader = new GLTFLoader();
  function vehicle(path: string, length: number) {
    const shell = new T.Group();
    group.add(shell);
    loader.load(
      path,
      ({ scene: model }) => {
        if (disposed) {
          disposeTree(model);
          return;
        }
        // The two local GLBs are static painted meshes. Batch their original shapes and paint
        // into a single material each to keep harbor traffic inexpensive on mobile GPUs.
        model.updateMatrixWorld(true);
        const paint = new ModelKit();
        model.traverse((node) => {
          if (!(node instanceof T.Mesh) || !(node.material instanceof T.MeshStandardMaterial)) return;
          const geo = node.geometry.clone().applyMatrix4(node.matrixWorld);
          for (const key of Object.keys(geo.attributes))
            if (key !== 'position' && key !== 'normal') geo.deleteAttribute(key);
          if (!geo.getAttribute('normal')) geo.computeVertexNormals();
          paint.add(geo, '#' + node.material.color.getHexString());
        });
        const batch = paint.mesh('Port traffic');
        traffic.push(batch);
        if (compactTraffic) simplifyTraffic(batch);
        disposeTree(model);
        model.add(batch);
        const bounds = new T.Box3().setFromObject(model),
          factor = length / (bounds.max.x - bounds.min.x);
        model.scale.setScalar(factor);
        model.position.set(
          (-(bounds.min.x + bounds.max.x) * factor) / 2,
          -bounds.min.y * factor,
          (-(bounds.min.z + bounds.max.z) * factor) / 2,
        );
        model.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        shell.add(model);
        invalidate();
      },
      undefined,
      () => {},
    );
    return shell;
  }
  const pilot = vehicle('/models/tokens/pilot-boat.glb', 3.85),
    truck = vehicle('/models/tokens/container-truck.glb', 3.75);
  function update(t: number, weather: Weather, reduced: boolean) {
    const clock = reduced ? 0 : t,
      roughness = 0.65 + Math.min(2, weather.windKnots / 24);
    sea.uniforms.clock.value = clock;
    sea.uniforms.wind.value = weather.windDirection;
    sea.uniforms.strength.value = roughness;
    const phase = 0.034 * clock - 0.36;
    pilot.position.set(
      12.4 + 2 * Math.cos(phase),
      -0.27 + 0.047 * Math.sin(clock * 1.9),
      20 * Math.sin(phase),
    );
    pilot.rotation.set(
      0.026 * Math.sin(clock * 1.23),
      Math.atan2(-20 * Math.cos(phase), -2 * Math.sin(phase)),
      0.019 * Math.cos(clock * 1.4),
    );
    sea.uniforms.pilot.value.set(pilot.position.x, pilot.position.z, pilot.rotation.y);
    const road = clock * 0.04 + 1.2;
    truck.position.set(-20 + 0.48 * Math.cos(road), QUAY_Y + 0.025, 18 * Math.sin(road));
    truck.rotation.y = Math.atan2(-18 * Math.cos(road), -0.48 * Math.sin(road));
    wind.sock.rotation.order = 'YXZ';
    wind.sock.rotation.y = -weather.windDirection;
    wind.sock.rotation.z =
      -0.46 + 0.37 * Math.min(1, weather.windKnots / 30) + (reduced ? 0 : 0.035 * Math.sin(t * 7));
    wind.sock.rotation.x = reduced ? 0 : 0.08 * Math.sin(t * (2.1 + roughness));
    splash.update(t);
  }
  return {
    update,
    scenery: [dock],
    simplify() {
      sea.simplify();
      compactTraffic = true;
      traffic.forEach(simplifyTraffic);
    },
    splash: splash.trigger,
    dispose() {
      disposed = true;
      scene.background = null;
      scene.environment = null;
      group.removeFromParent();
      disposeTree(group);
      sky.dispose();
    },
  };
}
