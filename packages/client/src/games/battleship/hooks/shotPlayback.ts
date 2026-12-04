import {
  AIRCRAFT_TYPES,
  normalizeShotStyle,
  type BattleshipEvent,
  type ProjectedBattleshipState,
} from '@one-games/battleship-shared';
import { strikeTiming, type ChartStrike } from '../components/shotPresentation.js';

export type BattleStrike = ChartStrike & { targetId: string };

type Shot = Extract<BattleshipEvent, { type: 'SHOT_FIRED' }>;
type Volley = { state: ProjectedBattleshipState; shot: Shot };

interface PlaybackCallbacks {
  showState: (state: ProjectedBattleshipState | null) => void;
  showStrike: (strike: BattleStrike | null) => void;
  impact: (outcome: Shot['outcome']) => void;
  result: (winnerId: string) => void;
}

/** Present live events in server order. Joining a match restores its chart immediately. */
export function createShotPlayback({ showState, showStrike, impact, result }: PlaybackCallbacks) {
  let latest: ProjectedBattleshipState | null = null;
  let active: Volley | undefined;
  const waiting: Volley[] = [];
  let impactTimer: ReturnType<typeof setTimeout> | undefined;
  let finishTimer: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    clearTimeout(impactTimer);
    clearTimeout(finishTimer);
    active = undefined;
    waiting.length = 0;
  }

  function restore(state: ProjectedBattleshipState | null) {
    cancel();
    latest = state;
    showStrike(null);
    showState(state);
  }

  function next() {
    active = waiting.shift();
    if (!active) {
      showStrike(null);
      return;
    }
    const { state, shot } = active;
    const style = normalizeShotStyle(shot.shotStyle);
    const timing = strikeTiming(style);
    const target = state.players.find((player) => player.id === shot.targetId);
    const ship = shot.sunkShipId && target?.ships.find((s) => s.id === shot.sunkShipId);
    showStrike({
      id: `${shot.targetId}/${shot.row}/${shot.col}`,
      targetId: shot.targetId,
      row: shot.row,
      col: shot.col,
      outcome: shot.outcome,
      style,
      ...(style === 'plane' ? { aircraft: AIRCRAFT_TYPES.find((id) => id === shot.aircraft) ?? 'b-52' } : {}),
      startedAt: performance.now(),
      ...(ship ? { ship } : {}),
    });
    impactTimer = setTimeout(() => {
      showState(state);
      impact(shot.outcome);
    }, timing.impact);
    finishTimer = setTimeout(() => {
      if (state.winnerId) result(state.winnerId);
      next();
    }, timing.duration);
  }

  function update(state: ProjectedBattleshipState, events: BattleshipEvent[], hidden: boolean) {
    const shot = events.find((event): event is Shot => event.type === 'SHOT_FIRED');
    if (shot) {
      const priorTarget = latest?.players.find((p) => p.id === shot.targetId);
      if (priorTarget?.incomingShots.some((s) => s.row === shot.row && s.col === shot.col)) return;
    }
    if (hidden || !shot || latest?.phase !== 'BATTLE') {
      restore(state);
      if (!hidden && events.some((event) => event.type === 'GAME_OVER') && state.winnerId) {
        result(state.winnerId);
      }
      return;
    }
    latest = state;
    waiting.push({ state, shot });
    if (!active) next();
  }

  return { update, restore, catchUp: () => restore(latest), cancel };
}
