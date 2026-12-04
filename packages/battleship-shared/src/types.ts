import type { ShipNames } from './shipNames.js';
import type { AircraftChoice, AircraftType, ShotStyle, ShotStyleChoice } from './shotStyle.js';

export type CrewId = 'kitt' | 'brine';

export const DEFAULT_GRID_SIZE = 10;
export const MIN_GRID_SIZE = 8;
export const MAX_GRID_SIZE = 15;

export const SHIP_IDS = [
  'ONE_INNOVATION',
  'ONE_APUS',
  'FEEDER_VESSEL',
  'BUNKER_BARGE',
  'PILOT_BOAT',
] as const;

export type ShipId = (typeof SHIP_IDS)[number];

export interface ShipSpec {
  id: ShipId;
  name: string;
  length: number;
}

export const FLEET_SPEC: readonly ShipSpec[] = [
  { id: 'ONE_INNOVATION', name: 'Large Container Ship', length: 5 },
  { id: 'ONE_APUS', name: 'Container Ship', length: 4 },
  { id: 'FEEDER_VESSEL', name: 'Feeder Vessel', length: 3 },
  { id: 'BUNKER_BARGE', name: 'Bunker Barge', length: 3 },
  { id: 'PILOT_BOAT', name: 'Pilot Boat', length: 2 },
] as const;

export type Orientation = 'H' | 'V';
export type BattleshipPhase = 'PLACEMENT' | 'BATTLE' | 'GAME_OVER';
export type ShotOutcome = 'miss' | 'hit' | 'sunk';

export interface Coord {
  row: number;
  col: number;
}

export interface ShipPlacementInput {
  id: ShipId;
  origin: Coord;
  orientation: Orientation;
}

export interface PlacedShip {
  id: ShipId;
  length: number;
  origin: Coord;
  orientation: Orientation;
  hits: number;
  isSunk: boolean;
}

export interface ShotRecord {
  row: number;
  col: number;
  outcome: ShotOutcome;
  sunkShipId?: ShipId;
  turnNumber: number;
}

export interface BattleshipSettings {
  gridSize: number;
  bonusTurnOnHit: boolean;
  turnTimeSeconds: 0 | 20 | 30 | 45;
  placementTimeSeconds: 0 | 60 | 90;
}

export interface BattleshipPlayerState {
  id: string;
  name: string;
  isBot: boolean;
  isPlacementReady: boolean;
  shipNames?: ShipNames;
  ships: PlacedShip[];
  incomingShots: ShotRecord[];
  stats: {
    shotsFired: number;
    shotsHit: number;
  };
}

export interface BattleshipLastShot {
  shooterId: string;
  targetId: string;
  row: number;
  col: number;
  outcome: ShotOutcome;
  sunkShipId?: ShipId;
}

export interface BattleshipState {
  gridSize: number;
  phase: BattleshipPhase;
  settings: BattleshipSettings;
  players: [BattleshipPlayerState, BattleshipPlayerState];
  activePlayerIndex: 0 | 1;
  turnNumber: number;
  winnerId: string | null;
  winReason: 'ALL_SHIPS_SUNK' | 'SURRENDER' | null;
  lastShot?: BattleshipLastShot;
}

export interface EnemyShipSummary {
  id: ShipId;
  length: number;
  isSunk: boolean;
}

export interface ProjectedBattleshipPlayerState extends BattleshipPlayerState {
  enemyFleetSummary?: EnemyShipSummary[];
}

export interface ProjectedBattleshipState extends Omit<BattleshipState, 'players'> {
  players: [ProjectedBattleshipPlayerState, ProjectedBattleshipPlayerState];
}

export type BattleshipAction =
  | {
      type: 'PLACE_FLEET';
      playerId: string;
      ships: ShipPlacementInput[];
    }
  | {
      type: 'FIRE_SHOT';
      shotStyle?: ShotStyleChoice;
      aircraft?: AircraftChoice;
      playerId: string;
      row: number;
      col: number;
    }
  | {
      type: 'SURRENDER';
      playerId: string;
    };

export type BattleshipEvent =
  | {
      type: 'FLEET_PLACED';
      playerId: string;
    }
  | {
      type: 'BATTLE_STARTED';
      activePlayerId: string;
    }
  | {
      type: 'SHOT_FIRED';
      shotStyle?: ShotStyle;
      aircraft?: AircraftType;
      shooterId: string;
      targetId: string;
      row: number;
      col: number;
      outcome: ShotOutcome;
      sunkShipId?: ShipId;
    }
  | {
      type: 'SHIP_SUNK';
      ownerId: string;
      shipId: ShipId;
    }
  | {
      type: 'GAME_OVER';
      winnerId: string;
      reason: 'ALL_SHIPS_SUNK' | 'SURRENDER';
    };

export type DispatchResult =
  | {
      ok: true;
      state: BattleshipState;
      events: BattleshipEvent[];
    }
  | {
      ok: false;
      error: string;
    };
