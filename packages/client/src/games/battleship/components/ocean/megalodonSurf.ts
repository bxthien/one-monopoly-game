import * as THREE from 'three';

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;

/** The underwater shadow, pressure rings, and two pulses of spray all share the mouth's vertical axis. */
export function createAmbushWater() {
  const group = new THREE.Group();
  group.name = 'Water above the ambush';
  const uniforms = {
    pressure: { value: 0 },
    clock: { value: 0 },
    fade: { value: 1 },
    ink: { value: new THREE.Color('#042d40') },
    sea: { value: new THREE.Color('#41b6c5') },
    foam: { value: new THREE.Color('#ddf8ef') },
  };
  const disturbance = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 surface;
        void main(){
          surface=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }
      `,
      fragmentShader: `
        varying vec2 surface;
        uniform float pressure, clock, fade;
        uniform vec3 ink, sea, foam;
        void main() {
          float angle=atan(surface.y,surface.x);
          float radius=length(surface);
          float rippled=radius+.018*sin(5.0*angle+clock*4.0)+.012*cos(9.0*angle-clock*5.0);
          float penumbra=1.0-smoothstep(.15,.74+.27*pressure,radius);
          float throat=1.0-smoothstep(.06,.37+.12*pressure,radius);
          float wake=0.0;
          for(int i=0;i<3;i++){
            float age=fract(clock*.81+float(i)/3.0);
            float reach=.32+.98*age;
            float band=(1.0-smoothstep(.010,.034,abs(rippled-reach)))*sin(3.14159*age);
            float broken=smoothstep(-.55,.38,cos(3.0*angle+float(i)*1.9-clock*3.0));
            wake+=band*mix(.28,1.0,broken);
          }
          float rim=(1.0-smoothstep(.03,.14,abs(rippled-(.46+.14*pressure))))*pressure;
          vec3 color=mix(ink,sea,max(rim*.65,wake*.48));
          color=mix(color,foam,clamp(wake*.90,0.0,1.0));
          float alpha=clamp((.44*penumbra+.21*throat+.8*wake+.23*rim)*fade,0.0,.9);
          gl_FragColor=vec4(color,alpha);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  disturbance.position.y = 0.026;
  disturbance.renderOrder = 2;
  group.add(disturbance);

  // Each segment is a scalloped sheet swept up around the head, with a separate bright foam edge.
  const vertices: number[] = [],
    shades: number[] = [],
    indices: number[] = [];
  const bottom = new THREE.Color('#26849a'),
    lip = new THREE.Color('#e9fcf2'),
    face = new THREE.Color('#77d4d5');
  for (let k = 0; k < 8; k++) {
    const segment = vertices.length / 3;
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        angle = (TAU * (k + (t - 0.5) * 0.85)) / 8;
      const height =
        (0.05 + 0.38 * Math.sin(Math.PI * t) ** 0.78) * (0.78 + 0.22 * Math.cos(k * 4.1)) +
        0.11 * Math.sin(t * 3 * Math.PI) ** 2 * Math.sin(t * Math.PI);
      for (const [radius, y, color] of [
        [0.62, 0, bottom],
        [0.79, height * 0.86, face],
        [0.88, height, lip],
      ] as const) {
        vertices.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        color.toArray(shades, shades.length);
      }
      if (i < 10)
        for (let row = 0; row < 2; row++) {
          const a = segment + i * 3 + row;
          indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geo.setIndex(indices);
  const sheets = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  sheets.name = 'Collar of rising seawater';
  sheets.renderOrder = 4;
  sheets.position.y = 0.04;
  group.add(sheets);
  const spray = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 5),
    new THREE.MeshBasicMaterial({ color: '#dbf6ee' }),
    26,
  );
  spray.name = 'Foam and rising spray';
  spray.frustumCulled = false;
  spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(spray);
  const drop = new THREE.Object3D();
  function pose(phase: 'flight' | 'impact', progress: number) {
    const rising = phase === 'flight';
    const breach = rising ? smooth(progress, 0.2, 0.7) : 1 - smooth(progress, 0.48, 0.91);
    const fade = rising ? 0.2 + 0.8 * smooth(progress, 0, 0.21) : 1 - smooth(progress, 0.63, 1);
    uniforms.pressure.value = breach;
    uniforms.clock.value = rising ? progress : 1 + progress * 0.8;
    uniforms.fade.value = fade;
    const lift = rising
      ? smooth(progress, 0.26, 0.59) * (1 - 0.7 * smooth(progress, 0.67, 1))
      : 0.3 * (1 - smooth(progress, 0, 0.34)) + 0.85 * Math.sin(Math.PI * smooth(progress, 0.31, 0.88));
    const radius = rising
      ? 0.74 + 0.39 * smooth(progress, 0.23, 0.84)
      : 1.13 + 0.31 * smooth(progress, 0.28, 0.93);
    sheets.scale.set(radius, 1.22 * lift, radius);
    sheets.material.opacity = 0.81 * Math.min(1, lift * 3) * fade;
    sheets.visible = sheets.material.opacity > 0.015;
    spray.count = 0;
    for (let i = 0; i < 26; i++) {
      const angle = i * 2.399963,
        stagger = (i % 7) * 0.02;
      const age = rising
        ? (progress - 0.13 - stagger) / (0.4 + (i % 3) * 0.086)
        : (progress - (i % 2 ? 0.054 : 0.36) - stagger) / (0.37 + (i % 3) * 0.071);
      if (age <= 0 || age >= 1) continue;
      const arc = Math.sin(Math.PI * age);
      const reach = (rising ? 0.47 : 0.56) + (0.29 + (0.22 * (i % 4)) / 3) * age;
      const y = 0.055 + arc * (0.18 + (0.53 * ((i * 7) % 13)) / 12);
      drop.position.set(Math.cos(angle) * reach, y, Math.sin(angle) * reach);
      const scale = (0.024 + (0.017 * (i % 5)) / 4) * Math.sin(Math.PI * age) ** 0.42;
      drop.scale.set(scale, scale * (1.3 + 0.98 * arc), scale);
      drop.updateMatrix();
      spray.setMatrixAt(spray.count++, drop.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { group, pose };
}
