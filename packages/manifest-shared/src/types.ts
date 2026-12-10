export const colors = ['magenta', 'teal', 'amber', 'cobalt'] as const;
export type CardColor = (typeof colors)[number];
export type CardKind = number | 'skip' | 'reverse' | 'two' | 'wild' | 'four';
export interface ManifestCard {
  id: number;
  color: CardColor | null;
  kind: CardKind;
}
export interface ManifestRules {
  race: boolean;
  stacking: boolean;
  jump: boolean;
  sevenZero: boolean;
  chaos: boolean;
  timer: number;
}
export const defaultRules: ManifestRules = {
  race: false,
  stacking: true,
  jump: false,
  sevenZero: false,
  chaos: false,
  timer: 20,
};
export type BotLevel = 'cadet' | 'admiral';
export type Move =
  | { type: 'lane'; color: CardColor }
  | { type: 'play'; card: number; color?: CardColor; target?: number }
  | { type: 'draw' | 'pass' | 'one' | 'catch' | 'challenge' | 'timeout' };
export type EventKind =
  | 'deal'
  | 'play'
  | 'draw'
  | 'pass'
  | 'one'
  | 'catch'
  | 'challengeWon'
  | 'challengeLost'
  | 'skip'
  | 'reverse'
  | 'two'
  | 'four'
  | 'wild'
  | 'swap'
  | 'rotate';
export interface ManifestEvent {
  kind: EventKind;
  seat: number;
  target?: number;
  amount?: number;
}
export interface ManifestState {
  rules: ManifestRules;
  seed: number;
  stock: ManifestCard[];
  discard: ManifestCard[];
  hands: ManifestCard[][];
  turn: number;
  direction: number;
  color: CardColor;
  pending: number;
  challenged: { offender: number; bluff: boolean } | null;
  drawn: number | null;
  called: number[];
  openingWild: boolean;
  vulnerable: number | null;
  phase: 'play' | 'round' | 'finished';
  scores: number[];
  round: number;
  winner: number | null;
  event: ManifestEvent;
  revision: number;
  turnNumber: number;
  passes: number;
}
export interface ProjectedManifestState
  extends Omit<
    ManifestState,
    'hands' | 'seed' | 'stock' | 'discard' | 'challenged' | 'drawn'
  > {
  hand: ManifestCard[];
  counts: number[];
  stockCount: number;
  top: ManifestCard;
  canChallenge: boolean;
  drawn: boolean;
  playable: number[];
  standings: number[];
  penalties: number[] | null;
}
