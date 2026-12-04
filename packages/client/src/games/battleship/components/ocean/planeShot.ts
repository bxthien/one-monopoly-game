import * as THREE from 'three';
import type { AircraftType } from '@one-games/battleship-shared';
import { createToyAircraft, paintBatch } from './toyAircraft.js';

const CREAM = '#fff0c6';
const CORAL = '#e75b44';
const RELEASE = 0.39;

/** Color-banded, blunt toy drop. The local origin is its nose. */
function droppedPiece() {
  const p = paintBatch();
  const shell = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.074, 0.026],
      [0.133, 0.107],
      [0.138, 0.222],
      [0.102, 0.306],
      [0.051, 0.35],
      [0.04, 0.383],
      [0, 0.383],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    16,
  );
  p.add(shell, '#367e88');
  p.add(new THREE.CylinderGeometry(0.139, 0.136, 0.057, 16), CREAM, 0, 0.174);
  p.add(new THREE.CylinderGeometry(0.126, 0.133, 0.025, 16), CORAL, 0, 0.241);
  const fin = new THREE.Shape();
  fin.moveTo(0.016, 0.254);
  fin.lineTo(0.149, 0.377);
  fin.lineTo(0.144, 0.438);
  fin.lineTo(0.023, 0.409);
  fin.closePath();
  for (let i = 0; i < 4; i++)
    p.add(
      new THREE.ExtrudeGeometry(fin, { depth: 0.021, bevelEnabled: false })
        .translate(0, 0, -0.0105)
        .rotateY((i * Math.PI) / 2),
      CORAL,
    );
  return p.finish('Banded toy bomb');
}

function flightPath(t: number, position: THREE.Vector3) {
  const arc = Math.sin(t * Math.PI);
  return position.set(-2.1 + 3.96 * t, 1.5 + 0.13 * arc + 0.135 * t, 0.28 - 0.27 * t + 0.1 * arc);
}

export function createPlaneShot(aircraft: AircraftType = 'b-52') {
  const group = new THREE.Group();
  const airframe = createToyAircraft(aircraft);
  const drop = droppedPiece();
  group.name = airframe.name + ' flyover';
  group.userData.aircraft = aircraft;
  drop.scale.setScalar(1.18);
  group.add(airframe, drop);
  const release = flightPath(RELEASE, new THREE.Vector3());
  const position = new THREE.Vector3();
  const bank = { 'b-52': 0.10, 'su-30': 0.26, 'mig-21': 0.36 }[aircraft];

  function pose(phase: 'flight' | 'impact', p: number, _outcome: 'miss' | 'hit' | 'sunk') {
    const flight = phase === 'flight';
    const t = flight ? p : 1;
    flightPath(t, position);
    const departure = flight ? 0 : p;
    airframe.position.set(
      position.x + 2.5 * departure,
      position.y + 0.48 * departure,
      position.z - 0.47 * departure,
    );
    airframe.rotation.set(
      bank * Math.sin(Math.PI * t) + 0.32 * departure,
      0.03 + 0.09 * departure,
      -0.052 * Math.cos(Math.PI * t) + 0.13 * departure,
    );
    const remaining = 1 - THREE.MathUtils.smoothstep(departure, 0.65, 1);
    airframe.scale.setScalar(remaining);
    airframe.visible = remaining > 0.001;
    drop.visible = flight;
    if (!flight) {
      drop.position.set(0, 0.045, 0);
      drop.rotation.z = 0;
      return;
    }
    if (p <= RELEASE) {
      // The colored game piece rides under the belly until it separates.
      drop.position.set(position.x + 0.15, position.y - 0.236, position.z);
      drop.rotation.z = Math.PI / 2;
    } else {
      const fall = (p - RELEASE) / (1 - RELEASE);
      const remaining = 1 - fall;
      drop.position.set(
        (release.x + 0.15) * remaining * remaining,
        THREE.MathUtils.lerp(release.y - 0.236, 0.045, fall * fall),
        release.z * remaining * remaining,
      );
      drop.rotation.z = (Math.PI / 2) * remaining * remaining;
    }
  }
  pose('flight', 0, 'miss');
  return { group, pose };
}
