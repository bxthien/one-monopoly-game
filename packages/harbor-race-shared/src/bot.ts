import { FINISH, TRACK, TRACK_KINDS, trackIndex } from './board.js';
import { legalMoves, moveRace } from './engine.js';
import type { RaceMove, RacePlayer, RaceShip, RaceState } from './types.js';

// Estimate the chance of a direct attack from the other captains before the next turn.
// Count each rival's possible sums once, even if two of its ships threaten the same tile.
function danger(state: RaceState, captain: RacePlayer, ship: RaceShip) {
  const index = trackIndex(captain.team, ship.progress);
  if (
    index === null ||
    ship.shield ||
    ['gate', 'safe'].includes(TRACK_KINDS[index]) ||
    captain.ships.some((other) => other.id !== ship.id && other.progress === ship.progress)
  )
    return 0;
  let safeChance = 1;
  for (const rival of state.players) {
    if (rival.id === captain.id) continue;
    const sums = new Set<number>();
    for (const other of rival.ships) {
      const from = trackIndex(rival.team, other.progress);
      if (from === null) continue;
      const steps = (index - from + TRACK.length) % TRACK.length;
      if (steps > 0 && other.progress + steps < TRACK.length) sums.add(steps);
    }
    let chance = 0;
    for (const steps of sums) {
      if (state.options.diceCount === 1) chance += steps <= 6 ? 1 / 6 : 0;
      else if (steps >= 2 && steps <= 12) chance += (6 - Math.abs(7 - steps)) / 36;
    }
    safeChance *= 1 - chance;
  }
  return 1 - safeChance;
}

export function chooseBotMove(state: RaceState): RaceMove | null {
  const captain = state.players[state.activeIndex];
  let choice: RaceMove | null = null;
  let best = -Infinity;
  for (const move of legalMoves(state)) {
    const future = moveRace(state, move.id);
    const owner = future.players[state.activeIndex];
    const ship = owner.ships.find((s) => s.id === move.shipId)!;
    const oldShip = captain.ships[ship.slot];
    let score = (move.to - Math.max(0, move.from)) * 1.6 + move.to * 0.23;
    if (move.kind === 'launch') score += 17;
    if (move.from < TRACK.length && move.to >= TRACK.length) score += 25;
    if (move.to === FINISH) score += 90;
    if (future.winnerId) score += 1000;
    for (const event of future.events) {
      if (event.type === 'capture') {
        const victim = state.players.flatMap((p) => p.ships).find((s) => s.id === event.targetShipId)!;
        score += 30 + victim.progress * 0.6;
      } else if (event.type === 'shield') score += 10;
      else if (event.type === 'shield-break') score += 5;
    }
    score += danger(state, captain, oldShip) * (24 + Math.max(0, oldShip.progress));
    score -= danger(future, owner, ship) * (24 + ship.progress);
    if (
      trackIndex(owner.team, move.to) !== null &&
      owner.ships.some((other) => other.id !== ship.id && other.progress === ship.progress)
    )
      score += 6;
    if (score > best) {
      best = score;
      choice = move;
    }
  }
  return choice;
}
