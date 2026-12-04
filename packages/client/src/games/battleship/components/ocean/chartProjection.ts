import { OrthographicCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Coord } from '@one-games/battleship-shared';

export const HOME_ELEVATION = (68 * Math.PI) / 180;
export const HOME_BEARING = (7 * Math.PI) / 180;
export const CHART_PLANE_Y = 0;

export function aimChart(camera: OrthographicCamera, bearing: number, elevation: number) {
  const sin = Math.sin(bearing),
    cos = Math.cos(bearing);
  const up = Math.sin(elevation),
    horizontal = Math.cos(elevation);
  camera.position.set(40 * sin * horizontal, 40 * up, 40 * cos * horizontal);
  // At 90° the default world-up vector is parallel to the sightline.
  camera.up.set(-sin * up, horizontal, -cos * up);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
}

/** Transformation from the unprojected keyboard grid to the same CSS pixels as the canvas. */
export function chartCellMatrix(
  camera: OrthographicCamera,
  size: number,
  width: number,
  height: number,
  cellPixels: number,
) {
  const half = size / 2;
  function project(x: number, z: number) {
    const ndc = new Vector3(x, CHART_PLANE_Y, z).project(camera);
    return new Vector2(((ndc.x + 1) * width) / 2, ((1 - ndc.y) * height) / 2);
  }
  const origin = project(-half, -half);
  const col = project(1 - half, -half)
    .sub(origin)
    .divideScalar(cellPixels);
  const row = project(-half, 1 - half)
    .sub(origin)
    .divideScalar(cellPixels);
  return [col.x, col.y, row.x, row.y, origin.x, origin.y] as const;
}

const waterline = new Plane(new Vector3(0, 1, 0), -CHART_PLANE_Y);
export function chartCellAtNDC(
  camera: OrthographicCamera,
  raycaster: Raycaster,
  pointer: Vector2,
  size: number,
): Coord | null {
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.ray.intersectPlane(waterline, new Vector3());
  if (!hit) return null;
  const col = Math.floor(hit.x + size / 2),
    row = Math.floor(hit.z + size / 2);
  return row >= 0 && col >= 0 && row < size && col < size ? { row, col } : null;
}

export function chartQuarterTurn(bearing: number) {
  return ((Math.round(bearing / (Math.PI / 2)) % 4) + 4) % 4;
}

export function screenNeighbor(
  cell: Coord,
  dx: number,
  dy: number,
  bearing: number,
  size: number,
): Coord {
  const directions = [
    [dx, dy],
    [dy, -dx],
    [-dx, -dy],
    [-dy, dx],
  ];
  const [dc, dr] = directions[chartQuarterTurn(bearing)];
  return {
    row: Math.max(0, Math.min(size - 1, cell.row + dr)),
    col: Math.max(0, Math.min(size - 1, cell.col + dc)),
  };
}
