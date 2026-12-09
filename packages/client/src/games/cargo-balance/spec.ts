export type VesselId = 'magenta' | 'apus' | 'feeder';
export type CargoType = 'dry' | 'high-cube' | 'reefer' | 'tank' | 'flatrack';
export type CargoMode = 'solo' | 'local' | 'ai';
export type WeatherId = 'calm' | 'trade' | 'squall' | 'typhoon';
export interface XYZ {
  x: number;
  y: number;
  z: number;
}
export interface Pose {
  position: XYZ;
  quaternion: XYZ & { w: number };
}
export interface Aim {
  x: number;
  z: number;
  rotated: boolean;
}
export interface CargoSpec {
  width: number;
  length: number;
  height: number;
  tonnes: number;
  comOffsetY: number;
  sloshFactor: number;
}
export const CARGO: Record<CargoType, CargoSpec> = {
  dry: { width: 2.32, length: 4.82, height: 2.03, tonnes: 18, comOffsetY: 0, sloshFactor: 0 },
  'high-cube': { width: 2.32, length: 9.82, height: 2.28, tonnes: 32, comOffsetY: 0, sloshFactor: 0 },
  reefer: { width: 2.32, length: 4.82, height: 2.03, tonnes: 27, comOffsetY: 0, sloshFactor: 0 },
  tank: { width: 2.32, length: 4.82, height: 2.15, tonnes: 31, comOffsetY: 0.34, sloshFactor: 0.6 },
  flatrack: { width: 2.32, length: 9.82, height: 1.95, tonnes: 42, comOffsetY: -0.15, sloshFactor: 0 },
};
export const BAY_X = 3.25,
  BAY_Z = 5,
  WATER_Y = 0;
export interface VesselSpec {
  lanes: number;
  bays: number;
  width: number;
  length: number;
  deckY: number;
  sternDepth: number;
  maxRoll: number;
  maxPitch: number;
  scoreMultiplier: number;
  displacement: number;
  rollStiffness: number;
  pitchStiffness: number;
  km: number;
}
type HullParameters = Omit<VesselSpec, 'width' | 'length' | 'sternDepth'>;
function vessel(spec: HullParameters): VesselSpec {
  return { ...spec, width: spec.lanes * BAY_X + 0.18, length: spec.bays * BAY_Z + 0.18, sternDepth: 3.3 };
}
export const VESSELS: Record<VesselId, VesselSpec> = {
  magenta: vessel({
    lanes: 3,
    bays: 4,
    deckY: 1.42,
    maxRoll: 22,
    maxPitch: 14,
    scoreMultiplier: 1,
    displacement: 440,
    rollStiffness: 1200,
    pitchStiffness: 5200,
    km: 7.6,
  }),
  apus: vessel({
    lanes: 3,
    bays: 5,
    deckY: 1.6,
    maxRoll: 20,
    maxPitch: 13,
    scoreMultiplier: 1.15,
    displacement: 600,
    rollStiffness: 1560,
    pitchStiffness: 7300,
    km: 8.4,
  }),
  feeder: vessel({
    lanes: 2,
    bays: 3,
    deckY: 1.23,
    maxRoll: 24,
    maxPitch: 16,
    scoreMultiplier: 1.35,
    displacement: 300,
    rollStiffness: 875,
    pitchStiffness: 3240,
    km: 6.9,
  }),
};
export interface CargoOptions {
  mode?: CargoMode;
  vessel?: VesselId;
  difficulty?: 'cadet' | 'captain';
  dynamicSwell?: boolean;
  seed?: number;
}
export type Risk = 'balanced' | 'tilting' | 'high';
export interface PlacedCargo extends Pose {
  id: number;
  type: CargoType;
  seat: number;
}
export interface CargoGuide {
  aim: Aim;
  legal: boolean;
  risk: Risk;
  surfaceY: number;
  releaseY: number;
  velocity: XYZ;
}
export interface Weather {
  id: WeatherId;
  windKnots: number;
  windDirection: number;
  gustWarning: boolean;
  gust: boolean;
}
export type CargoEvent = {
  kind: 'drop' | 'impact' | 'splash' | 'capsize' | 'settle' | 'trim' | 'gust';
  speed?: number;
  position?: XYZ;
  seat?: number;
};
export interface CargoSnapshot {
  mode: CargoMode;
  vessel: VesselId;
  phase: 'aiming' | 'settling' | 'over';
  seat: number;
  lastDropperSeat: number | null;
  loserSeat: number | null;
  failure: 'overboard' | 'capsize-roll' | 'capsize-pitch' | null;
  reason: 'overboard' | 'capsize' | null;
  score: number;
  streak: number;
  multiplier: number;
  loaded: number;
  drops: number;
  tonnes: number;
  roll: number;
  pitch: number;
  capsizeHold: number;
  weather: Weather;
  current: CargoType;
  next: [CargoType, CargoType];
  ship: Pose;
  cargo: PlacedCargo[];
  guide: CargoGuide;
  elapsed: number;
}
