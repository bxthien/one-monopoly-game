import {
  colors,
  defaultRules,
  type ManifestRules,
  type ManifestState,
  type ManifestCard,
  type CardKind,
  type Move,
  type ProjectedManifestState,
  type CardColor,
} from './types.js';
export function createDeck() {
  const cards: ManifestCard[] = [];
  function add(color: CardColor | null, kind: CardKind) {
    cards.push({ id: cards.length, color, kind });
  }
  for (const c of colors) {
    add(c, 0);
    for (let n = 0; n < 2; n++) {
      for (let v = 1; v <= 9; v++) add(c, v);
      add(c, 'reverse');
      add(c, 'skip');
      add(c, 'two');
    }
  }
  for (let i = 0; i < 4; i++) {
    add(null, 'wild');
    add(null, 'four');
  }
  return cards;
}
type RandomIndex = (limit: number) => number;
function shuffle(s: ManifestState, deck: ManifestCard[], pick?: RandomIndex) {
  for (let i = deck.length - 1; i > 0; i--) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    const j = pick ? pick(i + 1) : Math.floor((s.seed / 2 ** 32) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}
function step(s: ManifestState, i = s.turn, n = 1) {
  return (i + n * s.direction + s.hands.length * 2) % s.hands.length;
}
export function dealGame(
  players: number,
  rules: ManifestRules = defaultRules,
  seed = 1,
  previous?: ManifestState,
  pick?: RandomIndex,
): ManifestState {
  if (!Number.isInteger(players) || players < 2 || players > 6)
    throw Error('seats');
  const turn = previous ? ((previous.winner ?? 0) + 1) % players : 0;
  const s: ManifestState = {
    rules: { ...rules },
    seed,
    stock: createDeck(),
    discard: [],
    hands: Array.from({ length: players }, () => []),
    turn,
    direction: 1,
    color: 'magenta',
    pending: 0,
    challenged: null,
    drawn: null,
    called: [],
    openingWild: false,
    vulnerable: null,
    phase: 'play',
    scores: previous?.scores.slice() ?? Array(players).fill(0),
    round: (previous?.round ?? 0) + 1,
    winner: null,
    event: { kind: 'deal', seat: turn },
    revision: (previous?.revision ?? 0) + 1,
    turnNumber: 0,
    passes: 0,
  };
  shuffle(s, s.stock, pick);
  for (let c = 0; c < 7; c++) for (const h of s.hands) h.push(s.stock.pop()!);
  while (s.stock.at(-1)!.kind === 'four') {
    shuffle(s, s.stock, pick);
  }
  const top = s.stock.pop()!;
  s.discard.push(top);
  s.openingWild = top.kind === 'wild';
  s.color = top.color ?? colors[s.seed % 4];
  if (top.kind === 'two') s.pending = 2;
  if (top.kind === 'reverse') {
    s.direction = -1;
    s.turn = step(s);
  }
  if (top.kind === 'skip') s.turn = step(s);
  return s;
}
function take(s: ManifestState, i: number, n: number, pick?: RandomIndex) {
  const drawn: ManifestCard[] = [];
  while (drawn.length < n) {
    if (!s.stock.length) {
      if (s.discard.length === 1) break;
      s.stock = s.discard.splice(0, s.discard.length - 1);
      shuffle(s, s.stock, pick);
    }
    const c = s.stock.pop()!;
    s.hands[i].push(c);
    drawn.push(c);
  }
  return drawn;
}
export function penalty(c: ManifestCard) {
  return typeof c.kind === 'number' ? c.kind : c.color ? 20 : 50;
}
const points = (h: ManifestCard[]) => h.reduce((v, c) => v + penalty(c), 0);
export function computeStandings(s: ManifestState) {
  return s.hands
    .map((_, i) => i)
    .sort(
      (a, b) =>
        (s.rules.race ? s.scores[b] - s.scores[a] : 0) ||
        Number(b === s.winner) - Number(a === s.winner) ||
        points(s.hands[a]) - points(s.hands[b]) ||
        a - b,
    );
}
function finish(s: ManifestState, winner: number) {
  s.winner = winner;
  s.scores[winner] += s.hands.reduce(
    (n, h, i) => (i === winner ? n : n + points(h)),
    0,
  );
  s.phase = s.rules.race && s.scores[winner] < 200 ? 'round' : 'finished';
  s.vulnerable = null;
}
function match(s: ManifestState, c: ManifestCard) {
  return !c.color || c.color === s.color || c.kind === s.discard.at(-1)!.kind;
}
export function getPlayableCardIds(s: ManifestState, i: number) {
  if (s.phase !== 'play' || s.openingWild || !s.hands[i]) return [];
  const top = s.discard.at(-1)!;
  return s.hands[i]
    .filter((c) => {
      if (i !== s.turn)
        return (
          s.rules.jump &&
          !s.pending &&
          s.drawn === null &&
          c.color === top.color &&
          c.kind === top.kind
        );
      if (s.pending) return s.rules.stacking && c.kind === top.kind;
      return (s.drawn === null || s.drawn === c.id) && match(s, c);
    })
    .map((c) => c.id);
}
function endTurn(s: ManifestState, to: number) {
  s.turn = to;
  s.drawn = null;
  s.called = [];
  s.turnNumber++;
}
export function applyMove(
  state: ManifestState,
  i: number,
  move: Move,
  pick?: RandomIndex,
): ManifestState {
  if (state.phase !== 'play' || !Number.isInteger(i) || !state.hands[i])
    throw Error('turn');
  const s = structuredClone(state);
  s.revision++;
  const hand = s.hands[i];
  if (s.openingWild) {
    if (i !== s.turn || (move.type !== 'lane' && move.type !== 'timeout'))
      throw Error('lane');
    if (move.type === 'lane') {
      if (!colors.includes(move.color)) throw Error('color');
      s.color = move.color;
    }
    s.openingWild = false;
    s.event = { kind: 'wild', seat: i };
    s.turnNumber++;
    return s;
  }
  if (move.type === 'catch') {
    if (s.vulnerable === null || s.vulnerable === i) throw Error('catch');
    const target = s.vulnerable;
    const amount = take(s, target, 2, pick).length;
    s.vulnerable = null;
    s.event = { kind: 'catch', seat: i, target, amount };
    return s;
  }
  if (move.type === 'one') {
    if (
      hand.length !== 2 ||
      s.called.includes(i) ||
      !getPlayableCardIds(s, i).length
    )
      throw Error('one');
    s.called.push(i);
    s.event = { kind: 'one', seat: i };
    return s;
  }
  if (move.type !== 'play' && s.turn !== i) throw Error('turn');
  s.vulnerable = null;
  if (move.type === 'play') {
    if (!getPlayableCardIds(s, i).includes(move.card)) throw Error('card');
    const c = hand.find((c) => c.id === move.card)!;
    if (!c.color && !colors.includes(move.color!)) throw Error('color');
    if (
      c.kind === 7 &&
      s.rules.sevenZero &&
      hand.length > 1 &&
      (!Number.isInteger(move.target) ||
        !s.hands[move.target!] ||
        move.target === i)
    )
      throw Error('target');
    const bluff = hand.some((card) => card.color === s.color);
    hand.splice(hand.indexOf(c), 1);
    s.discard.push(c);
    s.color = c.color ?? move.color!;
    s.challenged = null;
    s.passes = 0;
    if (hand.length === 1 && !s.called.includes(i)) s.vulnerable = i;
    s.event = { kind: typeof c.kind === 'string' ? c.kind : 'play', seat: i };
    let distance = 1;
    switch (c.kind) {
      case 'skip':
        distance = 2;
        break;
      case 'reverse':
        s.direction *= -1;
        if (s.hands.length === 2) distance = 2;
        break;
      case 'two':
      case 'four':
        s.pending += c.kind === 'two' ? 2 : 4;
        s.event.amount = s.pending;
        if (c.kind === 'four' && !s.rules.stacking)
          s.challenged = { offender: i, bluff };
        break;
      case 7:
        if (s.rules.sevenZero && hand.length) {
          const j = move.target!;
          [s.hands[i], s.hands[j]] = [s.hands[j], hand];
          s.event = { kind: 'swap', seat: i, target: j };
          if (s.vulnerable === i) s.vulnerable = j;
        }
        break;
      case 0:
        if (s.rules.sevenZero && hand.length) {
          const old = s.hands.slice();
          old.forEach((h, j) => (s.hands[step(s, j)] = h));
          s.event.kind = 'rotate';
          if (s.vulnerable !== null) s.vulnerable = step(s, s.vulnerable);
        }
        break;
    }
    endTurn(s, step(s, i, distance));
    if (!hand.length && !s.challenged) {
      if (s.pending) {
        take(s, s.turn, s.pending, pick);
        s.pending = 0;
      }
      finish(s, i);
    }
    return s;
  }
  if (move.type === 'challenge') {
    const challenge = s.challenged;
    if (!challenge) throw Error('challenge');
    const won = challenge.bluff,
      target = won ? challenge.offender : i;
    const amount = take(s, target, s.pending + (won ? 0 : 2), pick).length;
    s.event = {
      kind: won ? 'challengeWon' : 'challengeLost',
      seat: i,
      target,
      amount,
    };
    s.pending = 0;
    s.challenged = null;
    endTurn(s, won ? i : step(s));
    if (!s.hands[challenge.offender].length) finish(s, challenge.offender);
    return s;
  }
  if (move.type === 'pass' || (move.type === 'timeout' && s.drawn !== null)) {
    if (s.drawn === null) throw Error('pass');
    s.event = { kind: 'pass', seat: i };
    endTurn(s, step(s));
    return s;
  }
  if (move.type !== 'draw' && move.type !== 'timeout') throw Error('move');
  if (
    s.drawn !== null ||
    (move.type === 'draw' && !s.pending && getPlayableCardIds(s, i).length)
  )
    throw Error('draw');
  const offender = s.challenged?.offender;
  let drawn = take(s, i, s.pending || 1, pick);
  if (!s.pending && s.rules.chaos)
    while (drawn.length && !match(s, drawn.at(-1)!)) {
      const more = take(s, i, 1, pick);
      if (!more.length) break;
      drawn.push(...more);
    }
  s.event = { kind: 'draw', seat: i, amount: drawn.length };
  const last = drawn.at(-1);
  if (!s.pending && move.type !== 'timeout' && last && match(s, last)) {
    s.drawn = last.id;
    s.turnNumber++;
  } else endTurn(s, step(s));
  s.challenged = null;
  s.pending = 0;
  s.passes = drawn.length ? 0 : s.passes + 1;
  if (offender !== undefined && !s.hands[offender].length) finish(s, offender);
  else if (
    s.passes >= s.hands.length &&
    !s.hands.some((h) => h.some((c) => match(s, c)))
  )
    finish(
      s,
      s.hands
        .map((_, n) => n)
        .sort((a, b) => points(s.hands[a]) - points(s.hands[b]))[0],
    );
  return s;
}
export function project(s: ManifestState, i: number): ProjectedManifestState {
  const { stock, discard, hands, seed, drawn, challenged, ...visible } = s;
  return {
    ...visible,
    stockCount: stock.length,
    top: discard.at(-1)!,
    counts: hands.map((h) => h.length),
    hand: hands[i],
    drawn: drawn !== null,
    canChallenge: i === s.turn && !!challenged,
    playable: getPlayableCardIds(s, i),
    standings: s.phase === 'play' ? [] : computeStandings(s),
    penalties: s.phase === 'play' ? null : hands.map(points),
  };
}
