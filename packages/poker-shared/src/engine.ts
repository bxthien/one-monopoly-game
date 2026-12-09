import {
  deck,
  shuffle,
  defaults,
  type BotPersonality,
  type PokerState,
  type PokerAction,
  type TableOptions,
  type PublicPokerState,
  type SidePot,
} from './types.js';
import { evaluate } from './evaluator.js';
export function createTable(
  players: { name: string; bot?: BotPersonality | null }[],
  options: Partial<TableOptions> = {},
): PokerState {
  if (players.length < 2 || players.length > 6) throw Error('seats');
  const rules = { ...defaults, ...options };
  return {
    options: rules,
    seats: players.map((p) => ({
      name: p.name,
      bot: p.bot ?? null,
      chips: rules.stack,
      holeCards: [],
      folded: false,
      bet: 0,
      total: 0,
      actedAt: null,
      wins: 0,
      biggest: 0,
      best: -1,
    })),
    phase: 'lobby',
    board: [],
    deck: [],
    dealer: -1,
    sb: -1,
    bb: -1,
    actor: -1,
    hand: 0,
    blind: rules.blind,
    price: 0,
    lastFullRaiseSize: rules.blind,
    allInRunout: false,
    contested: false,
    payouts: [],
    pots: [],
  };
}
function next(s: PokerState, from: number, ok: (i: number) => boolean) {
  for (let n = 1; n <= s.seats.length; n++) {
    const i = (from + n) % s.seats.length;
    if (ok(i)) return i;
  }
  return -1;
}
function pay(s: PokerState, i: number, amount: number) {
  const seat = s.seats[i],
    v = Math.min(amount, seat.chips);
  seat.chips -= v;
  seat.bet += v;
  seat.total += v;
}
export function startHand(
  state: PokerState,
  chooseIndex = (n: number) => Math.floor(Math.random() * n),
) {
  if (!['lobby', 'showdown'].includes(state.phase)) throw Error('active');
  const s = structuredClone(state);
  if (s.options.rebuy)
    s.seats.forEach((p) => {
      if (!p.chips) p.chips = s.options.stack;
    });
  const alive = s.seats.filter((p) => p.chips > 0).length;
  if (alive < 2) throw Error('champion');
  delete s.lastAction;
  s.deck = shuffle(deck(), chooseIndex);
  s.board = [];
  s.pots = [];
  s.payouts = [];
  s.phase = 'preflop';
  s.allInRunout = false;
  s.contested = false;
  s.blind =
    s.options.blind *
    2 **
      Math.min(
        16,
        s.options.escalation ? Math.floor(s.hand / s.options.escalation) : 0,
      );
  s.hand++;
  for (const p of s.seats) {
    p.folded = !p.chips;
    p.holeCards = p.folded ? [] : [s.deck.pop()!, s.deck.pop()!];
    p.bet = 0;
    p.total = 0;
    p.actedAt = null;
  }
  const active = (i: number) => !s.seats[i].folded;
  s.dealer = next(s, s.dealer, active);
  s.sb = alive === 2 ? s.dealer : next(s, s.dealer, active);
  s.bb = next(s, s.sb, active);
  pay(s, s.sb, s.blind / 2);
  pay(s, s.bb, s.blind);
  s.price = s.lastFullRaiseSize = s.blind;
  return schedule(s, s.bb);
}
// A bet above every opposing contribution was never called.
function returnUncalled(s: PokerState) {
  const ordered = [...s.seats].sort((a, b) => b.bet - a.bet),
    extra = ordered[0].bet - ordered[1].bet;
  if (extra > 0) {
    ordered[0].bet -= extra;
    ordered[0].total -= extra;
    ordered[0].chips += extra;
  }
}
export function computeSidePots(s: {
  seats: { total: number; folded: boolean }[];
}): SidePot[] {
  let last = 0;
  return [...new Set(s.seats.map((p) => p.total).filter(Boolean))]
    .sort((a, b) => a - b)
    .map((level) => {
      const contributors = s.seats
        .map((p, i) => (p.total >= level ? i : -1))
        .filter((i) => i >= 0);
      const amount = (level - last) * contributors.length;
      last = level;
      return {
        amount,
        eligible: contributors.filter((i) => !s.seats[i].folded),
      };
    });
}
export function resolveShowdown(state: PokerState): PokerState {
  const s = structuredClone(state);
  returnUncalled(s);
  s.phase = 'showdown';
  s.actor = -1;
  s.allInRunout = false;
  s.contested = s.seats.filter((p) => !p.folded).length > 1;
  s.pots = computeSidePots(s);
  s.payouts = s.seats.map(() => 0);
  const ranks = s.seats.map((p) => evaluate([...p.holeCards, ...s.board]));
  for (const pot of s.pots) {
    const high = Math.max(...pot.eligible.map((i) => ranks[i].strength));
    const winners = pot.eligible
      .filter((i) => ranks[i].strength === high)
      .sort(
        (a, b) =>
          ((a - s.dealer + 5 * s.seats.length - 1) % s.seats.length) -
          ((b - s.dealer + 5 * s.seats.length - 1) % s.seats.length),
      );
    winners.forEach((i, n) => {
      s.payouts[i] +=
        Math.floor(pot.amount / winners.length) +
        Number(n < pot.amount % winners.length);
    });
  }
  s.seats.forEach((p, i) => {
    p.chips += s.payouts[i];
    if (s.payouts[i] > p.total) {
      p.wins++;
      p.biggest = Math.max(p.biggest, s.payouts[i]);
    }
    if (!p.folded && s.contested) p.best = Math.max(p.best, ranks[i].strength);
    p.bet = 0;
  });
  return s;
}
export function advanceStreet(state: PokerState): PokerState {
  if (state.phase === 'river') return resolveShowdown(state);
  const s = structuredClone(state);
  returnUncalled(s);
  s.phase =
    s.phase === 'preflop' ? 'flop' : s.phase === 'flop' ? 'turn' : 'river';
  s.deck.pop();
  s.board.push(...s.deck.splice(-(s.phase === 'flop' ? 3 : 1)));
  s.price = 0;
  s.lastFullRaiseSize = s.blind;
  s.seats.forEach((p) => {
    p.bet = 0;
    p.actedAt = null;
  });
  return schedule(s, s.dealer);
}
function schedule(s: PokerState, after: number): PokerState {
  const live = s.seats.filter((p) => !p.folded);
  if (live.length === 1) return resolveShowdown(s);
  const betting = live.filter((p) => p.chips);
  if (
    betting.length <= 1 &&
    (!betting.length ||
      betting[0].bet >=
        Math.min(
          s.price,
          Math.max(...live.filter((p) => p !== betting[0]).map((p) => p.bet)),
        ))
  ) {
    if (s.phase === 'river') return resolveShowdown(s);
    returnUncalled(s);
    s.actor = -1;
    s.allInRunout = true;
    return s;
  }
  s.actor = next(s, after, (i) => {
    const p = s.seats[i];
    return !p.folded && p.chips > 0 && (p.actedAt === null || p.bet < s.price);
  });
  return s.actor < 0 ? advanceStreet(s) : s;
}
export function getLegalActions(
  s: Pick<PokerState, 'actor' | 'price' | 'lastFullRaiseSize'> & {
    seats: Pick<
      PokerState['seats'][number],
      'actedAt' | 'bet' | 'chips' | 'folded'
    >[];
  },
  i: number,
) {
  const p = s.seats[i],
    active = i === s.actor && !!p;
  const owed = active ? Math.max(0, s.price - p.bet) : 0,
    max = p ? p.chips + p.bet : 0,
    min = s.price + s.lastFullRaiseSize;
  const reopen =
    p && (p.actedAt === null || s.price - p.actedAt >= s.lastFullRaiseSize);
  const canRaise = !!(
    active &&
    reopen &&
    max > s.price &&
    s.seats.some((q, j) => j !== i && !q.folded && q.chips > 0)
  );
  return {
    active,
    owed,
    call: Math.min(p?.chips ?? 0, owed),
    max,
    min,
    canRaise,
    allin: active && (max <= s.price || canRaise),
  };
}
export function applyAction(
  state: PokerState,
  i: number,
  a: PokerAction,
): PokerState {
  const legal = getLegalActions(state, i);
  if (!legal.active) throw Error('turn');
  const s = structuredClone(state),
    p = s.seats[i];
  switch (a.type) {
    case 'fold':
      p.folded = true;
      break;
    case 'check':
      if (legal.owed) throw Error('check');
      break;
    case 'call':
      pay(s, i, legal.call);
      break;
    case 'allin':
    case 'raise': {
      const target = a.type === 'raise' ? a.to : legal.max;
      if (
        !Number.isSafeInteger(target) ||
        target > legal.max ||
        target <= p.bet ||
        (!legal.canRaise && !(a.type === 'allin' && legal.max <= s.price)) ||
        (target < legal.min && target !== legal.max)
      )
        throw Error('raise');
      pay(s, i, target - p.bet);
      const delta = target - s.price;
      if (delta >= s.lastFullRaiseSize) s.lastFullRaiseSize = delta;
      s.price = Math.max(target, s.price);
      break;
    }
    default:
      throw Error('action');
  }
  s.lastAction = {
    seat: i,
    type: a.type,
    sequence: (s.lastAction?.sequence ?? 0) + 1,
  };
  p.actedAt = s.price;
  return schedule(s, i);
}
export function sanitizeStateForSeat(
  state: PokerState,
  i: number,
): PublicPokerState {
  const { deck: _deck, ...s } = state;
  return {
    ...s,
    seats: s.seats.map((p, j) => ({
      ...p,
      holeCards:
        i === j || (!p.folded && (s.allInRunout || s.contested))
          ? p.holeCards
          : null,
    })),
  };
}
