import * as THREE from 'three';
import {
  DOCKS,
  HARBORS,
  STARTS,
  TEAM_COLORS,
  TEAMS,
  TRACK,
  type RaceState,
} from '@one-games/harbor-race-shared';
import { ModelKit, tablet } from './modelKit.js';

const brass = '#e4ba66',
  cream = '#fff1c8',
  timber = '#c39363',
  steel = '#385a61';
type Point = readonly [number, number, number];
function transform(x: number, z: number, turn: number): [number, number] {
  return [
    [x, z],
    [-z, x],
    [-x, -z],
    [z, -x],
  ][turn] as [number, number];
}
function railLoop(kit: ModelKit, x: number, z: number, y: number, r: number, metal: string) {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      b = ((i + 1) * Math.PI) / 6;
    const xx = x + r * Math.cos(a),
      zz = z + r * Math.sin(a);
    kit.rod([xx, y, zz], [xx, y + 0.17, zz], 0.016, metal, 5);
    kit.rod([xx, y + 0.17, zz], [x + r * Math.cos(b), y + 0.17, z + r * Math.sin(b)], 0.017, metal, 5);
  }
}

export function createRaceHarbors() {
  const group = new THREE.Group(),
    kit = new ModelKit();
  const gates: THREE.Group[] = [];
  TEAMS.forEach((team, index) => {
    const color = TEAM_COLORS[team],
      yaw = (-index * Math.PI) / 2;
    const xyz = (x: number, y: number, z: number): [number, number, number] => {
      const [xx, zz] = transform(x, z, index);
      return [xx, y, zz];
    };
    const block = (x: number, y: number, z: number, w: number, h: number, d: number, paint: string) => {
      kit.box(xyz(x, y, z), [w, h, d], paint, yaw);
    };
    const soft = (x: number, y: number, z: number, w: number, h: number, d: number, paint: string) => {
      kit.add(tablet(w, d, h, 0.1, 0.024), paint, xyz(x, y, z), yaw);
    };
    const bar = (a: Point, b: Point, r: number, paint: string) =>
      kit.rod(xyz(...a), xyz(...b), r, paint, 6);
    // L-shaped freight quay leaves two open approaches to the harbor water.
    soft(-4.59, 0.005, -7.02, 5.72, 0.16, 0.86, '#aa9a7e');
    soft(-7.03, 0.005, -4.64, 0.83, 0.16, 5.56, '#aa9a7e');
    block(-4.58, 0.178, -6.59, 5.64, 0.065, 0.085, cream);
    block(-6.58, 0.178, -4.57, 0.085, 0.065, 5.45, cream);
    block(-4.6, 0.19, -7.41, 5.52, 0.08, 0.065, color);
    block(-7.42, 0.19, -4.62, 0.065, 0.08, 5.42, color);
    for (let j = 0; j < 9; j++) {
      const k = -7.12 + j * 0.62;
      block(k, 0.197, -6.59, 0.17, 0.055, 0.1, steel);
      block(-6.58, 0.197, k, 0.1, 0.055, 0.17, steel);
      kit.cylinder(xyz(k, 0.255, -6.66), 0.052, 0.071, 0.14, brass, 8);
    }

    // Planked finger piers and crosswalks link the four moorings to the working quay.
    for (const x of [-6.55, -3.55]) {
      block(x, 0.067, -4.64, 0.18, 0.074, 4.07, '#967a58');
      for (let j = 0; j < 28; j++)
        block(x, 0.114, -6.58 + j * 0.147, 0.207, 0.033, 0.13, j % 4 === 0 ? '#d5b47e' : '#e0c594');
      for (const z of [-5.94, -3.08]) {
        block(x + 0.22, 0.101, z, 0.3, 0.08, 0.157, timber);
        kit.cylinder(xyz(x, 0.15, z - 0.39), 0.046, 0.055, 0.18, steel, 8);
        kit.cylinder(xyz(x, 0.247, z - 0.39), 0.049, 0.049, 0.027, cream, 8);
      }
    }

    // Corrugated containers in staggered stacks, shown tucked beneath the traveling jib.
    function container(x: number, y: number, z: number, paint: string) {
      block(x, y + 0.114, z, 0.49, 0.225, 0.25, paint);
      block(x, y + 0.229, z, 0.47, 0.018, 0.23, paint);
      for (let i = 0; i < 5; i++)
        block(x - 0.19 + i * 0.091, y + 0.115, z + 0.127, 0.016, 0.178, 0.012, '#c5bda6');
      block(x + 0.247, y + 0.112, z, 0.011, 0.144, 0.009, steel);
    }
    const cargo = [color, '#e3b25f', '#598c94', '#e9d6ad'];
    for (let i = 0; i < 5; i++) {
      const x = -6.86 + i * 0.58;
      container(x, 0.17, -7.04, cargo[(i + index) % 4]);
      container(x, 0.17, -7.33, cargo[(i + index + 2) % 4]);
      if ((i + index) % 3 !== 0) container(x, 0.42, -7.19, cargo[(i + index + 1) % 4]);
    }
    // Portal crane with trussed legs, walkway, trolley motor, hanging spreader and cab.
    const cx = -4.3 + (index % 2) * 0.23,
      cz = -6.82;
    for (const side of [-1, 1]) {
      const x = cx + side * 0.47;
      block(x, 0.26, cz, 0.19, 0.16, 0.81, steel);
      for (const depth of [-1, 1])
        bar([x, 0.33, cz + 0.31 * depth], [cx + side * 0.3, 1.18, cz + 0.27 * depth], 0.055, color);
      bar([x, 0.39, cz - 0.3], [cx + side * 0.3, 1.04, cz + 0.26], 0.032, cream);
    }
    block(cx, 1.15, cz, 0.83, 0.155, 0.72, color);
    block(cx, 1.25, cz, 0.91, 0.053, 0.78, cream);
    block(cx, 1.32, cz - 0.08, 0.26, 0.19, 0.38, steel);
    bar([cx, 1.22, cz - 0.3], [cx, 1.91, cz - 0.25], 0.06, color);
    bar([cx, 1.8, cz - 0.25], [cx, 1.3, cz + 1.13], 0.024, cream);
    bar([cx, 1.76, cz - 0.25], [cx, 1.28, cz - 0.79], 0.024, cream);
    block(cx, 1.28, cz + 0.22, 0.18, 0.105, 1.93, color);
    block(cx, 1.22, cz + 0.85, 0.25, 0.1, 0.21, steel);
    bar([cx - 0.065, 1.18, cz + 0.85], [cx - 0.065, 0.68, cz + 0.85], 0.012, steel);
    bar([cx + 0.065, 1.18, cz + 0.85], [cx + 0.065, 0.68, cz + 0.85], 0.012, steel);
    block(cx, 0.65, cz + 0.85, 0.36, 0.072, 0.17, brass);
    block(cx + 0.34, 1.02, cz + 0.34, 0.21, 0.19, 0.22, '#448b95');
    block(cx + 0.34, 1.135, cz + 0.34, 0.265, 0.05, 0.25, cream);

    // Stepped-roof pilot office on the outer quay; ridge and bay windows identify its scale.
    const wz = -4.37 + (index % 2) * 0.36;
    block(-7.02, 0.42, wz, 0.59, 0.45, 1.29, '#f3dfb1');
    block(-7.02, 0.68, wz, 0.7, 0.095, 1.4, color);
    block(-7.01, 0.74, wz - 0.24, 0.48, 0.095, 0.73, cream);
    for (let i = 0; i < 4; i++) block(-6.719, 0.46, wz - 0.46 + i * 0.29, 0.014, 0.18, 0.17, '#477780');
    block(-7.02, 0.8, wz - 0.44, 0.2, 0.15, 0.18, steel);
    kit.cylinder(xyz(-7.04, 0.59, -2.73), 0.27, 0.27, 0.78, '#eef0d0', 20);
    kit.cylinder(xyz(-7.04, 1.02, -2.73), 0.035, 0.275, 0.12, color, 20);
    kit.cylinder(xyz(-7.04, 0.45, -2.73), 0.28, 0.28, 0.065, steel, 20);

    HARBORS[team].forEach(({ row, col }) => {
      const x = col - 7,
        z = row - 7;
      kit.cylinder([x, 0.026, z], 0.485, 0.53, 0.13, '#c7af85', 24);
      kit.cylinder([x, 0.122, z], 0.46, 0.485, 0.083, color, 24);
      for (const side of [-1, 1]) {
        kit.box([x + side * 0.54, 0.122, z], [0.12, 0.1, 0.62], timber);
        kit.cylinder([x + side * 0.54, 0.197, z - 0.24], 0.039, 0.045, 0.095, brass, 7);
      }
    });

    // Barrier lights flank each launch basin. The gate opens outwards for launches from that port.
    const gateCell = TRACK[STARTS[team]],
      gx = gateCell.col - 7,
      gz = gateCell.row - 7;
    const gateGroup = new THREE.Group();
    gateGroup.name = `${team} launch gate`;
    const [centerX, centerZ] = transform(-4.5, -4.5, index),
      vx = gx - centerX,
      vz = gz - centerZ;
    const length = Math.hypot(vx, vz);
    const dx = vx / length,
      dz = vz / length;
    gateGroup.position.set(gx - 0.56 * dx, 0.15, gz - 0.56 * dz);
    gateGroup.rotation.y = Math.atan2(dx, dz);
    for (const side of [-1, 1]) {
      const gate = new ModelKit();
      gate.cylinder([0, 0.13, 0], 0.06, 0.075, 0.28, steel, 10);
      gate.cylinder([0, 0.31, 0], 0.065, 0.06, 0.08, side > 0 ? '#e55b67' : '#6bca99', 8);
      gate.box([side * -0.145, 0.18, 0], [0.3, 0.055, 0.06], cream);
      gate.box([side * -0.13, 0.18, 0], [0.067, 0.057, 0.063], color);
      const arm = gate.mesh('Opening launch boom');
      arm.position.x = side * 0.41;
      gateGroup.add(arm);
    }
    group.add(gateGroup);
    gates.push(gateGroup);
  });

  // Four docks form a warm compass apron around a raised, banded tower.
  kit.add(tablet(2.67, 2.67, 0.12, 0.52, 0.055), '#a39478', [0, -0.051, 0]);
  kit.add(tablet(2.56, 2.56, 0.068, 0.48, 0.032), '#e9d4a7', [0, 0.092, 0]);
  TEAMS.forEach((team) => {
    const d = DOCKS[team],
      x = d.col - 7,
      z = d.row - 7;
    kit.cylinder([x, 0.172, z], 0.345, 0.396, 0.07, TEAM_COLORS[team], 20);
    kit.cylinder([x, 0.213, z], 0.267, 0.29, 0.02, '#e9c68c', 20);
    // Crisp "6" decal on top of the topmost finish dock (above y=0.223)
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = badgeCanvas.height = 128;
    const bctx = badgeCanvas.getContext('2d');
    if (bctx) {
      bctx.beginPath();
      bctx.arc(64, 64, 52, 0, Math.PI * 2);
      bctx.fillStyle = TEAM_COLORS[team];
      bctx.fill();
      bctx.lineWidth = 8;
      bctx.strokeStyle = '#ffdf78';
      bctx.stroke();
      bctx.fillStyle = '#fff9e6';
      bctx.font = '800 66px Arial, sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText('6', 64, 68);
    }
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    badgeTex.anisotropy = 4;
    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.255, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: badgeTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    badge.position.set(x, 0.227, z);
    badge.name = `Finish dock 6 (${team})`;
    group.add(badge);
  });
  kit.cylinder([0, 0.25, 0], 0.48, 0.58, 0.21, '#b6a485', 16);
  kit.cylinder([0, 0.42, 0], 0.376, 0.449, 0.18, '#eadcb8');
  kit.cylinder([0, 0.686, 0], 0.294, 0.363, 0.4, '#fcf1db', 22);
  kit.cylinder([0, 0.975, 0], 0.257, 0.3, 0.18, '#cc4e63', 22);
  kit.cylinder([0, 1.237, 0], 0.207, 0.257, 0.345, '#fcf2d9', 22);
  kit.cylinder([0, 1.437, 0], 0.197, 0.21, 0.084, '#c84b61', 22);
  kit.cylinder([0, 1.55, 0], 0.34, 0.205, 0.155, steel, 22);
  kit.cylinder([0, 1.645, 0], 0.357, 0.357, 0.055, '#efe0b5', 24);
  railLoop(kit, 0, 0, 1.67, 0.313, steel);
  kit.cylinder([0, 1.86, 0], 0.21, 0.21, 0.36, '#b0e3d5', 16);
  kit.cylinder([0, 1.875, 0], 0.164, 0.164, 0.18, '#ffe19b', 16);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    kit.rod(
      [0.205 * Math.cos(a), 1.68, 0.205 * Math.sin(a)],
      [0.205 * Math.cos(a), 2.035, 0.205 * Math.sin(a)],
      0.016,
      steel,
      6,
    );
  }
  kit.cylinder([0, 2.095, 0], 0.045, 0.31, 0.165, '#be4761', 16);
  kit.cylinder([0, 2.215, 0], 0.016, 0.032, 0.17, brass, 8);
  kit.box([0.056, 0.63, 0.322], [0.105, 0.19, 0.04], steel);
  kit.box([-0.12, 1.235, 0.176], [0.067, 0.108, 0.039], steel);
  group.add(kit.mesh('Working harbors, moorings and finish lighthouse'));
  const sweep = new THREE.Group();
  sweep.name = 'Lighthouse sweep';
  sweep.position.y = 1.86;
  const lightGeometry = new THREE.ConeGeometry(0.36, 2.65, 24, 1, true)
    .rotateZ(Math.PI / 2)
    .translate(1.325, 0, 0);
  const material = new THREE.MeshBasicMaterial({
    color: '#fff1b1',
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  sweep.add(new THREE.Mesh(lightGeometry, material));
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 12, 8),
    new THREE.MeshBasicMaterial({ color: '#ffe7a1' }),
  );
  lamp.position.y = 1.86;
  group.add(lamp, sweep);
  const victoryBeam = new THREE.Group();
  victoryBeam.name = 'Winning berth spotlight';
  group.add(victoryBeam);
  const shaftMaterial = new THREE.MeshBasicMaterial({
    color: '#ffe5a0',
    transparent: true,
    opacity: 0.19,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shaft = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1, 24, 1, true).translate(0, -0.5, 0),
    shaftMaterial,
  );
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.31, 0.43, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#fff2b1',
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  );
  const beamAxis = new THREE.Vector3(0, -1, 0),
    beamVector = new THREE.Vector3();
  victoryBeam.add(shaft, halo);
  victoryBeam.visible = false;
  let lastRevision = -1,
    launchTeam = -1,
    launchAt = 0;
  function update(time: number, reduced: boolean, state: RaceState) {
    if (state.revision !== lastRevision) {
      lastRevision = state.revision;
      const launch = state.events.find((e) => e.type === 'launch');
      if (launch) {
        launchTeam = TEAMS.findIndex(
          (t) => state.players.find((p) => p.id === launch.playerId)?.team === t,
        );
        launchAt = time;
      }
    }
    const age = (time - launchAt) / 1000;
    for (let i = 0; i < gates.length; i++) {
      const open =
        i === launchTeam && age < 1.45
          ? reduced
            ? 1
            : Math.sin((Math.PI * Math.max(0, age)) / 1.45)
          : 0;
      gates[i].children.forEach((arm, j) => {
        arm.rotation.y = (j === 0 ? 1 : -1) * open * 1.4;
      });
    }
    const won = state.phase === 'finished';
    sweep.rotation.y = reduced ? 0.35 : time * 0.00055;
    sweep.scale.setScalar(won ? 1.65 : 1);
    material.opacity = won ? 0.27 : 0.12;
    lamp.scale.setScalar(won ? 1.38 : 1);
    const winner = won && state.players.find((player) => player.id === state.winnerId);
    victoryBeam.visible = !!winner;
    if (winner) {
      const target = DOCKS[winner.team];
      halo.position.set(target.col - 7, 0.249, target.row - 7);
      halo.scale.setScalar(reduced ? 1 : 1 + 0.11 * Math.sin(time * 0.004));
      shaft.position.set(0, 1.86, 0);
      beamVector.copy(halo.position).sub(shaft.position);
      shaft.scale.y = beamVector.length();
      shaft.quaternion.setFromUnitVectors(beamAxis, beamVector.normalize());
    }
  }
  return { group, update };
}
