import {
  FLEET_SPEC,
  type BattleshipPlayerState,
  type BattleshipState,
  type EnemyShipSummary,
  type ProjectedBattleshipPlayerState,
  type ProjectedBattleshipState,
} from './types.js';

function buildEnemySummary(player: BattleshipPlayerState): EnemyShipSummary[] {
  if (player.ships.length === 0) {
    return FLEET_SPEC.map((spec) => ({
      id: spec.id,
      length: spec.length,
      isSunk: false,
    }));
  }
  return player.ships.map((ship) => ({
    id: ship.id,
    length: ship.length,
    isSunk: ship.isSunk,
  }));
}

export function projectStateForPlayer(
  state: BattleshipState,
  viewerId: string
): ProjectedBattleshipState {
  const projectPlayer = (player: BattleshipPlayerState): ProjectedBattleshipPlayerState => {
    const names = player.shipNames ? { shipNames: { ...player.shipNames } } : {};
    if (player.id === viewerId) {
      return {
        ...player,
        ...names,
        ships: player.ships.map((s) => ({ ...s, origin: { ...s.origin } })),
        incomingShots: player.incomingShots.map((shot) => ({ ...shot })),
        stats: { ...player.stats },
      };
    }

    const revealAll = state.phase === 'GAME_OVER';
    return {
      ...player,
      ...names,
      ships: revealAll
        ? player.ships.map((s) => ({ ...s, origin: { ...s.origin } }))
        : player.ships.filter((s) => s.isSunk).map((s) => ({ ...s, origin: { ...s.origin } })),
      incomingShots: player.incomingShots.map((shot) => ({ ...shot })),
      stats: { ...player.stats },
      enemyFleetSummary: buildEnemySummary(player),
    };
  };

  return {
    ...state,
    settings: { ...state.settings },
    players: [projectPlayer(state.players[0]), projectPlayer(state.players[1])],
    ...(state.lastShot ? { lastShot: { ...state.lastShot } } : {}),
  };
}
