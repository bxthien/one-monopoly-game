import { Box, Quaternion, Vec3, type Body } from 'cannon-es';

const upperFaces = [
  [1, 3, 7, 5],
  [2, 6, 7, 3],
  [4, 5, 7, 6],
] as const;

/** Clip a 3D polygon against one side of the vertical column under the spreader. */
function clip(
  input: Float64Array,
  output: Float64Array,
  count: number,
  axis: 0 | 2,
  boundary: number,
  direction: 1 | -1,
): number {
  if (count === 0) return 0;
  let written = 0;
  let previous = (count - 1) * 3;
  let before = direction * (input[previous + axis] - boundary);
  for (let current = 0; current < count * 3; current += 3) {
    const after = direction * (input[current + axis] - boundary);
    if (before >= 0 !== after >= 0) {
      const fraction = before / (before - after);
      for (let k = 0; k < 3; k++) {
        output[written + k] =
          input[previous + k] + fraction * (input[current + k] - input[previous + k]);
      }
      written += 3;
    }
    if (after >= 0) {
      output[written++] = input[current];
      output[written++] = input[current + 1];
      output[written++] = input[current + 2];
    }
    previous = current;
    before = after;
  }
  return written / 3;
}

/**
 * The highest actual point beneath a horizontal load. A tipped container's
 * enclosing AABB can cover clear deck space several metres below its corner.
 * Clip only upward-facing box faces and reuse the buffers across aim samples.
 */
export class LandingProbe {
  private readonly rotation = new Quaternion();
  private readonly center = new Vec3();
  private readonly axes = [new Vec3(), new Vec3(), new Vec3()];
  private readonly corners = new Float64Array(8 * 3);
  private readonly a = new Float64Array(12 * 3);
  private readonly b = new Float64Array(12 * 3);

  top(
    body: Body,
    shapeIndex: number,
    x: number,
    z: number,
    halfWidth: number,
    halfLength: number,
  ): number {
    const shape = body.shapes[shapeIndex];
    if (!(shape instanceof Box)) return -Infinity;
    body.pointToWorldFrame(body.shapeOffsets[shapeIndex], this.center);
    body.quaternion.mult(body.shapeOrientations[shapeIndex], this.rotation);
    const h = shape.halfExtents;
    const [right, up, aft] = this.axes;
    right.set(h.x, 0, 0);
    up.set(0, h.y, 0);
    aft.set(0, 0, h.z);
    for (const axis of this.axes) this.rotation.vmult(axis, axis);
    const c = this.center;
    if (
      Math.abs(x - c.x) > halfWidth + Math.abs(right.x) + Math.abs(up.x) + Math.abs(aft.x) ||
      Math.abs(z - c.z) > halfLength + Math.abs(right.z) + Math.abs(up.z) + Math.abs(aft.z)
    )
      return -Infinity;

    for (let i = 0; i < 8; i++) {
      const sx = i & 1 ? 1 : -1;
      const sy = i & 2 ? 1 : -1;
      const sz = i & 4 ? 1 : -1;
      this.corners[i * 3] = c.x + sx * right.x + sy * up.x + sz * aft.x;
      this.corners[i * 3 + 1] = c.y + sx * right.y + sy * up.y + sz * aft.y;
      this.corners[i * 3 + 2] = c.z + sx * right.z + sy * up.z + sz * aft.z;
    }
    let highest = -Infinity;
    for (let axis = 0; axis < 3; axis++) {
      const elevation = this.axes[axis].y;
      if (Math.abs(elevation) < 1e-10) continue;
      const flip = elevation > 0 ? 0 : 1 << axis;
      for (let j = 0; j < 4; j++) {
        const start = (upperFaces[axis][j] ^ flip) * 3;
        this.a[j * 3] = this.corners[start];
        this.a[j * 3 + 1] = this.corners[start + 1];
        this.a[j * 3 + 2] = this.corners[start + 2];
      }
      let n = clip(this.a, this.b, 4, 0, x - halfWidth, 1);
      n = clip(this.b, this.a, n, 0, x + halfWidth, -1);
      n = clip(this.a, this.b, n, 2, z - halfLength, 1);
      n = clip(this.b, this.a, n, 2, z + halfLength, -1);
      for (let j = 1; j < n * 3; j += 3) highest = Math.max(highest, this.a[j]);
    }
    return highest;
  }
}
