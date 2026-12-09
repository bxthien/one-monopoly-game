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

export function isLaunchRoll(dice: readonly number[], options: RaceOptions): boolean {
  if (options.launchRule === 'one-six') {
    return dice.includes(1) || dice.includes(6);
  }
  return dice.includes(6);
}

/**
 * In Vietnamese Cờ Cá Ngựa finish rules:
 * - Each of the 6 pier slots (progress 52..57 => slots 1..6) holds at most 1 ship.
 * - A 4-ship team must fill slots 6, 5, 4, 3 (progress 57, 56, 55, 54).
 * - A 2-ship team must fill slots 6, 5 (progress 57, 56).
 * - A ship is locked/settled only once it sits inside the winning top-N range AND every slot above it is occupied.
 */
export function isShipSettled(ships: readonly RaceShip[], ship: RaceShip): boolean {
  const minWinProgress = FINISH - ships.length + 1;
  if (ship.progress < minWinProgress) return false;
  const occupied = new Set(ships.map((s) => s.progress));
  for (let p = ship.progress + 1; p <= FINISH; p++) {
    if (!occupied.has(p)) return false;
  }
  return true;
}

export function hasAllShipsDocked(ships: readonly RaceShip[]): boolean {
  const minWinProgress = FINISH - ships.length + 1;
  const uniqueWinning = new Set(
    ships.filter((s) => s.progress >= minWinProgress && s.progress <= FINISH).map((s) => s.progress),
  );
  return uniqueWinning.size === ships.length;
}

export function createRace(players: readonly RacePlayerInput[], options: Partial<RaceOptions> = {}): RaceState {
  const seating = teamsForCount(players.length);
  const rules: RaceOptions = { ...DEFAULT_OPTIONS, ...options };
  if (
    !['classic', 'quick'].includes(rules.mode) ||
    ![1, 2].includes(rules.diceCount) ||
    !['exact', 'bounce'].includes(rules.finish) ||
    !['one-six', 'six'].includes(rules.launchRule) ||
    typeof rules.boardEvents !== 'boolean' ||
    typeof rules.knockoutBonus !== 'boolean'
  ) {
    throw new Error('Unknown race settings.');
  }
  const reserved = new Set<Team>();
  const ids = new Set<string>();
  for (const p of players) {
    if (typeof p.id !== 'string' || !p.id.trim() || ids.has(p.id)) {
      throw new Error('Captain IDs must be unique.');
    }
    ids.add(p.id);
    if (p.team !== undefined) {
      if (!TEAMS.includes(p.team) || reserved.has(p.team)) {
        throw new Error('A team may have only one captain.');
      }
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

interface TrackOccupant {
  playerId: string;
  shipId: string;
}

function outerOccupancy(state: RaceState): Map<number, TrackOccupant[]> {
  const map = new Map<number, TrackOccupant[]>();
  for (const player of state.players) {
    for (const ship of player.ships) {
      const index = trackIndex(player.team, ship.progress);
      if (index === null) continue;
      const list = map.get(index) ?? [];
      list.push({ playerId: player.id, shipId: ship.id });
      map.set(index, list);
    }
  }
  return map;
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
  const outer = outerOccupancy(state);
  const canLaunch = isLaunchRoll(state.dice, state.options);
  const total = state.dice.reduce((sum, die) => sum + die, 0);
  const eventsOn = state.options.boardEvents;

  const hasAnyShipAt = (step: number, ignoreShipId: string): boolean => {
    if (step >= TRACK.length) {
      return captain.ships.some((s) => s.id !== ignoreShipId && s.progress === step);
    }
    const idx = trackIndex(captain.team, step);
    if (idx === null) return false;
    const occ = outer.get(idx);
    return !!occ && occ.some((entry) => entry.shipId !== ignoreShipId);
  };

  const hasAllyAt = (step: number, ignoreShipId: string): boolean => {
    if (step >= TRACK.length) {
      return captain.ships.some((s) => s.id !== ignoreShipId && s.progress === step);
    }
    const idx = trackIndex(captain.team, step);
    if (idx === null) return false;
    const occ = outer.get(idx);
    return !!occ && occ.some((entry) => entry.playerId === captain.id && entry.shipId !== ignoreShipId);
  };

  const rivalAt = (step: number): TrackOccupant | null => {
    const idx = trackIndex(captain.team, step);
    if (idx === null) return null;
    const occ = outer.get(idx);
    if (!occ) return null;
    return occ.find((entry) => entry.playerId !== captain.id) ?? null;
  };

  const canLandOn = (step: number, shipId: string): boolean => {
    if (hasAllyAt(step, shipId)) return false;
    const idx = trackIndex(captain.team, step);
    if (idx !== null) {
      const rival = rivalAt(step);
      if (rival && eventsOn && TRACK_KINDS[idx] === 'safe') return false;
    }
    return true;
  };

  const result: SailingPlan[] = [];
  for (const ship of captain.ships) {
    const from = ship.progress;
    // Already locked in its final top-N pier slot -> no further moves needed
    if (isShipSettled(captain.ships, ship)) continue;
    if (from === -1 && !canLaunch) continue;

    // Highest open top pier slot for this team (6, then 5, then 4, then 3...)
    let ceiling = FINISH;
    while (ceiling >= TRACK.length && hasAllyAt(ceiling, ship.id)) {
      ceiling--;
    }

    let distance = total;
    if (from >= 0 && from + total > ceiling) {
      if (state.options.diceCount === 2 && ceiling > from && state.dice.includes(ceiling - from)) {
        // In 2-dice mode, a single matching die docks cleanly into the highest open pier slot
        distance = ceiling - from;
      } else if (state.options.finish === 'exact') {
        continue;
      }
    }

    const primary =
      from === -1
        ? [0]
        : Array.from({ length: distance }, (_, n) => {
            const progress = from + n + 1;
            return progress > ceiling ? 2 * ceiling - progress : progress;
          });

    // Strict Cờ Cá Ngựa rule: CANNOT jump over ANY ship (rival OR teammate) on intermediate squares!
    let pathBlocked = false;
    for (let i = 0; i < primary.length - 1; i++) {
      if (hasAnyShipAt(primary[i], ship.id)) {
        pathBlocked = true;
        break;
      }
    }
    if (pathBlocked) continue;

    const landing = primary[primary.length - 1];
    if (!canLandOn(landing, ship.id)) continue;

    const landingIndex = trackIndex(captain.team, landing);
    const kind = landingIndex === null || !eventsOn ? undefined : TRACK_KINDS[landingIndex];
    const effect = kind === 'current' || kind === 'whirlpool' ? kind : undefined;
    const forced: number[] = [];
    if (effect) {
      const delta = effect === 'current' ? 3 : -2;
      for (let n = 1; n <= Math.abs(delta); n++) {
        const step = landing + n * Math.sign(delta);
        if (step < 0 || step > FINISH) break;
        if (!canLandOn(step, ship.id)) break;
        forced.push(step);
        // Stop surge if we hit a rival (capture happens there)
        if (rivalAt(step)) break;
      }
    }

    const to = forced.at(-1) ?? landing;
    const captureTarget = rivalAt(landing) ?? (to !== landing ? rivalAt(to) : null);
    const path = [...primary, ...forced].map((step) => progressCell(captain.team, step, ship.slot));

    result.push({
      ship,
      primary,
      forced,
      effect,
      move: {
        id: ship.id,
        shipId: ship.id,
        kind: from < 0 ? 'launch' : 'sail',
        from,
        landing,
        to,
        path,
        willCapture: Boolean(captureTarget),
        targetShipId: captureTarget?.shipId,
      },
    });
  }
  return result;
}

export function legalMoves(state: RaceState): RaceMove[] {
  return plans(state).map((plan) => plan.move);
}

/** Called only on the fresh state allocated for this command. Dice stay visible until the next roll. */
function endRoll(state: RaceState, bonus: boolean) {
  if (bonus) {
    state.events.push({ type: 'bonus-roll', playerId: state.players[state.activeIndex].id });
  } else {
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
  ) {
    throw new Error('Invalid dice for this race.');
  }
  const playerId = state.players[state.activeIndex].id;
  const bonusDie = isLaunchRoll(dice, state.options);
  const next: RaceState = {
    ...state,
    revision: state.revision + 1,
    phase: 'move',
    dice: [...dice],
    consecutiveSixes: bonusDie ? state.consecutiveSixes + 1 : 0,
    events: [{ type: 'roll', playerId, dice: [...dice] }],
  };
  if (next.consecutiveSixes >= 3) {
    next.events.push({ type: 'three-sixes', playerId });
    endRoll(next, false);
  } else if (!plans(next).length) {
    next.events.push({ type: 'pass', playerId });
    endRoll(next, bonusDie);
  }
  return next;
}

function captureStyle(state: RaceState, ship: RaceShip, selection: CaptureStyle): ConcreteCaptureStyle {
  if (selection !== 'random') return selection;
  return CAPTURE_STYLES[
    (state.revision * 17 + state.turn * 7 + ship.slot * 3 + state.activeIndex) % CAPTURE_STYLES.length
  ];
}

function resolveLanding(
  state: RaceState,
  captain: RacePlayer,
  ship: RaceShip,
  style: ConcreteCaptureStyle,
): boolean {
  const index = trackIndex(captain.team, ship.progress);
  if (index === null) return false;
  if (state.options.boardEvents && TRACK_KINDS[index] === 'safe') return false;
  const cell = TRACK[index];
  let captured = false;
  for (const rival of state.players) {
    if (rival.id === captain.id) continue;
    for (const victim of rival.ships) {
      if (trackIndex(rival.team, victim.progress) !== index) continue;
      victim.progress = -1;
      victim.shield = false;
      captain.stats.knockouts++;
      captured = true;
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
  return captured;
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
    players: state.players.map((p) => ({
      ...p,
      stats: { ...p.stats },
      ships: p.ships.map((s) => ({ ...s })),
    })),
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

  let didCapture = resolveLanding(next, captain, ship, selected);
  let tailwindBonus = false;
  const landed = trackIndex(captain.team, move.landing);
  if (next.options.boardEvents && landed !== null && TRACK_KINDS[landed] === 'tailwind') {
    tailwindBonus = true;
  }

  if (plan.effect && next.options.boardEvents) {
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
    if (move.to !== move.landing) {
      if (resolveLanding(next, captain, ship, selected)) didCapture = true;
    }
  }

  if (isShipSettled(captain.ships, ship)) {
    ship.shield = false;
    next.events.push({
      type: 'dock',
      playerId: captain.id,
      shipId: ship.id,
      cell: progressCell(captain.team, ship.progress),
    });
    if (hasAllShipsDocked(captain.ships)) {
      next.phase = 'finished';
      next.winnerId = captain.id;
      next.events.push({ type: 'win', playerId: captain.id });
      return next;
    }
  }

  const bonusRoll =
    isLaunchRoll(next.dice, next.options) ||
    (next.options.knockoutBonus && didCapture) ||
    tailwindBonus;
  endRoll(next, bonusRoll);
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
