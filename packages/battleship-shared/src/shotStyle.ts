// A shot's style is cosmetic. Only live shot events carry it.
export const SHOT_STYLES = ['missile', 'plane', 'iceberg', 'tsunami', 'orca', 'megalodon'] as const;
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

export function botShotStyle(shotsFired: number): ShotStyle {
  // The shot counter already exists. Cycling leaves the targeting RNG untouched.
  return SHOT_STYLES[(shotsFired + 1) % SHOT_STYLES.length];
}
