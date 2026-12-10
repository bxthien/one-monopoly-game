import { getPlayableCardIds, penalty } from './engine.js';
import {
  colors,
  type ManifestState,
  type Move,
  type BotLevel,
} from './types.js';
export function botMove(
  s: ManifestState,
  i: number,
  level: BotLevel,
  random = Math.random,
): Move {
  if (s.openingWild)
    return {
      type: 'lane',
      color: [...colors].sort(
        (a, b) =>
          s.hands[i].filter((c) => c.color === b).length -
          s.hands[i].filter((c) => c.color === a).length,
      )[0],
    };
  if (level === 'admiral' && s.vulnerable !== null && s.vulnerable !== i)
    return { type: 'catch' };
  const legal = getPlayableCardIds(s, i);
  const h = s.hands[i],
    freq = (color: string) => h.filter((c) => c.color === color).length;
  if (legal.length) {
    if (
      h.length === 2 &&
      !s.called.includes(i) &&
      (level === 'admiral' || random() < 0.8)
    )
      return { type: 'one' };
    const choices = h.filter((c) => legal.includes(c.id));
    const danger =
      s.hands[(i + s.direction + s.hands.length) % s.hands.length].length <= 2;
    const value = (c: (typeof h)[number]) =>
      (c.color ? freq(c.color) : -12) +
      penalty(c) * 0.1 +
      (danger && typeof c.kind === 'string' ? 6 : 0);
    const card =
      level === 'admiral'
        ? choices.sort((a, b) => value(b) - value(a))[0]
        : choices[Math.floor(random() * choices.length)];
    const target = s.hands
      .map((_, n) => n)
      .filter((n) => n !== i)
      .sort((a, b) => s.hands[a].length - s.hands[b].length)[0];
    return {
      type: 'play',
      card: card.id,
      color: [...colors].sort((a, b) => freq(b) - freq(a))[0],
      target,
    };
  }
  if (s.challenged && level === 'admiral' && random() < 0.35)
    return { type: 'challenge' };
  return { type: s.drawn !== null ? 'pass' : 'draw' };
}
