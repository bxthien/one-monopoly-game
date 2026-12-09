import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { harborAssets } from './harborAssets.js';

export function harborFleet(scene: T.Scene, playing: boolean) {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const loader = new GLTFLoader();
  let disposed = false;
  function vessel(url: string, length: number, x: number, y: number, z: number, heading = 0) {
    const root = new T.Group();
    root.position.set(x, y, z);
    root.rotation.y = heading;
    scene.add(root);
    loader.load(
      url,
      ({ scene: model }) => {
        model.traverse((object) => {
          if (!(object instanceof T.Mesh)) return;
          const used = Array.isArray(object.material) ? object.material : [object.material];
          if (disposed) {
            object.geometry.dispose();
            used.forEach((m) => m.dispose());
            return;
          }
          geometries.add(object.geometry);
          used.forEach((m) => materials.add(m));
          object.castShadow = true;
          object.receiveShadow = true;
        });
        if (disposed) return;
        const bounds = new T.Box3().setFromObject(model);
        const scale = length / (bounds.max.x - bounds.min.x);
        model.scale.setScalar(scale);
        model.position.set(
          -(bounds.max.x + bounds.min.x) * 0.5 * scale,
          -bounds.min.y * scale,
          -(bounds.max.z + bounds.min.z) * 0.5 * scale,
        );
        root.add(model);
      },
      undefined,
      () => {
        /* The local fleet is scenery. Loading the cargo remains independent. */
      },
    );
    return root;
  }
  const tugZ = playing ? 4.95 : 7.05;
  const tugRadiusX = playing ? 6.45 : 7.6;
  const tug = vessel(harborAssets.tug, 2.25, 0, -0.81, tugZ);
  const liner = vessel(
    harborAssets.ship,
    playing ? 3.8 : 5.4,
    playing ? 4.85 : 3.2,
    -0.91,
    playing ? -5.9 : -7.65,
    0.08,
  );
  const truckZ = playing ? 2.54 : 5.02;
  const truckSpan = playing ? 2.85 : 4.2;
  const truck = vessel(harborAssets.truck, 1.15, -2, 0.02, truckZ);
  if (!playing) vessel(harborAssets.crane, 2.3, 3.05, 0.03, -6.12, Math.PI);
  return {
    tug,
    animate(t: number) {
      // Follow a continuous oval outside the quay. Heading is the tangent of the track.
      const phase = t * 0.115 + 0.82;
      tug.position.set(
        tugRadiusX * Math.sin(phase),
        -0.83 + 0.032 * Math.sin(t * 2),
        tugZ + 0.9 * Math.cos(phase),
      );
      tug.rotation.set(
        0.024 * Math.sin(t * 1.45),
        Math.atan2(0.9 * Math.sin(phase), tugRadiusX * Math.cos(phase)),
        0.018 * Math.cos(t * 2),
      );
      liner.position.y = -0.91 + 0.022 * Math.sin(t * 0.84);
      liner.rotation.x = 0.013 * Math.sin(t * 0.8);
      truck.position.x = truckSpan * Math.sin(t * 0.16 - 0.6);
      truck.rotation.y = Math.cos(t * 0.16 - 0.6) > 0 ? 0 : Math.PI;
    },
    dispose() {
      disposed = true;
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
