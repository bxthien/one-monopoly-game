import * as THREE from 'three';
import { ShipGeometry } from '../../scene/shipGeometry.js';
import { createBrig, createGangplank, createJollyRoger, createSailor } from './pirateBrig.js';
import type { ShotModel } from './shotModel.js';

const { lerp, smoothstep } = THREE.MathUtils;
const PI = Math.PI;

function makeWake() {
  const points: number[] = [];
  for (const side of [-1, 1]) {
    for (let lane = 0; lane < 2; lane++) {
      const point = (i: number, outer: boolean) => {
        const t = i / 15;
        const w = (lane ? 0.012 : 0.024) * Math.sin(PI * t);
        return [
          0.79 - t * (1.86 + lane * 0.31),
          0.041,
          side * (0.18 + 0.38 * Math.sin(t * PI * 0.50) + lane * 0.06 + (outer ? w : -w)),
        ];
      };
      for (let i = 0; i < 15; i++) {
        points.push(...point(i, false), ...point(i, true), ...point(i + 1, true));
        points.push(...point(i, false), ...point(i + 1, true), ...point(i + 1, false));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: '#a9e2d9', side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false,
  }));
  mesh.name = 'Bow wake';
  return mesh;
}

function makeDoubloon() {
  const gold = new ShipGeometry(false);
  gold.rod([0, 0, -0.022], [0, 0, 0.022], 0.112, '#f1ae37', 'paint');
  gold.rod([0, 0, -0.026], [0, 0, 0.026], 0.081, '#ffe29c', 'paint');
  for (const side of [-1, 1]) {
    gold.box([0, 0, side * 0.029], [0.074, 0.074, 0.009], '#c27b21', 'paint', [0, 0, PI / 4]);
  }
  const coin = gold.finish();
  coin.name = 'Prize doubloon';
  return coin;
}

export function createPirateShot(): ShotModel {
  const group = new THREE.Group();
  group.name = 'Pirate boarding party';
  const brig = createBrig();
  const flag = createJollyRoger();
  const plank = createGangplank();
  plank.position.set(0.19, 0.352, -0.32);
  const captain = createSailor(true);
  captain.position.set(-0.78, 0.52, 0.08);
  captain.rotation.y = 0.83;
  captain.scale.setScalar(0.81);
  brig.add(flag, plank, captain);

  const boarder = createSailor(false);
  const coin = makeDoubloon();
  coin.position.set(0.138, 0.412, 0.012);
  boarder.add(coin);
  const wake = makeWake();
  const splash = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1, 32).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ color: '#d2f2e8', transparent: true, depthWrite: false }),
  );
  splash.name = 'Boarder splash';
  splash.position.y = 0.049;
  group.add(wake, brig, boarder, splash);

  // Ship and boarder use the target square's frame. At the berth the extended plank
  // points right to the origin, regardless of the target's bearing on the chart.
  const deck = new THREE.Vector3();
  const contact = new THREE.Vector3(0, 0.49, 0);
  const destination = new THREE.Vector3();
  const berth = new THREE.Vector3(-0.19, 0, 1.025);

  const pose: ShotModel['pose'] = (phase, p, outcome) => {
    const inbound = phase === 'flight';
    const travel = inbound ? smoothstep(p, 0, 0.81) : 1;
    const away = inbound ? 0 : smoothstep(p, 0.61, 1);
    const turn = PI * away;
    // Turn away from the berth, keeping the brig clear of the target during departure.
    const retreatHeading = -Math.atan2(0.48 * PI * Math.sin(turn), 0.54 * PI * Math.cos(turn) - 5.1 * away * away);
    const miss = !inbound && outcome === 'miss';
    const wave = inbound ? Math.sin(PI * p) * Math.sin(2.8 * PI * p) : Math.sin(3 * PI * p) * Math.sin(PI * p);
    brig.position.set(
      lerp(-2.73, berth.x, travel) + 0.54 * Math.sin(turn) - 1.7 * away ** 3,
      0.025 * wave,
      lerp(0.25, berth.z, travel) - 0.24 * Math.sin(PI * travel) + 0.48 * (1 - Math.cos(turn)),
    );
    brig.rotation.set(
      0.068 * wave,
      -0.28 * Math.sin(2 * PI * travel) + retreatHeading,
      0.027 * wave,
    );
    const fade = 1 - smoothstep(away, 0.70, 1);
    brig.scale.setScalar(fade);
    brig.visible = fade > 0.001;
    flag.rotation.x = 0.11 * Math.sin(2 * PI * (inbound ? p : p + 1));
    const lowered = inbound ? smoothstep(p, 0.44, 0.81) : 1 - smoothstep(p, 0.57, 0.80);
    plank.rotation.x = lerp(1.27, 0.022, lowered) - (miss ? 0.32 * Math.sin(PI * p) : 0);
    wake.position.set(brig.position.x, 0, brig.position.z);
    wake.rotation.y = brig.rotation.y;
    wake.material.opacity = (inbound ? 0.76 - travel * 0.53 : 0.23 + 0.47 * away) * fade;
    wake.visible = brig.visible;

    deck.set(0.19, 0.36, -0.265).multiplyScalar(fade).applyQuaternion(brig.quaternion).add(brig.position);
    coin.visible = !inbound && !miss && p > 0.06;
    coin.scale.setScalar(inbound ? 0 : smoothstep(p, 0.06, 0.16));
    coin.rotation.set(-0.55, 0.2 + 1.4 * p, 0);
    if (inbound) {
      const hop = smoothstep(p, 0.64, 1);
      boarder.position.lerpVectors(deck, contact, hop);
      boarder.position.y += 0.49 * Math.sin(PI * hop);
      boarder.rotation.set(-0.28 * Math.sin(PI * hop), -2.28 + 0.9 * hop, 0.12 * Math.sin(PI * hop));
    } else {
      const back = smoothstep(p, 0.36, 0.69);
      const cheer = Math.sin(PI * smoothstep(p, 0.04, 0.38));
      destination.copy(contact);
      if (miss) {
        // The boarder slips below the surface, hat still bobbing above the ripple.
        destination.y -= 0.69 * smoothstep(p, 0, 0.19);
      } else {
        destination.y += (outcome === 'sunk' ? 0.22 : 0.16) * cheer;
      }
      boarder.position.lerpVectors(destination, deck, back);
      boarder.position.y += (miss ? 0.55 : 0.40) * Math.sin(PI * back);
      boarder.rotation.set(miss ? -0.46 * (1 - back) * smoothstep(p, 0, 0.2) : 0,
        -1.38 + 0.7 * cheer - 0.9 * back + brig.rotation.y, 0.16 * Math.sin(PI * back));
    }
    boarder.scale.setScalar(fade);
    boarder.visible = brig.visible;
    splash.visible = miss && p > 0.05 && p < 0.61;
    const ripple = smoothstep(p, 0.05, 0.61);
    splash.scale.setScalar(0.10 + 0.51 * ripple);
    splash.material.opacity = 0.85 * (1 - ripple);
  };
  pose('flight', 0, 'miss');
  return { group, pose };
}
