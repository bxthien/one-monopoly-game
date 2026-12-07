import { FINISH, progressCell, teamsForCount, TRACK, TRACK_KINDS, trackIndex } from './board.js';
import {
  CAPTURE_STYLES,
  DEFAULT_OPTIONS,
  TEAMS,
  type CaptureStyle,
  type ConcreteCaptureStyle,
  type RaceAward,
  type RaceMove,
  type RaceOptions,
  type RacePlayer,
  type RacePlayerInput,
  type RaceShip,
  type RaceState,
  type Team,
} from './types.js';

export function createRace(players: readonly RacePlayerInput[], options: Partial<RaceOptions> = {}): RaceState {
  const seating = teamsForCount(players.length);
  const rules = { ...DEFAULT_OPTIONS, ...options };
  if (
    !['classic', 'quick'].includes(rules.mode) ||
    ![1, 2].includes(rules.diceCount) ||
    !['exact', 'bounce'].includes(rules.finish)
  )
    throw new Error('Unknown race settings.');
  const reserved = new Set<Team>();
  const ids = new Set<string>();
  for (const p of players) {
    if (typeof p.id !== 'string' || !p.id.trim() || ids.has(p.id))
      throw new Error('Captain IDs must be unique.');
    ids.add(p.id);
    if (p.team !== undefined) {
      if (!TEAMS.includes(p.team) || reserved.has(p.team)) throw new Error('A team may have only one captain.');
      reserved.add(p.team);
    }
  }
  if (players.length === 2 && reserved.size === 1) {
    const chosen = [...reserved][0];
    seating.unshift(TEAMS[(TEAMS.indexOf(chosen) + 2) % TEAMS.length]);
  }
  const available = [...new Set([...seating, ...TEAMS])].filter((team) => !reserved.has(team));
  return {
    options: rules,
    players: players.map((p) => {
      const team = p.team ?? available.shift()!;
      return {
        id: p.id,
        name: p.name,
        isBot: p.isBot ?? false,
        team,
        ships: Array.from({ length: rules.mode === 'quick' ? 2 : 4 }, (_, slot) => ({
          id: `${team}-${slot + 1}`,
          slot,
          progress: -1,
          shield: false,
        })),
        stats: { knockouts: 0, currents: 0, storms: 0 },
      };
    }),
    activeIndex: 0,
    phase: 'roll',
    revision: 0,
    turn: 1,
    consecutiveSixes: 0,
    dice: [],
    events: [],
    winnerId: null,
  };
}

/** A rival stack blocks passage and landing, including on a gate or an anchorage. */
function enemyBlockades(state: RaceState, racer: RacePlayer): Set<number> {
  const blocked = new Set<number>();
  for (const rival of state.players) {
    if (rival.id === racer.id) continue;
    const seen = new Set<number>();
    for (const ship of rival.ships) {
      const index = trackIndex(rival.team, ship.progress);
      if (index === null) continue;
      if (seen.has(index)) blocked.add(index);
      seen.add(index);
    }
  }
  return blocked;
}

interface SailingPlan {
  ship: RaceShip;
  primary: number[];
  forced: number[];
  effect?: 'current' | 'whirlpool';
  move: RaceMove;
}
function plans(state: RaceState): SailingPlan[] {
  if (state.phase !== 'move') return [];
  const captain = state.players[state.activeIndex];
  const blockades = enemyBlockades(state, captain);
  const blocked = (step: number) => {
    const index = trackIndex(captain.team, step);
    return index !== null && blockades.has(index);
  };
  const total = state.dice.reduce((sum, die) => sum + die, 0);
  const result: SailingPlan[] = [];
  for (const ship of captain.ships) {
    const from = ship.progress;
    if (from === FINISH || (from === -1 && !state.dice.includes(6))) continue;
    let distance = total;
    if (from >= 0 && from + total > FINISH && state.options.finish === 'exact') {
      // At the pier, one matching die may dock a two-dice ship whose total overshoots.
      // This keeps the final one-pip berth reachable without a second move choice.
      if (state.options.diceCount !== 2 || !state.dice.includes(FINISH - from)) continue;
      distance = FINISH - from;
    }
    // Visiting the lighthouse midway through a bounce does not dock the ship.
    const primary =
      from === -1
        ? [0]
        : Array.from({ length: distance }, (_, n) => {
            const progress = from + n + 1;
            return progress > FINISH ? 2 * FINISH - progress : progress;
          });
    if (primary.some(blocked)) continue;
    const landing = primary[primary.length - 1];
    const index = trackIndex(captain.team, landing);
    const kind = index === null ? undefined : TRACK_KINDS[index];
    const effect = kind === 'current' || kind === 'whirlpool' ? kind : undefined;
    const forced: number[] = [];
    if (effect) {
      const delta = effect === 'current' ? 3 : -2;
      for (let n = 1; n <= Math.abs(delta); n++) {
        const step = landing + n * Math.sign(delta);
        if (step < 0 || step > FINISH || blocked(step)) break;
        forced.push(step);
      }
    }
    const to = forced.at(-1) ?? landing;
    const path = [...primary, ...forced].map((step) => progressCell(captain.team, step, ship.slot));
    result.push({
      ship,
      primary,
      forced,
      effect,
      move: { id: ship.id, shipId: ship.id, kind: from < 0 ? 'launch' : 'sail', from, landing, to, path },
    });
  }
  return result;
}

export function legalMoves(state: RaceState): RaceMove[] {
  return plans(state).map((plan) => plan.move);
}

/** Called only on the fresh state allocated for this command. Dice stay visible until the next roll. */
function endRoll(state: RaceState, bonus: boolean) {
  if (bonus) state.events.push({ type: 'bonus-roll', playerId: state.players[state.activeIndex].id });
  else {
    state.activeIndex = (state.activeIndex + 1) % state.players.length;
    state.consecutiveSixes = 0;
  }
  state.turn++;
  state.phase = 'roll';
}

export function rollRace(state: RaceState, dice: readonly number[]): RaceState {
  if (state.phase !== 'roll') throw new Error('A roll is unavailable in this phase.');
  if (
    !Array.isArray(dice) ||
    dice.length !== state.options.diceCount ||
    !Array.from(dice).every((die) => Number.isInteger(die) && die >= 1 && die <= 6)
  )
    throw new Error('Invalid dice for this race.');
  const playerId = state.players[state.activeIndex].id;
  const six = dice.includes(6);
  const next: RaceState = {
    ...state,
    revision: state.revision + 1,
    phase: 'move',
    dice: [...dice],
    consecutiveSixes: six ? state.consecutiveSixes + 1 : 0,
    events: [{ type: 'roll', playerId, dice: [...dice] }],
  };
  if (next.consecutiveSixes >= 3) {
    next.events.push({ type: 'three-sixes', playerId });
    endRoll(next, false);
  } else if (!plans(next).length) {
    next.events.push({ type: 'pass', playerId });
    endRoll(next, six);
  }
  return next;
}

function captureStyle(state: RaceState, ship: RaceShip, selection: CaptureStyle): ConcreteCaptureStyle {
  if (selection !== 'random') return selection;
  // Deterministic variety keeps the same action visually identical across reconnects and replays.
  return CAPTURE_STYLES[
    (state.revision * 17 + state.turn * 7 + ship.slot * 3 + state.activeIndex) % CAPTURE_STYLES.length
  ];
}
function resolveLanding(state: RaceState, captain: RacePlayer, ship: RaceShip, style: ConcreteCaptureStyle) {
  const index = trackIndex(captain.team, ship.progress);
  if (index === null || TRACK_KINDS[index] === 'safe' || TRACK_KINDS[index] === 'gate') return;
  const cell = TRACK[index];
  for (const rival of state.players) {
    if (rival.id === captain.id) continue;
    for (const victim of rival.ships) {
      if (trackIndex(rival.team, victim.progress) !== index) continue;
      if (victim.shield) {
        // A protected survivor may share the square with its attacker.
        victim.shield = false;
        state.events.push({ type: 'shield-break', playerId: rival.id, shipId: victim.id, cell });
      } else {
        victim.progress = -1;
        captain.stats.knockouts++;
        state.events.push({
          type: 'capture',
          playerId: captain.id,
          shipId: ship.id,
          targetPlayerId: rival.id,
          targetShipId: victim.id,
          cell,
          style,
        });
      }
    }
  }
}

export function moveRace(state: RaceState, moveId: string, style: CaptureStyle = 'random'): RaceState {
  if (state.phase !== 'move') throw new Error('Roll before choosing a ship.');
  if (style !== 'random' && !CAPTURE_STYLES.includes(style)) throw new Error('Unknown knockout style.');
  const plan = plans(state).find((option) => option.move.id === moveId);
  if (!plan) throw new Error('That ship cannot make this move.');
  const next: RaceState = {
    ...state,
    revision: state.revision + 1,
    events: [],
    players: state.players.map((p) => ({ ...p, stats: { ...p.stats }, ships: p.ships.map((s) => ({ ...s })) })),
  };
  const captain = next.players[next.activeIndex];
  const ship = captain.ships[plan.ship.slot];
  const selected = captureStyle(next, ship, style);
  const { move } = plan;
  ship.progress = move.landing;
  next.events.push({
    type: move.kind === 'launch' ? 'launch' : 'move',
    playerId: captain.id,
    shipId: ship.id,
    from: move.from,
    to: move.landing,
    path: move.path.slice(0, plan.primary.length),
  });
  resolveLanding(next, captain, ship, selected);
  const landed = trackIndex(captain.team, move.landing);
  if (landed !== null && TRACK_KINDS[landed] === 'tailwind' && !ship.shield) {
    ship.shield = true;
    next.events.push({ type: 'shield', playerId: captain.id, shipId: ship.id, cell: TRACK[landed] });
  }
  if (plan.effect) {
    // Resolve one terrain effect per roll. A surge stops short of a rival blockade.
    captain.stats[plan.effect === 'current' ? 'currents' : 'storms']++;
    ship.progress = move.to;
    next.events.push({
      type: plan.effect,
      playerId: captain.id,
      shipId: ship.id,
      from: move.landing,
      to: move.to,
      path: move.path.slice(plan.primary.length),
    });
    if (move.to !== move.landing) resolveLanding(next, captain, ship, selected);
  }
  if (ship.progress === FINISH) {
    ship.shield = false;
    next.events.push({
      type: 'dock',
      playerId: captain.id,
      shipId: ship.id,
      cell: progressCell(captain.team, FINISH),
    });
    if (captain.ships.every((s) => s.progress === FINISH)) {
      next.phase = 'finished';
      next.winnerId = captain.id;
      next.events.push({ type: 'win', playerId: captain.id });
      return next;
    }
  }
  endRoll(next, next.dice.includes(6));
  return next;
}

export function raceAwards(state: RaceState): RaceAward[] {
  const categories = [
    ['most-knockouts', 'knockouts'],
    ['wave-rider', 'currents'],
    ['storm-survivor', 'storms'],
  ] as const;
  return categories.map(([id, stat]) => {
    const score = Math.max(...state.players.map((p) => p.stats[stat]));
    return {
      id,
      score,
      playerIds: score ? state.players.filter((p) => p.stats[stat] === score).map((p) => p.id) : [],
    };
  });
}
