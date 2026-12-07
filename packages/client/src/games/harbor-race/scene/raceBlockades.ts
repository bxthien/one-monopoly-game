import * as T from 'three';
import {
  TRACK,
  TEAM_COLORS,
  trackIndex,
  type RaceState,
  type Team,
} from '@one-games/harbor-race-shared';
import { ModelKit, disposeTree } from './modelKit.js';

export function blockadeCells(state: RaceState) {
  const cells: { index: number; team: Team }[] = [];
  for (const captain of state.players) {
    const counts = new Map<number, number>();
    for (const ship of captain.ships) {
      const index = trackIndex(captain.team, ship.progress);
      if (index === null) continue;
      const count = (counts.get(index) ?? 0) + 1;
      counts.set(index, count);
      if (count === 2) cells.push({ index, team: captain.team });
    }
  }
  return cells;
}

function buoyBarrier(team: Team) {
  const paint = TEAM_COLORS[team],
    kit = new ModelKit();
  const glow = new ModelKit();
  const corners = [
    [-0.417, -0.417],
    [0.417, -0.417],
    [0.417, 0.417],
    [-0.417, 0.417],
  ];
  for (let i = 0; i < 4; i++) {
    const [x, z] = corners[i],
      [nx, nz] = corners[(i + 1) % 4];
    kit.cylinder([x, 0.045, z], 0.06, 0.085, 0.09, paint, 12);
    kit.cylinder([x, 0.121, z], 0.036, 0.046, 0.095, '#fff0cf', 12);
    kit.cylinder([x, 0.163, z], 0.044, 0.051, 0.035, '#b18946', 12);
    glow.add(new T.SphereGeometry(0.043, 10, 7), '#ffffd7', [x, 0.208, z]);
    const rope = new T.CatmullRomCurve3([
      new T.Vector3(x, 0.145, z),
      new T.Vector3((x + nx) * 0.5, 0.078, (z + nz) * 0.5),
      new T.Vector3(nx, 0.145, nz),
    ]);
    kit.add(new T.TubeGeometry(rope, 8, 0.014, 5, false), '#c29e60', [0, 0, 0]);
  }
  const group = new T.Group();
  group.name = team + ' buoy barrier';
  group.add(kit.mesh('Strung buoy posts'));
  const bulbs = glow.mesh('Illuminated buoy caps');
  const lamp = bulbs.material as T.MeshStandardMaterial;
  lamp.emissive.set('#ffc36e');
  lamp.emissiveIntensity = 0.95;
  lamp.toneMapped = false;
  group.add(bulbs);
  return group;
}

/** Track-cell barriers last for exactly the lifetime of the allied stack. */
export function createRaceBlockades(parent: T.Object3D) {
  const groups = new Map<string, T.Group>();
  function remove(group: T.Group) {
    group.removeFromParent();
    disposeTree(group);
  }
  return {
    sync(state: RaceState) {
      const required = new Set<string>();
      for (const { index, team } of blockadeCells(state)) {
        const key = team + '-' + index;
        required.add(key);
        if (groups.has(key)) continue;
        const boundary = buoyBarrier(team),
          cell = TRACK[index];
        boundary.position.set(cell.col - 7, 0.142, cell.row - 7);
        groups.set(key, boundary);
        parent.add(boundary);
      }
      for (const [key, g] of groups)
        if (!required.has(key)) {
          remove(g);
          groups.delete(key);
        }
    },
    dispose() {
      for (const g of groups.values()) remove(g);
      groups.clear();
    },
  };
}
