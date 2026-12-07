import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = readonly [number, number, number];
export type Size = readonly [number, number, number];

/** Batch painted low-poly solids. The game can render all stationary harbor details in a single draw. */
export class ModelKit {
  private parts: THREE.BufferGeometry[] = [];
  private tint = new THREE.Color();

  add(shape: THREE.BufferGeometry, shade: string, origin: Point = [0, 0, 0], yaw = 0) {
    if (yaw) shape.rotateY(yaw);
    shape.translate(...origin);
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    if (shape !== geometry) shape.dispose();
    geometry.deleteAttribute('uv');
    const color = this.tint.set(shade),
      count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, 3 * i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
  }
  box(at: Point, size: Size, color: string, yaw = 0) {
    this.add(new THREE.BoxGeometry(...size), color, at, yaw);
  }
  cylinder(at: Point, top: number, bottom: number, height: number, color: string, sides = 16) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, sides), color, at);
  }
  rod(from: Point, to: Point, radius: number, color: string, sides = 8) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to),
      delta = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(radius, radius, delta.length(), sides);
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()),
    );
    this.add(geometry, color, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);
  }
  mesh(name: string) {
    const geometry = mergeGeometries(this.parts)!;
    for (const part of this.parts) part.dispose();
    this.parts = [];
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.63, metalness: 0.09 }),
    );
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

export function tablet(width: number, depth: number, height: number, corner = 0.1, bevel = 0.023) {
  const x = width / 2,
    z = depth / 2,
    r = Math.min(corner, x * 0.9, z * 0.9),
    s = new THREE.Shape();
  s.moveTo(-x + r, -z);
  s.lineTo(x - r, -z);
  s.quadraticCurveTo(x, -z, x, -z + r);
  s.lineTo(x, z - r);
  s.quadraticCurveTo(x, z, x - r, z);
  s.lineTo(-x + r, z);
  s.quadraticCurveTo(-x, z, -x, z - r);
  s.lineTo(-x, -z + r);
  s.quadraticCurveTo(-x, -z, -x + r, -z);
  return new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 3,
    steps: 1,
  }).rotateX(-Math.PI / 2);
}

export function disposeTree(root: THREE.Object3D) {
  const shapes = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>(),
    textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    if (obj instanceof THREE.DirectionalLight) obj.shadow.dispose();
    if (!(obj instanceof THREE.Mesh)) return;
    shapes.add(obj.geometry);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat);
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
  });
  for (const mat of materials) {
    for (const value of Object.values(mat)) if (value instanceof THREE.Texture) textures.add(value);
    mat.dispose();
  }
  for (const geo of shapes) geo.dispose();
  for (const tex of textures) tex.dispose();
  root.clear();
}
