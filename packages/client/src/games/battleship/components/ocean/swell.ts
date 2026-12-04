import type { Object3D } from 'three';

// Distances are in chart cells and time in seconds. The short crossing swell adds
// motion along the beam even when a vessel lies parallel to the dominant crests.
function wave(amplitude: number, wavelength: number, period: number, bearing: number, phase: number) {
  const k = 2 * Math.PI / wavelength;
  return {
    amplitude, kx: k * Math.cos(bearing), kz: k * Math.sin(bearing),
    speed: 2 * Math.PI / period, phase,
  };
}

const waves = [
  wave(.132, 7.8, 5.8, .59, .7),
  wave(.049, 4.65, 4.4, 2.1, 2.6),
  wave(.016, 2.95, 2.9, .94, 1.2),
];

const glsl = (n: number) => n.toFixed(8);

// Analytic height and partial derivatives share the exact same field used by hulls.
export const OCEAN_SWELL_GLSL = `
vec3 oceanSwell(vec2 worldXZ, float seconds) {
  vec3 sampleValue = vec3(0.0);
  ${waves.map(({ amplitude, kx, kz, speed, phase }) => `{
    vec2 k = vec2(${glsl(kx)}, ${glsl(kz)});
    float angle = dot(worldXZ, k) - seconds * ${glsl(speed)} + ${glsl(phase)};
    sampleValue += ${glsl(amplitude)} * vec3(sin(angle), k * cos(angle));
  }`).join('\n  ')}
  return sampleValue;
}`;

export function sampleOceanHeight(x: number, z: number, seconds: number) {
  let height = 0;
  for (const w of waves) {
    height += w.amplitude * Math.sin(w.kx * x + w.kz * z - w.speed * seconds + w.phase);
  }
  return height;
}

export const FLEET_WATERLINE = .022;

export function createHullResponse(length: number, horizontal: boolean, sunk: boolean) {
  // Average wave pressure over a tapered waterplane. Fourier weights for a
  // Gaussian footprint let a long ship bridge short waves with just one
  // sine/cosine pair per wave per frame, independent of hull mesh detail.
  const beam = .72 + .045 * (length - 2);
  return {
    yaw: horizontal ? 0 : -Math.PI / 2,
    halfLength: length / 2,
    damping: sunk ? .12 : 1,
    rollGain: .51 + .36 * (2 / length),
    waves: waves.map(w => {
      const longitudinal = horizontal ? w.kx : w.kz;
      const transverse = horizontal ? w.kz : -w.kx;
      const attenuation = Math.exp(-.5 * ((length * .24 * longitudinal) ** 2 + (beam * .26 * transverse) ** 2));
      return { ...w, amplitude: w.amplitude * attenuation, longitudinal, transverse };
    }),
  };
}

export type HullResponse = ReturnType<typeof createHullResponse>;

export function applyHullSwell(model: Object3D, response: HullResponse, seconds: number, reduced: boolean) {
  let heave = 0;
  let pitchSlope = 0;
  let rollSlope = 0;
  if (!reduced) {
    for (const w of response.waves) {
      const phase = w.kx * model.position.x + w.kz * model.position.z - w.speed * seconds + w.phase;
      const gradient = w.amplitude * Math.cos(phase);
      heave += w.amplitude * Math.sin(phase);
      pitchSlope += gradient * w.longitudinal;
      rollSlope += gradient * w.transverse;
    }
  }
  // Limit excursions around the stationary chart's depth plane. The wave field
  // still sets the phase and relative buoyancy of each hull within that range.
  const pitch = response.damping * Math.atan(pitchSlope * .83);
  const roll = -response.damping * Math.atan(rollSlope * response.rollGain);
  // Keep the ends of an intact deck above the logical targeting plane even at
  // the worst coincidence of pitch and a trough; the upper hull stays legible.
  const deckAtCenter = .22 * Math.cos(pitch) * Math.cos(roll);
  const endDrop = response.halfLength * Math.abs(Math.sin(pitch)) + .46 * Math.abs(Math.sin(roll));
  const floatingY = FLEET_WATERLINE + response.damping * .137 * Math.tanh(heave / .137);
  model.position.y = Math.max(floatingY, .036 + endDrop - deckAtCenter);
  model.rotation.set(roll, response.yaw, pitch, 'YXZ');
}
