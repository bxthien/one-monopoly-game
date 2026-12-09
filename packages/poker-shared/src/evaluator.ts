import { categories, deck, type Card, type EvaluatedHand } from './types.js';
// Select rank groups directly from up to seven cards, retaining original card indices.
export function evaluate(cards: Card[]): EvaluatedHand {
  const order = cards
    .map((_, i) => i)
    .sort((a, b) => cards[b].rank - cards[a].rank);
  const groups = new Map<number, number[]>();
  for (const i of order) {
    const r = cards[i].rank;
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(i);
  }
  function straight(indices: number[]) {
    const byRank = new Map(indices.map((i) => [cards[i].rank, i]));
    if (byRank.has(14)) byRank.set(1, byRank.get(14)!);
    for (let hi = 14; hi >= 5; hi--) {
      const run = Array.from({ length: 5 }, (_, j) => byRank.get(hi - j));
      if (run.every((i) => i !== undefined)) return run as number[];
    }
    return [];
  }
  function ranked(
    cat: number,
    indices: number[],
    wheel = false,
  ): EvaluatedHand {
    let strength = cat;
    for (let i = 0; i < 5; i++)
      strength =
        strength * 15 + (wheel && i === 4 ? 1 : (cards[indices[i]]?.rank ?? 0));
    return { category: categories[cat], indices, strength };
  }
  const flush =
    cards.length >= 5
      ? ['s', 'h', 'd', 'c']
          .map((s) => order.filter((i) => cards[i].suit === s))
          .find((a) => a.length >= 5)
      : undefined;
  const seq = straight(flush ?? order);
  if (flush && seq.length)
    return ranked(
      cards[seq[0]].rank === 14 ? 9 : 8,
      seq,
      cards[seq[0]].rank === 5,
    );
  const sets = [...groups.values()].sort(
    (a, b) => b.length - a.length || cards[b[0]].rank - cards[a[0]].rank,
  );
  const [first = [], second = []] = sets;
  if (first.length === 4)
    return ranked(
      7,
      [...first, ...order.filter((i) => !first.includes(i))].slice(0, 5),
    );
  if (first.length === 3 && second.length >= 2)
    return ranked(6, [...first, ...second.slice(0, 2)]);
  if (flush) return ranked(5, flush.slice(0, 5));
  if (seq.length) return ranked(4, seq, cards[seq[0]].rank === 5);
  const core =
    first.length === 3
      ? first
      : first.length === 2
        ? [...first, ...(second.length === 2 ? second : [])]
        : [];
  return ranked(
    core.length === 4 ? 2 : core.length === 3 ? 3 : core.length === 2 ? 1 : 0,
    [...core, ...order.filter((i) => !core.includes(i))].slice(0, 5),
  );
}
export function equity(
  hands: Card[][],
  board: Card[],
  random = Math.random,
  samples = 180,
) {
  const known = [...hands.flat(), ...board],
    pool = deck().filter(
      (c) => !known.some((k) => k.suit === c.suit && k.rank === c.rank),
    );
  const wins = hands.map(() => 0),
    ties = hands.map(() => 0);
  let rounds = 0;
  const score = (extra: Card[]) => {
    const scores = hands.map(
        (h) => evaluate([...h, ...board, ...extra]).strength,
      ),
      top = Math.max(...scores),
      n = scores.filter((x) => x === top).length;
    scores.forEach((s, i) => {
      if (s === top) (n === 1 ? wins : ties)[i]++;
    });
    rounds++;
  };
  if (board.length === 5) score([]);
  else if (board.length === 4) pool.forEach((c) => score([c]));
  else
    for (let n = 0; n < samples; n++) {
      const draw = pool.slice();
      for (let i = 0; i < 5 - board.length; i++) {
        const j = i + Math.floor(random() * (draw.length - i));
        [draw[i], draw[j]] = [draw[j], draw[i]];
      }
      score(draw.slice(0, 5 - board.length));
    }
  return wins.map((n, i) => ({ win: n / rounds, tie: ties[i] / rounds }));
}
