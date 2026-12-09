import { getLegalActions } from './engine.js';
import { categories, type PokerAction, type PokerState } from './types.js';
import { evaluate } from './evaluator.js';
export function botAction(s: PokerState, random = Math.random): PokerAction {
  const i = s.actor,
    p = s.seats[i],
    l = getLegalActions(s, i),
    [a, b] = p.holeCards;
  const aggression = {
    professor: 0.48,
    shark: 0.75,
    rock: 0.25,
    wildcard: 0.9,
    station: 0.12,
  }[p.bot ?? 'professor'];
  const pot = s.seats.reduce((sum, q) => sum + q.total, 0),
    odds = l.call / (pot + l.call),
    cards = [a, b, ...s.board];
  const flushDraw =
    cards.some((c) => cards.filter((x) => x.suit === c.suit).length === 4) &&
    s.board.length < 5;
  const ranks = new Set(cards.map((c) => c.rank));
  if (ranks.has(14)) ranks.add(1);
  const straightDraw =
    s.board.length < 5 &&
    Array.from({ length: 10 }, (_, i) => i + 1).some(
      (low) =>
        Array.from({ length: 5 }, (_, n) => low + n).filter((rank) =>
          ranks.has(rank),
        ).length === 4,
    );
  const spr = p.chips / Math.max(s.blind, pot);
  let power = s.board.length
    ? 0.16 +
      categories.indexOf(evaluate(cards).category) * 0.17 +
      Number(flushDraw) * 0.16 +
      Number(straightDraw) * 0.08
    : (a.rank + b.rank) / 43 +
      Number(a.rank === b.rank) * 0.38 +
      Number(a.suit === b.suit) * 0.08;
  power += Number(i === s.dealer) * 0.065;
  if (
    l.canRaise &&
    random() < aggression * (power > 0.6 ? 0.63 : 0.11) &&
    p.chips > l.call
  ) {
    const target = Math.min(
      l.max,
      Math.max(l.min, s.price + Math.round(pot * (0.4 + aggression * 0.45))),
    );
    return spr < 1.2 && power > 0.72
      ? { type: 'allin' }
      : { type: 'raise', to: target };
  }
  if (
    l.owed &&
    power + aggression * 0.12 + random() * 0.18 < odds + 0.19 &&
    p.bot !== 'station'
  )
    return { type: 'fold' };
  return { type: l.owed ? 'call' : 'check' };
}
