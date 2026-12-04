import { generateShipNames, type ShipNames } from './shipNames.js';
import { resolveAircraftChoice, resolveShotStyleChoice } from './shotStyle.js';
import { getShipCells, validateFleetPlacement } from './placement.js';
import {
  DEFAULT_GRID_SIZE,
  FLEET_SPEC,
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
  type BattleshipAction,
  type BattleshipEvent,
  type BattleshipPlayerState,
  type BattleshipSettings,
  type BattleshipState,
  type DispatchResult,
  type PlacedShip,
  type ShotOutcome,
} from './types.js';

export const DEFAULT_BATTLESHIP_SETTINGS: BattleshipSettings = {
  gridSize: DEFAULT_GRID_SIZE,
  bonusTurnOnHit: true,
  turnTimeSeconds: 30,
  placementTimeSeconds: 60,
};

export function createInitialState(
  players: [
    { id: string; name: string; isBot: boolean },
    { id: string; name: string; isBot: boolean },
  ],
  settings?: Partial<BattleshipSettings>,
  startingPlayerIndex: 0 | 1 = 0,
  shipNames = generateShipNames()
): BattleshipState {
  const mergedSettings: BattleshipSettings = {
    ...DEFAULT_BATTLESHIP_SETTINGS,
    ...settings,
  };
  const gridSize =
    Number.isInteger(mergedSettings.gridSize) &&
    mergedSettings.gridSize >= MIN_GRID_SIZE &&
    mergedSettings.gridSize <= MAX_GRID_SIZE
      ? mergedSettings.gridSize
      : DEFAULT_GRID_SIZE;
  mergedSettings.gridSize = gridSize;

  const makePlayer = (p: { id: string; name: string; isBot: boolean }, names: ShipNames): BattleshipPlayerState => ({
    id: p.id,
    name: p.name,
    isBot: p.isBot,
    isPlacementReady: false,
    shipNames: { ...names },
    ships: [],
    incomingShots: [],
    stats: {
      shotsFired: 0,
      shotsHit: 0,
    },
  });

  return {
    gridSize,
    phase: 'PLACEMENT',
    settings: mergedSettings,
    players: [makePlayer(players[0], shipNames[0]), makePlayer(players[1], shipNames[1])],
    activePlayerIndex: startingPlayerIndex,
    turnNumber: 1,
    winnerId: null,
    winReason: null,
  };
}

export function dispatch(
  state: BattleshipState,
  action: BattleshipAction,
  rng: () => number = Math.random
): DispatchResult {
  if (state.phase === 'GAME_OVER') {
    return { ok: false, error: 'Game is already over' };
  }

  switch (action.type) {
    case 'PLACE_FLEET':
      return handlePlaceFleet(state, action);
    case 'FIRE_SHOT':
      return handleFireShot(state, action, rng);
    case 'SURRENDER':
      return handleSurrender(state, action.playerId);
    default:
      return { ok: false, error: 'Unknown action' };
  }
}

function handlePlaceFleet(
  state: BattleshipState,
  action: Extract<BattleshipAction, { type: 'PLACE_FLEET' }>
): DispatchResult {
  if (state.phase !== 'PLACEMENT') {
    return { ok: false, error: 'Fleet placement is only allowed during PLACEMENT phase' };
  }

  const playerIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (playerIdx === -1) {
    return { ok: false, error: 'Player not found in match' };
  }

  const validation = validateFleetPlacement(action.ships, state.gridSize, FLEET_SPEC);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const updatedPlayers: [BattleshipPlayerState, BattleshipPlayerState] = [
    { ...state.players[0] },
    { ...state.players[1] },
  ];
  updatedPlayers[playerIdx] = {
    ...updatedPlayers[playerIdx],
    ships: validation.ships,
    isPlacementReady: true,
  };

  const events: BattleshipEvent[] = [{ type: 'FLEET_PLACED', playerId: action.playerId }];
  const bothReady = updatedPlayers[0].isPlacementReady && updatedPlayers[1].isPlacementReady;

  const nextState: BattleshipState = {
    ...state,
    players: updatedPlayers,
    phase: bothReady ? 'BATTLE' : 'PLACEMENT',
  };

  if (bothReady) {
    events.push({
      type: 'BATTLE_STARTED',
      activePlayerId: updatedPlayers[state.activePlayerIndex].id,
    });
  }

  return { ok: true, state: nextState, events };
}

function handleFireShot(
  state: BattleshipState,
  action: Extract<BattleshipAction, { type: 'FIRE_SHOT' }>,
  rng: () => number
): DispatchResult {
  if (state.phase !== 'BATTLE') {
    return { ok: false, error: 'Cannot fire outside BATTLE phase' };
  }

  const activePlayer = state.players[state.activePlayerIndex];
  if (activePlayer.id !== action.playerId) {
    return { ok: false, error: 'Not your turn' };
  }

  const { row, col } = action;
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    row >= state.gridSize ||
    col < 0 ||
    col >= state.gridSize
  ) {
    return { ok: false, error: 'Shot coordinates out of bounds' };
  }

  const targetIdx: 0 | 1 = state.activePlayerIndex === 0 ? 1 : 0;
  const targetPlayer = state.players[targetIdx];

  if (targetPlayer.incomingShots.some((s) => s.row === row && s.col === col)) {
    return { ok: false, error: 'Cell has already been fired upon' };
  }

  let hitShipId: PlacedShip['id'] | undefined;
  let sunkShipId: PlacedShip['id'] | undefined;

  const nextTargetShips = targetPlayer.ships.map((ship) => {
    const cells = getShipCells(ship.origin, ship.length, ship.orientation);
    const isHit = cells.some((c) => c.row === row && c.col === col);
    if (!isHit) return ship;

    hitShipId = ship.id;
    const nextHits = ship.hits + 1;
    const nextSunk = nextHits >= ship.length;
    if (nextSunk) {
      sunkShipId = ship.id;
    }
    return {
      ...ship,
      hits: nextHits,
      isSunk: nextSunk,
    };
  });

  const outcome: ShotOutcome = sunkShipId ? 'sunk' : hitShipId ? 'hit' : 'miss';
  const isHitOutcome = outcome === 'hit' || outcome === 'sunk';

  const nextTargetPlayer: BattleshipPlayerState = {
    ...targetPlayer,
    ships: nextTargetShips,
    incomingShots: [
      ...targetPlayer.incomingShots,
      {
        row,
        col,
        outcome,
        ...(sunkShipId ? { sunkShipId } : {}),
        turnNumber: state.turnNumber,
      },
    ],
  };

  const nextShooter: BattleshipPlayerState = {
    ...activePlayer,
    stats: {
      shotsFired: activePlayer.stats.shotsFired + 1,
      shotsHit: activePlayer.stats.shotsHit + (isHitOutcome ? 1 : 0),
    },
  };

  const nextPlayers: [BattleshipPlayerState, BattleshipPlayerState] = [
    state.activePlayerIndex === 0 ? nextShooter : nextTargetPlayer,
    state.activePlayerIndex === 1 ? nextShooter : nextTargetPlayer,
  ];

  const shotStyle = resolveShotStyleChoice(action.shotStyle, rng);
  const events: BattleshipEvent[] = [
    {
      type: 'SHOT_FIRED',
      shotStyle,
      ...(shotStyle === 'plane' ? { aircraft: resolveAircraftChoice(action.aircraft, rng) } : {}),
      shooterId: activePlayer.id,
      targetId: targetPlayer.id,
      row,
      col,
      outcome,
      ...(sunkShipId ? { sunkShipId } : {}),
    },
  ];

  if (sunkShipId) {
    events.push({
      type: 'SHIP_SUNK',
      ownerId: targetPlayer.id,
      shipId: sunkShipId,
    });
  }

  const allTargetSunk = nextTargetShips.length > 0 && nextTargetShips.every((s) => s.isSunk);

  if (allTargetSunk) {
    events.push({
      type: 'GAME_OVER',
      winnerId: activePlayer.id,
      reason: 'ALL_SHIPS_SUNK',
    });
    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        phase: 'GAME_OVER',
        winnerId: activePlayer.id,
        winReason: 'ALL_SHIPS_SUNK',
        lastShot: {
          shooterId: activePlayer.id,
          targetId: targetPlayer.id,
          row,
          col,
          outcome,
          ...(sunkShipId ? { sunkShipId } : {}),
        },
      },
      events,
    };
  }

  const keepTurn = isHitOutcome && state.settings.bonusTurnOnHit;
  const nextActiveIndex: 0 | 1 = keepTurn ? state.activePlayerIndex : targetIdx;

  return {
    ok: true,
    state: {
      ...state,
      players: nextPlayers,
      activePlayerIndex: nextActiveIndex,
      turnNumber: state.turnNumber + 1,
      lastShot: {
        shooterId: activePlayer.id,
        targetId: targetPlayer.id,
        row,
        col,
        outcome,
        ...(sunkShipId ? { sunkShipId } : {}),
      },
    },
    events,
  };
}

function handleSurrender(state: BattleshipState, playerId: string): DispatchResult {
  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx === -1) {
    return { ok: false, error: 'Player not found in match' };
  }
  const winner = state.players[playerIdx === 0 ? 1 : 0];
  return {
    ok: true,
    state: {
      ...state,
      phase: 'GAME_OVER',
      winnerId: winner.id,
      winReason: 'SURRENDER',
    },
    events: [
      {
        type: 'GAME_OVER',
        winnerId: winner.id,
        reason: 'SURRENDER',
      },
    ],
  };
}
