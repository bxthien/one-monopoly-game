import { Camera, OrthographicCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Coord } from '@one-games/battleship-shared';

export const HOME_ELEVATION = (68 * Math.PI) / 180;
export const HOME_BEARING = (7 * Math.PI) / 180;
export const CHART_PLANE_Y = 0;

export function aimChart(camera: Camera, bearing: number, elevation: number, distance = 40) {
  const sin = Math.sin(bearing),
    cos = Math.cos(bearing);
  const up = Math.sin(elevation),
    horizontal = Math.cos(elevation);
  camera.position.set(distance * sin * horizontal, distance * up, distance * cos * horizontal);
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

/** Solve a 3x3 linear system A * x = b using Gaussian elimination. */
function solve3(A: number[][], b: number[]): [number, number, number] {
  const m = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    }
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const div = m[col][col] || 1e-12;
    for (let c = col; c < 4; c++) m[col][c] /= div;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const factor = m[r][col];
      for (let c = col; c < 4; c++) m[r][c] -= factor * m[col][c];
    }
  }
  return [m[0][3], m[1][3], m[2][3]];
}

/**
 * Projective homography (`matrix3d(...)`) mapping a square `gridPixels x gridPixels`
 * DOM element (transform-origin: 0 0) onto the `size x size` chart plane in CSS pixels.
 */
export function chartCellMatrix3d(
  camera: Camera,
  size: number,
  width: number,
  height: number,
  gridPixels: number,
): string {
  const half = size / 2;
  const project = (x: number, z: number) => {
    const ndc = new Vector3(x, CHART_PLANE_Y, z).project(camera);
    return new Vector2(((ndc.x + 1) * width) / 2, ((1 - ndc.y) * height) / 2);
  };

  // 4 corners in screen CSS pixels: (0,0), (L,0), (0,L), (L,L)
  const p00 = project(-half, -half);
  const p10 = project(half, -half);
  const p01 = project(-half, half);
  const p11 = project(half, half);

  // Map unit square [0,1]^2 -> screen quad first, then scale input by 1/gridPixels
  const dx1 = p10.x - p11.x;
  const dy1 = p10.y - p11.y;
  const dx2 = p01.x - p11.x;
  const dy2 = p01.y - p11.y;
  const sx = p00.x - p10.x - p01.x + p11.x;
  const sy = p00.y - p10.y - p01.y + p11.y;

  const [g, h] = solve3(
    [
      [dx1, dx2, 0],
      [dy1, dy2, 0],
      [0, 0, 1],
    ],
    [sx, sy, 0],
  );

  const a = p10.x - p00.x + g * p10.x;
  const b = p01.x - p00.x + h * p01.x;
  const c = p00.x;
  const d = p10.y - p00.y + g * p10.y;
  const e = p01.y - p00.y + h * p01.y;
  const f = p00.y;

  const s = 1 / (gridPixels || 1);
  // CSS matrix3d is column-major 4x4 for (x, y, 0, 1) -> (x', y', 0, w')
  const cols = [
    a * s, d * s, 0, g * s,
    b * s, e * s, 0, h * s,
    0, 0, 1, 0,
    c, f, 0, 1,
  ];
  return `matrix3d(${cols.map((n) => (Math.abs(n) < 1e-12 ? 0 : n)).join(',')})`;
}

const waterline = new Plane(new Vector3(0, 1, 0), -CHART_PLANE_Y);
export function chartCellAtNDC(
  camera: Camera,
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
