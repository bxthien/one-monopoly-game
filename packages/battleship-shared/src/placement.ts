import {
  DEFAULT_GRID_SIZE,
  FLEET_SPEC,
  MAX_GRID_SIZE,
  MIN_GRID_SIZE,
  type Coord,
  type Orientation,
  type PlacedShip,
  type ShipId,
  type ShipPlacementInput,
  type ShipSpec,
} from './types.js';

export function getShipCells(origin: Coord, length: number, orientation: Orientation): Coord[] {
  const cells: Coord[] = [];
  for (let i = 0; i < length; i++) {
    cells.push({
      row: orientation === 'V' ? origin.row + i : origin.row,
      col: orientation === 'H' ? origin.col + i : origin.col,
    });
  }
  return cells;
}

export function validateFleetPlacement(
  inputs: ReadonlyArray<ShipPlacementInput>,
  gridSize: number = DEFAULT_GRID_SIZE,
  fleetSpec: readonly ShipSpec[] = FLEET_SPEC
): { valid: true; ships: PlacedShip[] } | { valid: false; error: string } {
  if (!Number.isInteger(gridSize) || gridSize < MIN_GRID_SIZE || gridSize > MAX_GRID_SIZE) {
    return { valid: false, error: `Invalid grid size: ${gridSize}` };
  }
  if (!Array.isArray(inputs) || inputs.length !== fleetSpec.length) {
    return { valid: false, error: `Expected ${fleetSpec.length} ships` };
  }

  const specById = new Map<ShipId, ShipSpec>(fleetSpec.map((spec) => [spec.id, spec]));
  const seenIds = new Set<ShipId>();
  const occupied = new Set<string>();
  const placedShips: PlacedShip[] = [];

  for (const input of inputs) {
    if (!input || !specById.has(input.id)) {
      return { valid: false, error: `Unknown ship id: ${String(input?.id)}` };
    }
    if (seenIds.has(input.id)) {
      return { valid: false, error: `Duplicate ship id: ${input.id}` };
    }
    if (input.orientation !== 'H' && input.orientation !== 'V') {
      return { valid: false, error: `Invalid orientation for ${input.id}` };
    }
    if (
      !input.origin ||
      !Number.isInteger(input.origin.row) ||
      !Number.isInteger(input.origin.col)
    ) {
      return { valid: false, error: `Invalid origin for ${input.id}` };
    }

    seenIds.add(input.id);
    const spec = specById.get(input.id)!;
    const cells = getShipCells(input.origin, spec.length, input.orientation);

    for (const cell of cells) {
      if (cell.row < 0 || cell.row >= gridSize || cell.col < 0 || cell.col >= gridSize) {
        return { valid: false, error: `Ship ${input.id} extends outside the ${gridSize}x${gridSize} grid` };
      }
      const key = `${cell.row},${cell.col}`;
      if (occupied.has(key)) {
        return { valid: false, error: `Ship ${input.id} overlaps another ship` };
      }
      occupied.add(key);
    }

    placedShips.push({
      id: spec.id,
      length: spec.length,
      origin: { row: input.origin.row, col: input.origin.col },
      orientation: input.orientation,
      hits: 0,
      isSunk: false,
    });
  }

  return { valid: true, ships: placedShips };
}

export function generateRandomFleet(
  gridSize: number = DEFAULT_GRID_SIZE,
  fleetSpec: readonly ShipSpec[] = FLEET_SPEC,
  rng: () => number = Math.random
): PlacedShip[] {
  const occupied = new Set<string>();
  const result: PlacedShip[] = [];

  for (const spec of fleetSpec) {
    let placed: PlacedShip | null = null;

    // Try random positions first
    for (let attempt = 0; attempt < 200; attempt++) {
      const orientation: Orientation = rng() < 0.5 ? 'H' : 'V';
      const maxRow = orientation === 'V' ? gridSize - spec.length : gridSize - 1;
      const maxCol = orientation === 'H' ? gridSize - spec.length : gridSize - 1;
      const row = Math.floor(rng() * (maxRow + 1));
      const col = Math.floor(rng() * (maxCol + 1));
      const cells = getShipCells({ row, col }, spec.length, orientation);
      if (cells.every((c) => !occupied.has(`${c.row},${c.col}`))) {
        for (const c of cells) occupied.add(`${c.row},${c.col}`);
        placed = {
          id: spec.id,
          length: spec.length,
          origin: { row, col },
          orientation,
          hits: 0,
          isSunk: false,
        };
        break;
      }
    }

    // Deterministic fallback scan if random attempts collided
    if (!placed) {
      outer: for (const orientation of ['H', 'V'] as const) {
        const maxRow = orientation === 'V' ? gridSize - spec.length : gridSize - 1;
        const maxCol = orientation === 'H' ? gridSize - spec.length : gridSize - 1;
        for (let row = 0; row <= maxRow; row++) {
          for (let col = 0; col <= maxCol; col++) {
            const cells = getShipCells({ row, col }, spec.length, orientation);
            if (cells.every((c) => !occupied.has(`${c.row},${c.col}`))) {
              for (const c of cells) occupied.add(`${c.row},${c.col}`);
              placed = {
                id: spec.id,
                length: spec.length,
                origin: { row, col },
                orientation,
                hits: 0,
                isSunk: false,
              };
              break outer;
            }
          }
        }
      }
    }

    if (!placed) {
      throw new Error(`Unable to place ship ${spec.id} on ${gridSize}x${gridSize} grid`);
    }
    result.push(placed);
  }

  return result;
}
