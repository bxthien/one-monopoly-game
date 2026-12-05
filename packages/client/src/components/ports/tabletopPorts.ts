import type { Face, PortModel, Vec3 } from './geometry.js';

// Keep the original landmark geometry. The tiles use an enamel finish and a deeper
// chamfered hull so the small models read as physical pieces on the printed board.
const baseColors: Record<string, string> = {
  '#52686a': '#488684', '#d7c6a2': '#e8debf',
  '#659999': '#76c1b9', '#6395a2': '#71bbbf', '#719796': '#7ebfba',
  '#709b99': '#76bdb6', '#aa3d69': '#db0874', '#8b4762': '#ba086b',
  '#b45945': '#ca2376', '#c56543': '#d62d80',
};
const craneColors: Record<string, Record<string, string>> = {
  VNCMP: { '#367688': '#cf116e', '#76a7aa': '#ed84b8', '#e7a34a': '#f2b1cc' },
  AEJEA: { '#aa3d69': '#d30973' },
  USOAK: { '#b94e38': '#d90975' },
  VNSGN: { '#d3714b': '#e34e9a', '#d89138': '#eeaf5b' },
};
const cache = new WeakMap<PortModel, PortModel>();
export function tabletopPort(code: string, model: PortModel) {
  const existing = cache.get(model);
  if (existing) return existing;
  const palette = { ...baseColors, ...craneColors[code] };
  const rim = [[-4.56,-3.45],[4.56,-3.45],[4.9,-3.1],[4.9,3.1],[4.56,3.45],[-4.56,3.45],[-4.9,3.1],[-4.9,-3.1]];
  const band = (z: number, scale: number): Vec3[] => rim.map(([x, y]) => [x * scale, y * scale, z]);
  const bottom = band(-.91, .97), lip = band(-.73, 1.012), upper = band(-.34, 1);
  const faces: Face[] = [];
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length;
    faces.push({ points: [bottom[i], bottom[j], lip[j], lip[i]], color: '#20575e' });
    faces.push({ points: [lip[i], lip[j], upper[j], upper[i]], color: '#5aa9a6' });
  }
  for (const face of model.faces) {
    const color = palette[face.color.toLowerCase()];
    faces.push(color ? { ...face, color } : face);
  }
  // Raise the plinth underside onto the supporting tile plane (Z = 0).
  const lifted = faces.map(face => ({ ...face, points: face.points.map(([x,y,z]): Vec3 => [x,y,z+.91]) }));
  const result = { label: model.label, faces: lifted };
  cache.set(model, result);
  return result;
}
