// A shot's style is cosmetic. Only live shot events carry it.
export const SHOT_STYLES = [
  'missile', 'plane', 'iceberg', 'tsunami', 'orca', 'megalodon', 'octopus', 'pirate',
] as const;
export type ShotStyle = (typeof SHOT_STYLES)[number];

export type ShotStyleChoice = ShotStyle | 'random';

export function normalizeShotStyle(value: unknown): ShotStyle {
  return SHOT_STYLES.find(style => style === value) ?? 'missile';
}

export function normalizeShotStyleChoice(value: unknown): ShotStyleChoice {
  return value === 'random' ? 'random' : normalizeShotStyle(value);
}

export function resolveShotStyleChoice(value: ShotStyleChoice | undefined, rng: () => number = Math.random): ShotStyle {
  return value === 'random' ? SHOT_STYLES[Math.floor(rng() * SHOT_STYLES.length)] : normalizeShotStyle(value);
}

export const AIRCRAFT_TYPES = ['b-52', 'su-30', 'mig-21'] as const;
export type AircraftType = (typeof AIRCRAFT_TYPES)[number];
export type AircraftChoice = AircraftType | 'auto';

export function normalizeAircraftChoice(value: unknown): AircraftChoice {
  return AIRCRAFT_TYPES.find(aircraft => aircraft === value) ?? 'auto';
}

export function resolveAircraftChoice(value: AircraftChoice | undefined, rng: () => number = Math.random): AircraftType {
  const choice = normalizeAircraftChoice(value);
  return choice === 'auto' ? AIRCRAFT_TYPES[Math.floor(rng() * AIRCRAFT_TYPES.length)] : choice;
}

// The captain leads with the plane and keeps the original opening sequence.
const BOT_SHOT_CYCLE: readonly ShotStyle[] = [
  'plane', 'iceberg', 'tsunami', 'orca', 'megalodon', 'missile', 'octopus', 'pirate',
];

export function botShotStyle(shotsFired: number): ShotStyle {
  return BOT_SHOT_CYCLE[shotsFired % BOT_SHOT_CYCLE.length];
}
