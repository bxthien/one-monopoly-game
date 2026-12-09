import * as T from 'three';

/** These moving models occupy a few dozen pixels in the harbor. Quantize within each paint
 * color and discard collapsed triangles, preserving the GLB silhouettes and livery. */
export function simplifyTraffic(mesh: T.Mesh) {
  const source = mesh.geometry,
    position = source.getAttribute('position'),
    color = source.getAttribute('color');
  source.computeBoundingBox();
  const size = source.boundingBox!.getSize(new T.Vector3());
  const grid = 22 / Math.max(size.x, size.y, size.z),
    ids = new Map<string, number>();
  const xyz: number[] = [],
    rgb: number[] = [],
    counts: number[] = [],
    vertices: number[] = [],
    faces: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i),
      r = color.getX(i),
      g = color.getY(i),
      b = color.getZ(i);
    const key = `${Math.round(x * grid)},${Math.round(y * grid)},${Math.round(z * grid)}:${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = counts.length;
      ids.set(key, id);
      counts.push(0);
      xyz.push(0, 0, 0);
      rgb.push(r, g, b);
    }
    counts[id]++;
    xyz[id * 3] += x;
    xyz[id * 3 + 1] += y;
    xyz[id * 3 + 2] += z;
    vertices.push(id);
  }
  for (let i = 0; i < counts.length; i++) for (let k = 0; k < 3; k++) xyz[i * 3 + k] /= counts[i];
  for (let i = 0; i < vertices.length; i += 3) {
    const a = vertices[i],
      b = vertices[i + 1],
      c = vertices[i + 2];
    if (a !== b && a !== c && b !== c) faces.push(a, b, c);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  mesh.geometry = geometry;
  source.dispose();
}
