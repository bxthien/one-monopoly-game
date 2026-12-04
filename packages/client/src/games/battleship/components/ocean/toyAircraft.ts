import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { AircraftType } from '@one-games/battleship-shared';

const IVORY = '#fff0c8';
const INK = '#233846';
const GLASS = '#539dad';
type Outline = readonly (readonly [number, number])[];

/** Thin cambered-looking slabs for the wing and tail, with their plan drawn in X/Z. */
function airfoil(outline: Outline, thickness: number) {
  const shape = new THREE.Shape();
  outline.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.009,
    bevelThickness: 0.008,
  }).rotateX(-Math.PI / 2);
}

/** A turned part along the fuselage's longitudinal axis. */
function profile(stations: readonly (readonly [number, number])[], yScale = 1, zScale = 1) {
  return new THREE.LatheGeometry(
    stations.map(([x, r]) => new THREE.Vector2(r, x)),
    16,
  )
    .rotateZ(-Math.PI / 2)
    .scale(1, yScale, zScale);
}

// Each painted object uses one mesh, including its windows and markings.
export function paintBatch() {
  const pieces: THREE.BufferGeometry[] = [];
  function add(source: THREE.BufferGeometry, paint: string, x = 0, y = 0, z = 0) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (source !== geometry) source.dispose();
    geometry.translate(x, y, z);
    geometry.deleteAttribute('uv');
    const color = new THREE.Color(paint);
    const array = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < array.length; i += 3) color.toArray(array, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(array, 3));
    pieces.push(geometry);
  }
  function finish(name: string) {
    const result = new THREE.Mesh(
      mergeGeometries(pieces)!,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.52,
        metalness: 0.12,
      }),
    );
    for (const piece of pieces) piece.dispose();
    result.name = name;
    return result;
  }
  return { add, finish };
}

type Paint = ReturnType<typeof paintBatch>;
type Side = -1 | 1;
const SIDES: readonly Side[] = [-1, 1];

function wing(p: Paint, side: Side, outline: Outline, paint: string, y = 0, thickness = 0.036) {
  p.add(airfoil(outline.map(([x, z]) => [x, z * side]), thickness), paint, 0, y);
}

/** Stand a swept foil upright, optionally canting it outwards for a twin tail. */
function fin(p: Paint, outline: Outline, paint: string, z = 0, cant = 0, thickness = 0.04) {
  const surface = airfoil(outline, thickness).translate(0, -thickness / 2, 0);
  p.add(surface.rotateX(-Math.PI / 2 + cant), paint, 0, 0, z);
}

function oval(p: Paint, color: string, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  p.add(new THREE.SphereGeometry(1, 16, 10).scale(rx, ry, rz), color, x, y, z);
}

function medallion(p: Paint, x: number, z: number, y: number, size: number, center: string) {
  p.add(new THREE.CylinderGeometry(size, size, 0.008, 18), IVORY, x, y, z);
  p.add(new THREE.CylinderGeometry(size * 0.52, size * 0.52, 0.01, 16), center, x, y + 0.006, z);
}

function bomber() {
  const p = paintBatch();
  const aluminum = '#aebfc2', orange = '#f8863e', blue = '#41677d';
  p.add(profile([[-1.02, 0], [-0.85, 0.07], [-0.51, 0.108], [0.39, 0.126],
    [0.67, 0.117], [0.83, 0.095], [0.99, 0.044], [1.045, 0]], 1.07, 1), IVORY);
  // The raised flight deck and dark wraparound windows sit ahead of the wing.
  oval(p, aluminum, 0.54, 0.085, 0, 0.29, 0.095, 0.099);
  oval(p, INK, 0.702, 0.12, 0, 0.12, 0.057, 0.088);
  oval(p, IVORY, 0.69, 0.135, 0, 0.011, 0.046, 0.091);

  for (const side of SIDES) {
    wing(p, side, [[0.33, 0.075], [-0.38, 1.42], [-0.47, 1.49], [-0.58, 1.48],
      [-0.575, 1.38], [-0.24, 0.45], [-0.16, 0.08]], aluminum, 0.014, 0.048);
    wing(p, side, [[-0.275, 1.215], [-0.38, 1.42], [-0.47, 1.49], [-0.58, 1.48],
      [-0.575, 1.38], [-0.515, 1.215]], orange, 0.066, 0.007);
    medallion(p, -0.26, 0.88 * side, 0.074, 0.069, blue);
    // Four under-wing pods, each with two contrasting round faces.
    for (const [x, z] of [[0.04, 0.47], [-0.19, 0.92]]) {
      p.add(new THREE.BoxGeometry(0.18, 0.12, 0.047), blue, x - 0.016, -0.044, z * side);
      for (const offset of [-0.066, 0.066]) {
        const engineZ = (z + offset) * side;
        p.add(profile([[-0.145, 0.029], [-0.085, 0.063], [0.095, 0.071], [0.15, 0.064]]),
          blue, x, -0.119, engineZ);
        p.add(profile([[0.127, 0.07], [0.155, 0.069], [0.158, 0.055]]), IVORY, x, -0.119, engineZ);
        oval(p, INK, x + 0.154, -0.119, engineZ, 0.006, 0.054, 0.054);
      }
    }
    wing(p, side, [[-0.58, 0.045], [-0.9, 0.47], [-1.015, 0.47], [-0.92, 0.06]], aluminum, 0.064);
  }
  fin(p, [[-0.54, 0.075], [-0.84, 0.46], [-0.954, 0.475], [-0.941, 0.077]], blue);
  fin(p, [[-0.782, 0.39], [-0.84, 0.465], [-0.956, 0.475], [-0.95, 0.40]], orange, 0, 0, 0.046);
  return p.finish('B-52');
}

function flanker() {
  const p = paintBatch();
  const blue = '#477dc1', sky = '#9bd1df', honey = '#ffc153', navy = '#273f69';
  p.add(profile([[-1.06, 0.015], [-0.68, 0.074], [-0.22, 0.138], [0.23, 0.144],
    [0.57, 0.10], [0.84, 0.065], [1.17, 0]], 0.92, 1), sky);
  p.add(profile([[0.79, 0.075], [0.92, 0.056], [1.175, 0]]), IVORY);
  for (const side of SIDES) {
    // A blended wing root runs forward to the twin-seat cockpit.
    wing(p, side, [[0.56, 0.055], [0.23, 0.235], [-0.39, 0.92], [-0.59, 0.92],
      [-0.485, 0.36], [-0.72, 0.21], [-0.71, 0.072]], blue);
    wing(p, side, [[0.45, 0.075], [0.16, 0.24], [-0.40, 0.54], [-0.53, 0.29], [-0.42, 0.09]],
      sky, 0.044, 0.008);
    wing(p, side, [[-0.303, 0.82], [-0.39, 0.92], [-0.59, 0.92], [-0.57, 0.82]], honey, 0.046, 0.008);
    p.add(profile([[-0.96, 0.076], [-0.79, 0.119], [-0.12, 0.134], [0.18, 0.097],
      [0.31, 0.054], [0.34, 0]], 0.88), blue, 0, -0.035, side * 0.155);
    p.add(profile([[-1.02, 0.072], [-0.98, 0.089], [-0.84, 0.105]]), navy, 0, -0.035, side * 0.155);
    wing(p, side, [[-0.59, 0.16], [-0.86, 0.52], [-1.035, 0.49],
      [-0.93, 0.18]], sky, 0.035);
    fin(p, [[-0.48, 0.055], [-0.75, 0.40], [-0.89, 0.427], [-0.92, 0.06]], navy, side * 0.17, side * 0.20);
    fin(p, [[-0.69, 0.328], [-0.75, 0.405], [-0.89, 0.434], [-0.90, 0.348]],
      honey, side * 0.17, side * 0.20, 0.046);
  }
  // Two separate blue glazing bubbles leave a bright metal cockpit bow between them.
  oval(p, IVORY, 0.388, 0.099, 0, 0.316, 0.113, 0.10);
  oval(p, navy, 0.26, 0.144, 0, 0.148, 0.091, 0.093);
  oval(p, GLASS, 0.51, 0.134, 0, 0.141, 0.080, 0.087);
  return p.finish('Su-30');
}

function fishbed() {
  const p = paintBatch();
  const cherry = '#cf404d', vanilla = '#ffe2a0', silver = '#b1bbc2';
  p.add(profile([[-1.02, 0.078], [-0.79, 0.109], [-0.29, 0.153], [0.29, 0.166],
    [0.62, 0.136], [0.89, 0.122]], 0.98), cherry);
  // The round intake has a contrasting recess and a protruding mint center cone.
  p.add(profile([[0.79, 0.127], [0.901, 0.127], [0.927, 0.112], [0.925, 0.09]]), vanilla);
  oval(p, INK, 0.915, 0, 0, 0.012, 0.105, 0.105);
  p.add(profile([[0.921, 0.078], [0.979, 0.065], [1.15, 0]]), '#66c1b7');
  p.add(profile([[-1.075, 0.075], [-1.01, 0.093], [-0.92, 0.094]]), INK);
  for (const side of SIDES) {
    wing(p, side, [[0.32, 0.10], [-0.47, 0.90], [-0.58, 0.89], [-0.55, 0.10]], cherry, -0.016);
    wing(p, side, [[0.12, 0.285], [-0.46, 0.884], [-0.566, 0.88], [-0.29, 0.58]],
      vanilla, 0.029, 0.007);
    medallion(p, -0.32, side * 0.38, 0.033, 0.074, '#4e9ba1');
    wing(p, side, [[-0.69, 0.075], [-1.02, 0.43], [-1.09, 0.4], [-0.97, 0.073]],
      silver, 0.055);
  }
  fin(p, [[-0.39, 0.075], [-0.79, 0.522], [-0.93, 0.53], [-0.945, 0.076]], cherry);
  fin(p, [[-0.726, 0.447], [-0.79, 0.527], [-0.94, 0.538], [-0.939, 0.451]], vanilla, 0, 0, 0.046);
  oval(p, vanilla, 0.35, 0.118, 0, 0.241, 0.114, 0.112);
  oval(p, INK, 0.365, 0.158, 0, 0.182, 0.094, 0.095);
  oval(p, GLASS, 0.388, 0.209, -0.022, 0.108, 0.045, 0.058);
  return p.finish('MiG-21');
}

const miniatures = { 'b-52': bomber, 'su-30': flanker, 'mig-21': fishbed } satisfies Record<
  AircraftType, () => THREE.Mesh
>;

export function createToyAircraft(aircraft: AircraftType) {
  return miniatures[aircraft]();
}
