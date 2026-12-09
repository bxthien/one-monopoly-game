import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type Point = [number, number, number];
export type Surface = 'enamel' | 'steel' | 'polished' | 'rubber' | 'glass' | 'wood' | 'lamp';
const finishes: Record<Surface, [number, number, number]> = {
  enamel: [0.52, 0.15, 0],
  steel: [0.59, 0.42, 0],
  polished: [0.29, 0.53, 0],
  rubber: [0.93, 0.015, 0],
  glass: [0.2, 0.35, 0],
  wood: [0.88, 0.01, 0],
  lamp: [0.24, 0.1, 0.47],
};
export type Sign = (ctx: CanvasRenderingContext2D) => void;
interface Uv {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

function microFinish() {
  const size = 128,
    pixels = new Uint8Array(size * size * 4);
  let seed = 3477;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let y = 0; y < size; y++) {
    const streak = rand();
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x),
        grain = rand(),
        scuff = y % 29 === 0 && x > 35 && x < 53 ? -0.16 : 0;
      pixels[i] = Math.round(255 * (0.47 + 0.21 * streak + 0.3 * grain + scuff));
      pixels[i + 1] = Math.round(255 * (0.83 + 0.12 * grain + scuff * 0.4));
      pixels[i + 2] = pixels[i];
      pixels[i + 3] = 255;
    }
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.channel = 1;
  texture.needsUpdate = true;
  return texture;
}

/** Both opaque paint and cutout sign lettering occupy a single PBR draw. UV1 carries a separate
 * brushed surface sampled at a consistent physical scale on the hull, steel coils and containers. */
export function yardFinish() {
  const grain = microFinish(),
    signs = new Map<string, Uv>();
  const atlas = typeof document === 'undefined' ? null : document.createElement('canvas');
  if (atlas) {
    atlas.width = 1024;
    atlas.height = 1024;
  }
  const ctx = atlas?.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 16, 16);
  }
  const map = atlas
    ? new T.CanvasTexture(atlas)
    : new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    roughnessMap: grain,
    bumpMap: grain,
    bumpScale: 0.01,
    roughness: 1,
    metalness: 1,
    alphaTest: 0.25,
    side: T.FrontSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 finish; varying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish=finish;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFinish;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= vFinish.x; diffuseColor.rgb*=.94+.085*texture2D(roughnessMap,vRoughnessMapUv).r;',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor *= vFinish.y;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vFinish.z;',
      );
  };
  return {
    material,
    sign(key: string, painter: Sign) {
      const known = signs.get(key);
      if (known) return known;
      const index = signs.size + 1,
        x = (index % 4) * 256,
        y = Math.floor(index / 4) * 128;
      if (index >= 32) throw new Error('Shipyard sign atlas is full');
      if (ctx) {
        ctx.save();
        ctx.translate(x + 3, y + 3);
        ctx.scale(250 / 256, 122 / 128);
        painter(ctx);
        ctx.restore();
        map.needsUpdate = true;
      }
      const uv = {
        left: (x + 3) / 1024,
        right: (x + 253) / 1024,
        bottom: 1 - (y + 125) / 1024,
        top: 1 - (y + 3) / 1024,
      };
      signs.set(key, uv);
      return uv;
    },
    dispose() {
      map.dispose();
      grain.dispose();
      material.dispose();
    },
  };
}
export type YardFinish = ReturnType<typeof yardFinish>;

export function oneMark(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(2, 18);
  ctx.scale(0.98, 1);
  ctx.fillStyle = '#fffdf5';
  const outline = new Path2D(
    'M2 23L14 9H73L85 20V78L72 91H14L2 79ZM25 32V69H61V32Z M94 90V10H116L151 55V10H174V90H153L117 45V90Z M184 10H253V31H209V42H247V60H209V70H253V90H184Z',
  );
  ctx.fill(outline, 'evenodd');
  ctx.restore();
}

export function lettering(text: string, subtitle = '', color = '#f9f7ec'): Sign {
  return (ctx) => {
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.fillText(text, 128, subtitle ? 48 : 65, 246);
    if (subtitle) {
      ctx.font = 'bold 25px monospace';
      ctx.fillText(subtitle, 128, 91, 242);
    }
  };
}

export class PaintedParts {
  private pieces: T.BufferGeometry[] = [];
  constructor(readonly finish: YardFinish, private readonly lowDetail = false) {}
  add(
    geometry: T.BufferGeometry,
    shade: string,
    surface: Surface = 'enamel',
    at: Point = [0, 0, 0],
    sign?: Uv,
  ) {
    geometry.translate(...at);
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    const pos = g.getAttribute('position'),
      norm = g.getAttribute('normal'),
      uv = g.getAttribute('uv');
    const count = pos.count,
      colors = new Float32Array(count * 3),
      props = new Float32Array(count * 3);
    const uv0 = new Float32Array(count * 2),
      grain = new Float32Array(count * 2),
      tint = new T.Color(shade);
    for (let i = 0; i < count; i++) {
      tint.toArray(colors, i * 3);
      props.set(finishes[surface], i * 3);
      uv0[i * 2] = sign && uv ? T.MathUtils.lerp(sign.left, sign.right, uv.getX(i)) : 8 / 1024;
      uv0[i * 2 + 1] =
        sign && uv ? T.MathUtils.lerp(sign.bottom, sign.top, uv.getY(i)) : 1 - 8 / 1024;
      const nx = Math.abs(norm.getX(i)),
        ny = Math.abs(norm.getY(i)),
        nz = Math.abs(norm.getZ(i));
      grain[i * 2] = (nx > nz && nx > ny ? pos.getZ(i) : pos.getX(i)) * 0.49;
      grain[i * 2 + 1] = (ny > nx && ny > nz ? pos.getZ(i) : pos.getY(i)) * 0.92;
    }
    for (const key of Object.keys(g.attributes))
      if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
    g.setAttribute('uv', new T.BufferAttribute(uv0, 2));
    g.setAttribute('uv1', new T.BufferAttribute(grain, 2));
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.setAttribute('finish', new T.BufferAttribute(props, 3));
    this.pieces.push(g);
  }
  box(at: Point, size: Point, color: string, surface: Surface = 'enamel', radius = 0) {
    // At board scale these bevels belong to thin roof ribs, window frames and twist locks.
    const bevel = radius > 0 && (!this.lowDetail || (radius > 0.03 && Math.min(...size) >= 0.16));
    const g = bevel
      ? new RoundedBoxGeometry(...size, 1, Math.min(radius, Math.min(...size) * 0.46))
      : new T.BoxGeometry(...size);
    this.add(g, color, surface, at);
  }
  oval(at: Point, size: Point, color: string, surface: Surface = 'enamel') {
    this.add(new T.SphereGeometry(1, 20, 12).scale(...size), color, surface, at);
  }
  rod(a: Point, b: Point, r: number, color: string, surface: Surface = 'enamel', n = 10, r2 = r) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      axis = to.clone().sub(from);
    const g = new T.CylinderGeometry(r2, r, axis.length(), n).applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
    );
    this.add(g, color, surface, from.lerp(to, 0.5).toArray() as Point);
  }
  torus(
    at: Point,
    r: number,
    tube: number,
    axis: 'x' | 'y' | 'z',
    color: string,
    surface: Surface = 'steel',
  ) {
    const smallLink = this.lowDetail && r <= 0.09;
    const g = new T.TorusGeometry(r, tube, smallLink ? 3 : 6, smallLink ? 10 : 28);
    if (axis === 'x') g.rotateY(Math.PI / 2);
    if (axis === 'y') g.rotateX(-Math.PI / 2);
    this.add(g, color, surface, at);
  }
  plate(at: Point, u: Point, v: Point, w: number, h: number, key: string, art: Sign) {
    const origin = new T.Vector3(...at),
      hor = new T.Vector3(...u),
      ver = new T.Vector3(...v),
      normal = new T.Vector3().crossVectors(hor, ver).normalize();
    const g = new T.PlaneGeometry(w, h).applyMatrix4(new T.Matrix4().makeBasis(hor, ver, normal));
    this.add(g, '#ffffff', 'enamel', origin.toArray() as Point, this.finish.sign(key, art));
  }
  mesh(name: string) {
    const g = mergeGeometries(this.pieces)!;
    this.pieces.forEach((p) => p.dispose());
    this.pieces = [];
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const model = new T.Mesh(g, this.finish.material);
    model.name = name;
    model.castShadow = true;
    model.receiveShadow = true;
    return model;
  }
}
