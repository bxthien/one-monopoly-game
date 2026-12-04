import * as THREE from 'three';
import type { ShotOutcome } from '@one-games/battleship-shared';

export interface ShotModel {
  group: THREE.Group;
  /** Local origin is the chosen square; models enter along +X from their negative-X side. */
  pose(phase: 'flight' | 'impact', progress: number, outcome: ShotOutcome): void;
}

export function painted(
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  roughness = 0.53,
) {
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 }));
}

/** Stroke a short curved line into the surface of a painted game piece. */
export function tube(points: THREE.Vector3[], radius: number, segments = 20) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 6, false);
}

export function disposeShotModel(group: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  group.traverse((part) => {
    if (part instanceof THREE.Mesh) {
      geometries.add(part.geometry);
      const owned = Array.isArray(part.material) ? part.material : [part.material];
      for (const mat of owned) materials.add(mat);
      if (part instanceof THREE.InstancedMesh) part.dispose();
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  group.clear();
}
