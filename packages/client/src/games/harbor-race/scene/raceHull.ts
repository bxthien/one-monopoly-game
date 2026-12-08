import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const MODELS = ['one-apus', 'one-magenta', 'pilot-boat', 'bunker-barge'];
const primaries = ['#BF165F', '#EC3888', '#237AB2', '#78548F'];

/** Preserve the authored model's painted cargo, bridge and railings. Only its hull stripe takes team enamel. */
function joinedHull(scene: T.Group, slot: number) {
  const pieces: T.BufferGeometry[] = [];
  const materials = new Set<T.Material>();
  const original = new Set<T.BufferGeometry>();
  scene.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(scene);
  const length = bounds.max.x - bounds.min.x;
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const material = object.material as T.MeshStandardMaterial;
    original.add(object.geometry);
    materials.add(material);
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    for (const key of Object.keys(geometry.attributes))
      if (key !== 'position' && key !== 'normal') geometry.deleteAttribute(key);
    const count = geometry.getAttribute('position').count;
    const color = new Float32Array(count * 3);
    const livery = new Uint8Array(count);
    for (let i = 0; i < count; i++) material.color.toArray(color, i * 3);
    // Apply bold team livery across hull & non-white colored surfaces so every captain's fleet is unmistakable.
    const lum = material.color.r * 0.299 + material.color.g * 0.587 + material.color.b * 0.114;
    const isPrimary = material.name.toUpperCase().endsWith(primaries[slot]);
    const isNeutralWhiteOrDark = lum > 0.82 || lum < 0.14;
    livery.fill(isPrimary ? 255 : isNeutralWhiteOrDark ? 35 : 195);
    geometry.setAttribute('color', new T.BufferAttribute(color, 3));
    geometry.setAttribute('livery', new T.BufferAttribute(livery, 1, true));
    geometry.translate(
      -(bounds.max.x + bounds.min.x) * 0.5,
      -bounds.min.y,
      -(bounds.max.z + bounds.min.z) * 0.5,
    );
    geometry.scale(1 / length, 1.25 / length, 1.17 / length);
    pieces.push(geometry);
  });
  const merged = mergeGeometries(pieces);
  pieces.forEach((piece) => piece.dispose());
  original.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  if (!merged) throw Error('Could not prepare the harbor vessel');
  return merged;
}

export function teamEnamel(color: string) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.53, metalness: 0.12 });
  const paint = new T.Color(color);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.teamEnamel = { value: paint };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float livery; uniform vec3 teamEnamel;',
      )
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.xyz = mix(vColor.xyz, teamEnamel, livery);',
      );
  };
  return mat;
}

export function loadRaceHulls(swap: (slot: number, geometry: T.BufferGeometry) => void) {
  const owned: T.BufferGeometry[] = [];
  let disposed = false;
  const loader = new GLTFLoader();
  for (const [slot, name] of MODELS.entries()) {
    loader.load(
      '/models/tokens/' + name + '.glb',
      (gltf) => {
        const geometry = joinedHull(gltf.scene, slot);
        if (disposed) {
          geometry.dispose();
          return;
        }
        owned.push(geometry);
        swap(slot, geometry);
      },
      undefined,
      () => {
        /* The colored fallback miniature remains playable. */
      },
    );
  }
  return () => {
    disposed = true;
    owned.forEach((g) => g.dispose());
  };
}

/** A painted desk miniature doubles as the loading piece if a model request fails. */
export function fallbackHull() {
  const plan = new T.Shape();
  plan.moveTo(-0.43, -0.12);
  plan.lineTo(0.22, -0.13);
  plan.quadraticCurveTo(0.47, -0.1, 0.51, 0);
  plan.quadraticCurveTo(0.47, 0.1, 0.22, 0.13);
  plan.lineTo(-0.42, 0.12);
  plan.quadraticCurveTo(-0.48, 0, -0.43, -0.12);
  const body = new T.ExtrudeGeometry(plan, {
    depth: 0.105,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 1,
  });
  body.rotateX(-Math.PI / 2);
  const bridge = new T.BoxGeometry(0.2, 0.105, 0.2).translate(-0.24, 0.15, 0).toNonIndexed();
  const boxes = new T.BoxGeometry(0.26, 0.065, 0.17).translate(0.07, 0.132, 0).toNonIndexed();
  const pieces = [body, bridge, boxes];
  for (const [i, geo] of pieces.entries()) {
    geo.deleteAttribute('uv');
    const count = geo.getAttribute('position').count,
      colors = new Float32Array(count * 3);
    const ink = new T.Color(['#355b60', '#fbecd0', '#e6ac65'][i]);
    for (let v = 0; v < count; v++) ink.toArray(colors, v * 3);
    geo.setAttribute('color', new T.BufferAttribute(colors, 3));
    geo.setAttribute(
      'livery',
      new T.BufferAttribute(new Uint8Array(count).fill(i === 0 ? 245 : 0), 1, true),
    );
  }
  const result = mergeGeometries(pieces)!;
  pieces.forEach((g) => g.dispose());
  return result;
}
