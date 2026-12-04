import * as THREE from 'three';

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
  const sea = new THREE.MeshBasicMaterial({ map: colorMap });
  const time = { value: 0 };
  // Refraction only bends the painted water; targeting lines stay perfectly still.
  sea.onBeforeCompile = (shader) => {
    shader.uniforms.uSeaTime = time;
    shader.fragmentShader = 'uniform float uSeaTime;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 oceanUV = vMapUv;
      oceanUV.x += .0013 * sin(oceanUV.y*54.0 + uSeaTime*.72);
      oceanUV.y += .0009 * sin(oceanUV.x*48.0 - uSeaTime*.49);
      diffuseColor *= texture2D(map, oceanUV);
    `,
    );
  };
  group.add(surface(size, sea, 0.002));

  const lines: number[] = [];
  const major: number[] = [];
  for (let i = 0; i <= size; i++) {
    const j = i - size / 2;
    (i === 0 || i === size || i === 5 || i === 10 ? major : lines).push(
      j,
      0.013,
      -size / 2,
      j,
      0.013,
      size / 2,
      -size / 2,
      0.013,
      j,
      size / 2,
      0.013,
      j,
    );
  }
  function grid(vertices: number[], opacity: number) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    group.add(
      new THREE.LineSegments(
        geom,
        new THREE.LineBasicMaterial({ color: '#b7eee7', transparent: true, opacity, depthWrite: false }),
      ),
    );
  }
  grid(lines, 0.54);
  grid(major, 0.77);
  const rim = 0.64,
    extent = size + rim * 2,
    width = 1536,
    ratio = width / extent;
  const { ctx, element } = canvas(width);
  const r = rim * ratio;
  ctx.fillStyle = '#173e4a';
  ctx.fillRect(0, 0, width, width);
  ctx.clearRect(r, r, width - 2 * r, width - 2 * r);
  ctx.strokeStyle = '#80b4b2';
  ctx.lineWidth = ratio * 0.027;
  ctx.strokeRect(r * 0.08, r * 0.08, width - r * 0.16, width - r * 0.16);
  ctx.strokeStyle = '#8fae9e';
  ctx.lineWidth = ratio * 0.016;
  ctx.strokeRect(r * 0.94, r * 0.94, width - r * 1.88, width - r * 1.88);
  ctx.font = `bold ${ratio * 0.39}px ui-monospace, monospace`;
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
    mark(at, width - r * 0.46, letter, 0);
    mark(at, r * 0.46, letter, Math.PI);
    mark(r * 0.46, at, String(i + 1), Math.PI / 2);
    mark(width - r * 0.46, at, String(i + 1), -Math.PI / 2);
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
  return { group, time };
}
