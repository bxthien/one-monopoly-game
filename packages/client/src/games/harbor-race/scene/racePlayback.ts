import {
  FINISH,
  progressCell,
  type Cell,
  type ConcreteCaptureStyle,
  type RaceState,
  type Team,
} from '@one-games/harbor-race-shared';

interface StepBase {
  shipId: string;
  team: Team;
  duration: number;
}
export type RaceStep =
  | (StepBase & {
      kind: 'launch' | 'sail' | 'current' | 'whirlpool';
      from: Cell;
      to: Cell;
      finalProgress: number;
    })
  | (StepBase & {
      kind: 'capture';
      targetId: string;
      cell: Cell;
      home: Cell;
      style: ConcreteCaptureStyle;
    })
  | (StepBase & { kind: 'dock' | 'win' | 'shield' | 'shield-break'; cell: Cell });

/** Replay authoritative cell destinations. A bounce can visit a cell twice in one throw. */
export function raceSteps(state: RaceState): RaceStep[] {
  const steps: RaceStep[] = [];
  for (const event of state.events) {
    const captain = state.players.find((p) => p.id === event.playerId);
    if (!captain) continue;
    const ship = 'shipId' in event ? captain.ships.find((s) => s.id === event.shipId) : undefined;
    const team = captain.team;
    if (
      ship &&
      (event.type === 'move' ||
        event.type === 'launch' ||
        event.type === 'current' ||
        event.type === 'whirlpool')
    ) {
      let from = progressCell(team, event.from, ship.slot);
      for (const [i, to] of event.path.entries()) {
        const kind = event.type === 'move' ? 'sail' : event.type;
        const duration =
          kind === 'launch' ? 560 : kind === 'whirlpool' ? 390 : kind === 'current' ? 190 : 205;
        steps.push({
          kind,
          shipId: ship.id,
          team,
          from,
          to,
          duration,
          finalProgress: i === event.path.length - 1 ? event.to : 0,
        });
        from = to;
      }
    } else if (ship && event.type === 'capture') {
      const victim = state.players.find((p) => p.id === event.targetPlayerId);
      const piece = victim?.ships.find((s) => s.id === event.targetShipId);
      if (victim && piece)
        steps.push({
          kind: 'capture',
          shipId: ship.id,
          team,
          targetId: piece.id,
          cell: event.cell,
          home: progressCell(victim.team, -1, piece.slot),
          style: event.style,
          duration: 1470,
        });
    } else if (
      ship &&
      (event.type === 'dock' || event.type === 'shield' || event.type === 'shield-break')
    ) {
      steps.push({
        kind: event.type,
        shipId: ship.id,
        team,
        cell: event.cell,
        duration: event.type === 'dock' ? 660 : 240,
      });
    } else if (event.type === 'win') {
      const finished = [...steps].reverse().find((s) => s.kind === 'dock' && s.team === team);
      steps.push({
        kind: 'win',
        shipId: finished?.shipId ?? captain.ships[0].id,
        team,
        cell: progressCell(team, FINISH),
        duration: 1650,
      });
    }
  }
  return steps;
}

export interface PlaybackSink {
  settle(state: RaceState): void;
  begin(step: RaceStep): void;
  pose(step: RaceStep, progress: number): void;
}
interface Batch {
  state: RaceState;
  steps: RaceStep[];
}

/** Snap on initial/reconnected snapshots. Subsequent revisions are a FIFO, even across AI turns. */
export function createRacePlayback(sink: PlaybackSink) {
  const queue: Batch[] = [];
  let revision = -1,
    elapsed = 0,
    index = 0,
    started = false,
    roster = '';
  const reset = () => {
    queue.length = 0;
    index = 0;
    elapsed = 0;
    started = false;
  };
  return {
    sync(state: RaceState) {
      const players = state.players.map((p) => p.id).join('|');
      if (players === roster && state.revision < revision && state.revision > 0) return;
      if (
        revision < 0 ||
        players !== roster ||
        state.revision < revision ||
        state.revision > revision + 1 ||
        queue.length >= 24
      ) {
        reset();
        sink.settle(state);
      } else if (state.revision !== revision) {
        const steps = raceSteps(state);
        if (queue.length || steps.length) queue.push({ state, steps });
        else sink.settle(state);
      }
      revision = state.revision;
      roster = players;
    },
    tick(milliseconds: number, fast: boolean, reduced: boolean) {
      let budget = Math.max(0, milliseconds) * (fast ? 4.5 : queue.length > 3 ? 2.4 : 1);
      // Reduced motion preserves the order of impacts and finishes without traversing the board.
      while (queue.length) {
        const batch = queue[0],
          step = batch.steps[index];
        if (!step) {
          sink.settle(batch.state);
          queue.shift();
          index = 0;
          continue;
        }
        if (!started) {
          sink.begin(step);
          started = true;
        }
        const duration = reduced
          ? step.kind === 'capture' || step.kind === 'win'
            ? 165
            : 0
          : step.duration;
        const used = Math.min(budget, Math.max(0, duration - elapsed));
        elapsed += used;
        budget -= used;
        sink.pose(step, duration > 0 ? elapsed / duration : 1);
        if (elapsed < duration) break;
        elapsed = 0;
        index++;
        started = false;
      }
    },
    busy: () => queue.length > 0,
    clear: reset,
  };
}
