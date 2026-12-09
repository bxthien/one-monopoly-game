export type Suit = 's' | 'h' | 'd' | 'c';
export type Rank = number;
export interface Card {
  rank: Rank;
  suit: Suit;
}
export const categories = [
  'High card',
  'One pair',
  'Two pair',
  'Three of a kind',
  'Straight',
  'Flush',
  'Full house',
  'Four of a kind',
  'Straight flush',
  'Royal flush',
] as const;
export type HandCategory = (typeof categories)[number];
export interface EvaluatedHand {
  strength: number;
  category: HandCategory;
  indices: number[];
}
export const personalities = [
  'professor',
  'shark',
  'rock',
  'wildcard',
  'station',
] as const;
export type BotPersonality = (typeof personalities)[number];
export type TableTheme = 'emerald' | 'obsidian' | 'burgundy';
export type CardBackStyle = 'emerald' | 'obsidian' | 'crimson';
export interface TableOptions {
  stack: number;
  blind: number;
  escalation: number;
  timer: number;
  seats: number;
  rebuy: boolean;
}
export const defaults: TableOptions = {
  stack: 2500,
  blind: 20,
  escalation: 0,
  timer: 25,
  seats: 6,
  rebuy: false,
};
export type PokerAction =
  | { type: 'fold' | 'check' | 'call' | 'allin' }
  | { type: 'raise'; to: number };
export type Phase =
  | 'lobby'
  | 'preflop'
  | 'flop'
  | 'turn'
  | 'river'
  | 'showdown';
export interface SeatState {
  name: string;
  bot: BotPersonality | null;
  chips: number;
  holeCards: Card[];
  folded: boolean;
  bet: number;
  total: number;
  actedAt: number | null;
  wins: number;
  biggest: number;
  best: number;
}
export interface SidePot {
  amount: number;
  eligible: number[];
}
export interface PokerState {
  lastAction?: { seat: number; type: PokerAction['type']; sequence: number };
  options: TableOptions;
  seats: SeatState[];
  phase: Phase;
  board: Card[];
  deck: Card[];
  dealer: number;
  sb: number;
  bb: number;
  hand: number;
  blind: number;
  price: number;
  lastFullRaiseSize: number;
  actor: number;
  allInRunout: boolean;
  contested: boolean;
  payouts: number[];
  pots: SidePot[];
}
export type PublicPokerState = Omit<PokerState, 'deck' | 'seats'> & {
  seats: (Omit<SeatState, 'holeCards'> & { holeCards: Card[] | null })[];
};
export function deck(): Card[] {
  return (['s', 'h', 'd', 'c'] as Suit[]).flatMap((suit) =>
    Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2 })),
  );
}
export function shuffle<T>(cards: T[], chooseIndex: (limit: number) => number) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = chooseIndex(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
