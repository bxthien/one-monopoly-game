import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ModelKit, tablet, disposeTree } from '../harbor-race/scene/modelKit.js';
import { BUOY } from './engine.js';

export const paints = [
  '#c39553',
  '#23847f',
  '#8acfdb',
  '#bd583e',
  '#dc8436',
  '#495a73',
  '#547a95',
  '#386e9a',
  '#278474',
  '#c74183',
  '#bb963b',
  '#a24e8f',
];
export const tierIndex = (value: number) => Math.max(0, Math.min(11, Math.log2(value) - 1));
export const tierPaint = (v: number) => (v === BUOY ? '#ed8c2b' : paints[tierIndex(v)]);

function miniature(value: number) {
  const k = new ModelKit(),
    color = tierPaint(value);
  if (value === BUOY) {
    k.cylinder([0, 0.07, 0], 0.33, 0.39, 0.16, '#394b57');
    k.cylinder([0, 0.26, 0], 0.2, 0.29, 0.32, '#ef9239');
    k.cylinder([0, 0.52, 0], 0.12, 0.18, 0.23, '#fff1cf');
    k.cylinder([0, 0.73, 0], 0.09, 0.09, 0.17, '#d87b34');
  } else if (value <= 8) {
    const length = value === 2 ? 0.85 : value === 4 ? 1.15 : 1.47,
      depth = value === 2 ? 0.72 : 0.6;
    k.add(tablet(length + 0.17, depth + 0.16, 0.085, 0.08), '#344e50', [0, 0.02, 0]);
    k.box([0, 0.32, 0], [length, 0.43, depth], color);
    if (value === 2) {
      for (const z of [-1, 1]) {
        for (const x of [-0.37, 0.37]) k.box([x, 0.32, z * 0.37], [0.079, 0.45, 0.033], '#866635');
        const brace = new T.BoxGeometry(0.82, 0.084, 0.03);
        brace.rotateZ(0.44 * z);
        k.add(brace, '#f4d395', [0, 0.32, z * 0.38]);
      }
      for (const x of [-0.3, 0, 0.3]) k.box([x, 0.548, 0], [0.031, 0.018, 0.7], '#9b7845');
      for (const z of [-0.32, 0.32]) k.box([0, 0.56, z], [0.84, 0.035, 0.055], '#f2d49d');
    } else {
      for (let x = -length * 0.45; x <= length * 0.46; x += 0.105) {
        k.box([x, 0.32, depth / 2], [0.03, 0.39, 0.04], color);
        k.box([x, 0.542, 0], [0.028, 0.035, depth * 0.96], color);
      }
      for (const y of [0.14, 0.5])
        k.box([0, y, depth / 2 + 0.018], [length, 0.034, 0.04], '#bdd4c6');
      if (value === 8) {
        k.box([length * 0.5, 0.32, 0], [0.1, 0.405, 0.51], '#dce7dd');
        for (const z of [-0.14, 0.14])
          k.add(new T.CylinderGeometry(0.09, 0.09, 0.04, 12).rotateZ(Math.PI / 2), '#416575', [
            length * 0.5 + 0.06,
            0.34,
            z,
          ]);
      }
    }
  } else {
    const hull = new T.Shape();
    hull.moveTo(-0.78, -0.28);
    hull.lineTo(0.48, -0.3);
    hull.quadraticCurveTo(0.75, -0.26, 0.89, 0);
    hull.quadraticCurveTo(0.75, 0.26, 0.48, 0.3);
    hull.lineTo(-0.78, 0.28);
    hull.closePath();
    k.add(
      new T.ExtrudeGeometry(hull, {
        depth: 0.17,
        bevelEnabled: true,
        bevelSize: 0.04,
        bevelThickness: 0.035,
        bevelSegments: 2,
      }).rotateX(-Math.PI / 2),
      color,
      [0, 0.04, 0],
    );
    k.box([-0.49, 0.36, 0], [0.32, 0.26, 0.49], '#f8edce');
    k.box([-0.49, 0.42, 0.25], [0.28, 0.067, 0.02], '#2a5364');
    k.box([-0.49, 0.52, 0], [0.39, 0.038, 0.54], color);
    k.cylinder([-0.68, 0.54, 0], 0.041, 0.053, 0.31, '#304e55');
    const rows = value >= 512 ? 3 : 2,
      stacks = value >= 256 ? 2 : 1;
    for (let x = 0; x < 3; x++)
      for (let z = 0; z < rows; z++)
        for (let y = 0; y < stacks; y++) {
          k.box(
            [-0.17 + x * 0.25, 0.26 + y * 0.13, (z - (rows - 1) / 2) * 0.155],
            [0.232, 0.125, 0.142],
            ['#cf744c', color, '#edcc85', '#4b8c88'][(x + 2 * z + y) % 4],
          );
        }
    if (value >= 2048) {
      k.cylinder([-0.48, 0.64, 0], 0.12, 0.14, 0.18, '#f3ce61');
      k.cylinder([-0.48, 0.77, 0], 0.045, 0.1, 0.15, '#fff2af');
      if (value >= 4096) k.box([0, 0.19, 0.315], [1.42, 0.07, 0.035], '#e8bc57');
    }
  }
  const miniature = k.mesh('Fleet miniature ' + value);
  if (value >= 4096) {
    const coating = new T.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.48,
      roughness: 0.3,
      iridescence: 0.82,
      iridescenceIOR: 1.36,
      iridescenceThicknessRange: [240, 410],
      clearcoat: 0.45,
    });
    miniature.material.dispose();
    miniature.material = coating;
    miniature.scale.set(1.05, 1.18, 1.14);
  }
  return miniature;
}
const files: Record<number, string> = {
  16: '/models/storm/harbor-tug.glb',
  32: '/models/tokens/pilot-boat.glb',
  64: '/models/tokens/bunker-barge.glb',
  1024: '/models/tokens/one-magenta.glb',
  2048: '/models/tokens/one-apus.glb',
};
/** Instances share template geometry. The catalog owns all GPU resources. */
export function fleetCatalog() {
  const templates = new Map<number, T.Group>(),
    loader = new GLTFLoader();
  const pending: Promise<void>[] = [];
  const instances = new Map<number, Set<T.Group>>();
  let disposed = false;
  function get(value: number) {
    const tier = Math.min(4096, value);
    let template = templates.get(tier);
    if (template) return template;
    template = new T.Group();
    template.add(miniature(tier));
    templates.set(tier, template);
    const target = template;
    if (files[tier])
      pending.push(
        loader
          .loadAsync(files[tier])
          .then(({ scene: model }) => {
            if (disposed) {
              disposeTree(model);
              return;
            }
            const b = new T.Box3().setFromObject(model),
              s = 1.72 / (b.max.x - b.min.x);
            model.scale.setScalar(s);
            model.position.set(
              (-s * (b.max.x + b.min.x)) / 2,
              0.025 - b.min.y * s,
              (-s * (b.max.z + b.min.z)) / 2,
            );
            model.traverse((o) => {
              if (o instanceof T.Mesh) o.castShadow = true;
            });
            target.children[0].visible = false;
            target.add(model);
            if (tier === 2048) {
              const k = new ModelKit();
              k.cylinder([-0.52, 0.73, 0], 0.08, 0.11, 0.14, '#ffcf58');
              const beacon = k.mesh('Flagship beacon');
              beacon.material.emissive.set('#dec05b');
              beacon.material.emissiveIntensity = 0.65;
              target.add(beacon);
            }
            for (const group of instances.get(tier) ?? []) {
              group.clear();
              group.add(target.clone());
            }
          })
          .catch(() => {}),
      );
    return template;
  }
  return {
    instance(v: number) {
      const group = new T.Group();
      group.add(get(v).clone());
      const key = Math.min(v, 4096);
      if (!instances.has(key)) instances.set(key, new Set());
      instances.get(key)!.add(group);
      return group;
    },
    release(v: number, group: T.Group) {
      instances.get(Math.min(v, 4096))?.delete(group);
      group.removeFromParent();
    },
    ready: () => Promise.all(pending),
    dispose() {
      disposed = true;
      instances.clear();
      templates.forEach((t) => disposeTree(t));
      templates.clear();
    },
  };
}
