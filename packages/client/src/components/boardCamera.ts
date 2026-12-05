export interface BoardOrbit {
  yaw: number;
  tilt: number;
}

export const homeOrbit = (width: number): BoardOrbit =>
  width < 520 ? { yaw: -8, tilt: 32 } : { yaw: -16, tilt: 39 };

const radians = Math.PI / 180;

/** CSS applies rotateZ first, then rotateX. The projection plane passes through the tabletop. */
export function boardPoint(x: number, y: number, height: number, orbit: BoardOrbit) {
  const yaw = orbit.yaw * radians;
  const tilt = orbit.tilt * radians;
  const along = Math.sin(yaw) * x + Math.cos(yaw) * y;
  return {
    x: Math.cos(yaw) * x - Math.sin(yaw) * y,
    y: Math.cos(tilt) * along - Math.sin(tilt) * height,
    depth: Math.sin(tilt) * along + Math.cos(tilt) * height,
  };
}

/** Fit every projected corner, including the raised models and the front lip of the plinth. */
export function fitBoard(width: number, height: number, orbit: BoardOrbit, spatial: boolean) {
  const perspective = Math.max(680, Math.hypot(width, height) * 1.75);
  const margin = Math.min(18, Math.max(7, Math.min(width, height) * 0.023));
  const halfWidth = Math.max(1, width / 2 - margin);
  const halfHeight = Math.max(1, height / 2 - margin);
  if (!spatial) return { side: Math.floor(Math.min(halfWidth, halfHeight) * 2), perspective, x: 0, y: 0 };

  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.035, 0.08]) {
    const p = boardPoint(x, y, z, orbit);
    // Account for perspective depth on both sides of each pixel-space bound.
    left = Math.min(left, p.x - halfWidth * p.depth / perspective);
    right = Math.max(right, p.x + halfWidth * p.depth / perspective);
    top = Math.min(top, p.y - halfHeight * p.depth / perspective);
    bottom = Math.max(bottom, p.y + halfHeight * p.depth / perspective);
  }
  const side = Math.floor(Math.min(2 * halfWidth / (right - left), 2 * halfHeight / (bottom - top)));
  return { side, perspective, x: -side * (left + right) / 2, y: -side * (top + bottom) / 2 };
}

/** Center a tile in the projected viewport, using the same inner track as the moving pawn. */
export function tilePan(coord: { x: number; y: number }, side: number, zoom: number, orbit: BoardOrbit) {
  const inner = Math.max(0, side - 24);
  const point = boardPoint((coord.x / 100 - 0.5) * inner, (coord.y / 100 - 0.5) * inner, 0, orbit);
  return { x: -point.x * zoom, y: -point.y * zoom };
}
