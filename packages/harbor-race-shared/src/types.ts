export const TEAMS = ['magenta', 'teal', 'amber', 'navy'] as const;
export type Team = (typeof TEAMS)[number];
export interface Cell {
  row: number;
  col: number;
}
export type TileKind = 'water' | 'gate' | 'safe' | 'current' | 'whirlpool' | 'tailwind';
export const CAPTURE_STYLES = ['broadside', 'ram', 'crane', 'kraken', 'orca'] as const;
export type ConcreteCaptureStyle = (typeof CAPTURE_STYLES)[number];
export type CaptureStyle = ConcreteCaptureStyle | 'random';

export interface RaceOptions {
  mode: 'classic' | 'quick';
  diceCount: 1 | 2;
  finish: 'exact' | 'bounce';
  launchRule: 'one-six' | 'six';
  boardEvents: boolean;
  knockoutBonus: boolean;
}

export const DEFAULT_OPTIONS: RaceOptions = {
  mode: 'classic',
  diceCount: 1,
  finish: 'exact',
  launchRule: 'one-six',
  boardEvents: false,
  knockoutBonus: true,
};

export interface RacePlayerInput {
  id: string;
  name: string;
  team?: Team;
  isBot?: boolean;
}
export interface RaceShip {
  id: string;
  slot: number;
  progress: number;
  shield: boolean;
}
export interface RaceStats {
  knockouts: number;
  currents: number;
  storms: number;
}
export interface RacePlayer {
  id: string;
  name: string;
  team: Team;
  isBot: boolean;
  ships: RaceShip[];
  stats: RaceStats;
}
export interface RaceMove {
  id: string;
  shipId: string;
  kind: 'sail' | 'launch';
  from: number;
  landing: number;
  to: number;
  path: Cell[];
  willCapture?: boolean;
  targetShipId?: string;
}
export type RaceEvent =
  | { type: 'roll'; playerId: string; dice: number[] }
  | {
      type: 'move' | 'launch' | 'current' | 'whirlpool';
      playerId: string;
      shipId: string;
      from: number;
      to: number;
      path: Cell[];
    }
  | {
      type: 'capture';
      playerId: string;
      shipId: string;
      targetPlayerId: string;
      targetShipId: string;
      cell: Cell;
      style: ConcreteCaptureStyle;
    }
  | { type: 'shield' | 'shield-break' | 'dock'; playerId: string; shipId: string; cell: Cell }
  | { type: 'pass' | 'three-sixes' | 'bonus-roll' | 'win'; playerId: string };
export interface RaceState {
  options: RaceOptions;
  players: RacePlayer[];
  activeIndex: number;
  phase: 'roll' | 'move' | 'finished';
  revision: number;
  turn: number;
  consecutiveSixes: number;
  dice: number[];
  events: RaceEvent[];
  winnerId: string | null;
}
export interface RaceAward {
  id: 'most-knockouts' | 'wave-rider' | 'storm-survivor';
  playerIds: string[];
  score: number;
}
