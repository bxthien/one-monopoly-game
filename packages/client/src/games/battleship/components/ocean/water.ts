import * as THREE from 'three';
import { chartQuarterTurn } from './chartProjection.js';
import { OCEAN_SWELL_GLSL } from './swell.js';

function canvas(size: number) {
  const element = document.createElement('canvas');
  element.width = element.height = size;
  const ctx = element.getContext('2d');
  if (!ctx) throw new Error('Canvas textures unavailable');
  return { element, ctx };
}

let seaCanvas: HTMLCanvasElement | null = null;
function seaPaint() {
  if (seaCanvas) return seaCanvas;
  const width = 640;
  const { element, ctx } = canvas(width);
  const pixels = ctx.createImageData(width, width);
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width,
        v = y / width;
      const bank = 0.5 + 0.19 * Math.cos(6.4 * u + 3.1 * v) + 0.19 * Math.sin(7.4 * v - 2 * u);
      const coarse = Math.sin(10 * u + 6 * v) + 0.5 * Math.cos(21 * v - 5 * u);
      const a = 49 * u + 122 * v + 2.9 * Math.sin(13 * u + 18 * v) + 1.4 * coarse;
      const b = 69 * u - 94 * v + 1.5 * Math.sin(20 * v - 8 * u);
      const ripple = Math.sin(a) * 0.54 + Math.sin(b) * 0.25 + Math.cos(a * 1.87 + b * 0.18) * 0.16;
      const light = Math.pow(Math.max(0, ripple), 7) * (10 + 23 * bank);
      const caustic = Math.max(
        0,
        1 - Math.abs(Math.sin(21 * u + coarse * 2) + Math.cos(28 * v - 12 * u + coarse)) * 5,
      );
      const i = 4 * (x + y * width);
      pixels.data[i] = 11 + 13 * bank + light * 0.72 + caustic * 2;
      pixels.data[i + 1] = 67 + 48 * bank + light + caustic * 4;
      pixels.data[i + 2] = 89 + 42 * bank + light + caustic * 4;
      pixels.data[i + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  // Small broken crests are printed across the sea like a sculpted tabletop wash.
  let seed = 341;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 540; i++) {
    const x = rand() * width,
      y = rand() * width,
      w = 1.3 + rand() ** 2 * 12,
      slope = rand() * 0.48 - 0.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + w * 0.27, y - 1.5, x + w * 0.65, y + slope * w + 1.5, x + w, y + slope * w);
    ctx.strokeStyle = `rgba(170,233,226,${0.08 + rand() * 0.2})`;
    ctx.lineWidth = 0.65 + rand() * 0.65;
    ctx.stroke();
  }
  seaCanvas = element;
  return element;
}

function surface(width: number, material: THREE.Material, y: number) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

export function createWater(size: number) {
  const group = new THREE.Group();
  const colorMap = new THREE.CanvasTexture(seaPaint());
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;
  const time = { value: 0 };
  const pixelRatio = { value: 1 };
  const motion = { value: 1 };
  const shipBoxes = {
    value: Array.from({ length: 5 }, () => new THREE.Vector4(999, 999, 0.1, 0.1)),
  };
  const shipCount = { value: 0 };
  const sea = new THREE.ShaderMaterial({
    uniforms: {
      seaMap: { value: colorMap },
      uTime: time,
      uMotion: motion,
      uSize: { value: size },
      uPixelRatio: pixelRatio,
      uShips: shipBoxes,
      uShipCount: shipCount,
    },
    vertexShader: `
      uniform float uTime, uSize, uMotion;
      varying vec2 chartCoord, waterUV, worldXZ;
      varying vec3 crestNormal;
      varying float chartDepth, crestHeight;
      ${OCEAN_SWELL_GLSL}
      void main() {
        vec3 p = position;
        vec3 swell = oceanSwell(p.xz, uTime)*uMotion;
        // The rigid rim meets still water. Ease the last half cell into that edge.
        vec2 bank = uSize*.5-abs(p.xz);
        float taper = smoothstep(0., .55, min(bank.x,bank.y));
        p.y = swell.x*taper;
        worldXZ = p.xz;
        crestHeight = p.y;
        crestNormal = normalize(vec3(-swell.y*taper, 1., -swell.z*taper));
        vec3 eye = vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        // A chart line belongs to the targeting plane. Find its position on the
        // camera ray through this moving vertex, so swells never move a boundary.
        vec2 chartXZ = p.xz-eye.xz*(p.y/eye.y);
        chartCoord=chartXZ+vec2(uSize*.5);
        vec4 onChart=projectionMatrix*viewMatrix*vec4(chartXZ.x,0.,chartXZ.y,1.);
        chartDepth=onChart.z/onChart.w*.5+.5;
        waterUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float uTime,uSize,uPixelRatio,uMotion;
      uniform vec4 uShips[5];
      uniform int uShipCount;
      uniform sampler2D seaMap;
      varying vec2 chartCoord,waterUV,worldXZ;
      varying vec3 crestNormal;
      varying float chartDepth,crestHeight;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float foamNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmFoam(vec2 p) {
        return 0.62 * foamNoise(p) + 0.38 * foamNoise(p * 2.13 + vec2(4.7, 1.9));
      }

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
      }

      void main(){
        vec2 uv=waterUV+.006*crestNormal.xz;
        uv+=.0009*vec2(sin(uv.y*57.+uTime*.86),sin(uv.x*49.-uTime*.58));
        vec3 water=texture2D(seaMap,clamp(uv,vec2(0.),vec2(1.))).rgb;
        vec3 n=normalize(crestNormal);
        float slope=dot(n.xz,vec2(-.77,.64));
        float highlight=smoothstep(.025,.12,slope);
        water*=clamp(1.+slope*2.5,.74,1.35);
        water+=vec3(.032,.083,.089)*highlight+max(crestHeight,0.)*vec3(.02,.05,.06);

        // White seafoam on wave crests & steep slopes
        float fNoise = fbmFoam(worldXZ * 3.1 + vec2(uTime * 0.28, -uTime * 0.21));
        float crestMask = smoothstep(0.045, 0.135, crestHeight) + smoothstep(0.18, 0.38, length(n.xz)) * 0.45;
        float crestFoam = clamp(crestMask, 0.0, 1.0) * smoothstep(0.42, 0.78, fNoise);

        // White foam & lapping waves against floating ship hulls
        float hullDist = 10.0;
        for (int i = 0; i < 5; i++) {
          if (i >= uShipCount) break;
          vec4 box = uShips[i];
          float d = sdRoundedBox(worldXZ - box.xy, box.zw, 0.16);
          hullDist = min(hullDist, d);
        }
        float hullBand = (1.0 - smoothstep(0.01, 0.28, hullDist)) * smoothstep(-0.08, 0.0, hullDist);
        float lapPhase = hullDist * 26.0 - uTime * (3.6 * uMotion + 0.4) + fbmFoam(worldXZ * 4.8) * 3.0;
        float lapRing = 0.5 + 0.5 * sin(lapPhase);
        float swellBoost = clamp(0.65 + crestHeight * 4.2, 0.4, 1.35);
        float hullFoam = hullBand * smoothstep(0.30, 0.78, lapRing * swellBoost + fbmFoam(worldXZ * 6.2 - uTime * 0.5) * 0.42);

        float totalFoam = clamp(crestFoam * 0.68 + hullFoam * 0.92, 0.0, 0.92);
        water = mix(water, vec3(0.92, 0.98, 0.99), totalFoam);

        // Pixel-filter all size+1 rules, including the outside frame. At a low camera
        // angle this keeps the two axes equally legible on 1x and high-density screens.
        vec2 px=max(vec2(0.00001),vec2(length(vec2(dFdx(chartCoord.x),dFdy(chartCoord.x))),
                                           length(vec2(dFdx(chartCoord.y),dFdy(chartCoord.y)))));
        vec2 toRule=abs(fract(chartCoord+.5)-.5)/px;
        float nearest=min(toRule.x,toRule.y)/uPixelRatio;
        vec2 toMajor=abs(fract(chartCoord/5.+.5)-.5)*5./px;
        float major=min(toMajor.x,toMajor.y)/uPixelRatio;
        vec2 frame=min(chartCoord,vec2(uSize)-chartCoord)/px;
        float edge=min(frame.x,frame.y)/uPixelRatio;
        float line=max(1.-smoothstep(.42,1.02,nearest),1.-smoothstep(.60,1.18,major));
        line=max(line,1.-smoothstep(.85,1.65,edge));
        vec3 color=mix(water,vec3(.43,.76,.73),line*.79);
        gl_FragColor=vec4(color,1.);
        // Occlude hulls at the chart's logical waterline without intermittently
        // burying a flat placement outline or miss ring underneath a crest.
        gl_FragDepth=chartDepth;
        #include <colorspace_fragment>
      }`,
  });
  // Shader uniforms are separate from the standard material texture properties.
  sea.addEventListener('dispose', () => colorMap.dispose());
  const geometry = new THREE.PlaneGeometry(size, size, size * 8, size * 8);
  geometry.rotateX(-Math.PI / 2);
  group.add(new THREE.Mesh(geometry, sea));

  const rim = 0.64,
    extent = size + rim * 2,
    width = 1536,
    ratio = width / extent;
  const { ctx, element } = canvas(width);
  const r = rim * ratio;
  function paintLabels(bearing: number) {
    ctx.fillStyle = '#173e4a';
    ctx.fillRect(0, 0, width, width);
    ctx.clearRect(r, r, width - 2 * r, width - 2 * r);
    ctx.strokeStyle = '#80b4b2';
    ctx.lineWidth = ratio * 0.027;
    ctx.strokeRect(r * 0.08, r * 0.08, width - r * 0.16, width - r * 0.16);
    ctx.strokeStyle = '#8fae9e';
    ctx.lineWidth = ratio * 0.016;
    ctx.strokeRect(r * 0.94, r * 0.94, width - r * 1.88, width - r * 1.88);
    ctx.font = `bold ${ratio * 0.46}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eff8ed';
    function mark(x: number, y: number, text: string, angle: number) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillText(text, 0, ratio * 0.015);
      ctx.restore();
    }
    for (let i = 0; i < size; i++) {
      const at = r + (i + 0.5) * ratio,
        letter = String.fromCharCode(65 + i);
      mark(at, width - r * 0.46, letter, bearing);
      mark(at, r * 0.46, letter, bearing);
      mark(r * 0.46, at, String(i + 1), bearing);
      mark(width - r * 0.46, at, String(i + 1), bearing);
    }
    for (const x of [r * 0.45, width - r * 0.45])
      for (const y of [r * 0.45, width - r * 0.45]) {
        ctx.strokeStyle = '#a2b9ad';
        ctx.lineWidth = ratio * 0.026;
        ctx.beginPath();
        ctx.arc(x, y, ratio * 0.105, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - ratio * 0.05, y + ratio * 0.05);
        ctx.lineTo(x + ratio * 0.05, y - ratio * 0.05);
        ctx.stroke();
      }
  }
  paintLabels(0);
  const labelMap = new THREE.CanvasTexture(element);
  labelMap.colorSpace = THREE.SRGBColorSpace;
  labelMap.anisotropy = 8;
  group.add(
    surface(
      extent,
      new THREE.MeshBasicMaterial({
        map: labelMap,
        transparent: true,
        alphaTest: 0.08,
        depthWrite: false,
      }),
      0.007,
    ),
  );
  let orientation = 0;
  return {
    group,
    time,
    pixelRatio,
    motion,
    setShips(boxes: ReadonlyArray<{ cx: number; cz: number; hx: number; hz: number }>) {
      const count = Math.min(boxes.length, 5);
      shipCount.value = count;
      for (let i = 0; i < count; i++) {
        const b = boxes[i];
        shipBoxes.value[i].set(b.cx, b.cz, b.hx, b.hz);
      }
    },
    orientLabels(bearing: number) {
      const quarter = chartQuarterTurn(bearing);
      if (quarter !== orientation) {
        orientation = quarter;
        paintLabels((-quarter * Math.PI) / 2);
        labelMap.needsUpdate = true;
      }
    },
  };
}
