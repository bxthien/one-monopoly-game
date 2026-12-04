import {
  getShipCells,
  type Coord,
  type ProjectedBattleshipState,
} from '@one-games/battleship-shared';

export type BotDifficulty = 'cadet' | 'captain';

const keyOf = (row: number, col: number): string => `${row},${col}`;

const ORTHOGONAL_DELTAS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function inBounds(row: number, col: number, gridSize: number): boolean {
  return row >= 0 && row < gridSize && col >= 0 && col < gridSize;
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

export function chooseBotShot(
  view: ProjectedBattleshipState,
  botId: string,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): Coord {
  const opponent = view.players.find((p) => p.id !== botId);
  if (!opponent) {
    throw new Error(`Opponent not found for bot ${botId}`);
  }

  const gridSize = view.gridSize;
  const firedMap = new Map<string, 'miss' | 'hit' | 'sunk'>();
  for (const shot of opponent.incomingShots) {
    firedMap.set(keyOf(shot.row, shot.col), shot.outcome);
  }

  const sunkCells = new Set<string>();
  for (const ship of opponent.ships) {
    for (const c of getShipCells(ship.origin, ship.length, ship.orientation)) {
      sunkCells.add(keyOf(c.row, c.col));
    }
  }

  const activeHits: Coord[] = opponent.incomingShots
    .filter((s) => (s.outcome === 'hit' || s.outcome === 'sunk') && !sunkCells.has(keyOf(s.row, s.col)))
    .map((s) => ({ row: s.row, col: s.col }));

  const unfiredCells: Coord[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (!firedMap.has(keyOf(r, c))) {
        unfiredCells.push({ row: r, col: c });
      }
    }
  }

  if (unfiredCells.length === 0) {
    throw new Error('No unfired cells remaining');
  }

  if (difficulty === 'cadet') {
    if (activeHits.length > 0) {
      const candidates: Coord[] = [];
      const seen = new Set<string>();
      for (const hit of activeHits) {
        for (const [dr, dc] of ORTHOGONAL_DELTAS) {
          const nr = hit.row + dr;
          const nc = hit.col + dc;
          const k = keyOf(nr, nc);
          if (inBounds(nr, nc, gridSize) && !firedMap.has(k) && !seen.has(k)) {
            seen.add(k);
            candidates.push({ row: nr, col: nc });
          }
        }
      }
      if (candidates.length > 0) {
        return pickRandom(candidates, rng);
      }
    }
    return pickRandom(unfiredCells, rng);
  }

  // Captain difficulty: Target mode (line lock) + Probability Heatmap
  const remainingLengths =
    opponent.enemyFleetSummary?.filter((s) => !s.isSunk).map((s) => s.length) ?? [5, 4, 3, 3, 2];

  if (activeHits.length > 0) {
    const lineTargets = findLineExtensionTargets(activeHits, firedMap, gridSize);
    if (lineTargets.length > 0) {
      return scoreAndPickBest(lineTargets, remainingLengths, firedMap, sunkCells, gridSize, rng);
    }

    const neighbors: Coord[] = [];
    const seen = new Set<string>();
    for (const hit of activeHits) {
      for (const [dr, dc] of ORTHOGONAL_DELTAS) {
        const nr = hit.row + dr;
        const nc = hit.col + dc;
        const k = keyOf(nr, nc);
        if (inBounds(nr, nc, gridSize) && !firedMap.has(k) && !seen.has(k)) {
          seen.add(k);
          neighbors.push({ row: nr, col: nc });
        }
      }
    }
    if (neighbors.length > 0) {
      return scoreAndPickBest(neighbors, remainingLengths, firedMap, sunkCells, gridSize, rng);
    }
  }

  return scoreAndPickBest(unfiredCells, remainingLengths, firedMap, sunkCells, gridSize, rng);
}

function findLineExtensionTargets(
  activeHits: Coord[],
  firedMap: Map<string, 'miss' | 'hit' | 'sunk'>,
  gridSize: number
): Coord[] {
  const activeSet = new Set(activeHits.map((h) => keyOf(h.row, h.col)));
  const targets: Coord[] = [];
  const seen = new Set<string>();

  const tryAdd = (r: number, c: number) => {
    const k = keyOf(r, c);
    if (inBounds(r, c, gridSize) && !firedMap.has(k) && !seen.has(k)) {
      seen.add(k);
      targets.push({ row: r, col: c });
    }
  };

  for (const hit of activeHits) {
    // Horizontal run
    if (activeSet.has(keyOf(hit.row, hit.col + 1)) || activeSet.has(keyOf(hit.row, hit.col - 1))) {
      let c = hit.col;
      while (activeSet.has(keyOf(hit.row, c - 1))) c--;
      tryAdd(hit.row, c - 1);
      c = hit.col;
      while (activeSet.has(keyOf(hit.row, c + 1))) c++;
      tryAdd(hit.row, c + 1);
    }
    // Vertical run
    if (activeSet.has(keyOf(hit.row + 1, hit.col)) || activeSet.has(keyOf(hit.row - 1, hit.col))) {
      let r = hit.row;
      while (activeSet.has(keyOf(r - 1, hit.col))) r--;
      tryAdd(r - 1, hit.col);
      r = hit.row;
      while (activeSet.has(keyOf(r + 1, hit.col))) r++;
      tryAdd(r + 1, hit.col);
    }
  }

  return targets;
}

function scoreAndPickBest(
  candidates: Coord[],
  remainingLengths: number[],
  firedMap: Map<string, 'miss' | 'hit' | 'sunk'>,
  sunkCells: Set<string>,
  gridSize: number,
  rng: () => number
): Coord {
  const scores = Array.from({ length: gridSize }, () => Array<number>(gridSize).fill(0));

  for (const length of remainingLengths) {
    for (const orientation of ['H', 'V'] as const) {
      const maxRow = orientation === 'V' ? gridSize - length : gridSize - 1;
      const maxCol = orientation === 'H' ? gridSize - length : gridSize - 1;
      for (let row = 0; row <= maxRow; row++) {
        for (let col = 0; col <= maxCol; col++) {
          const cells = getShipCells({ row, col }, length, orientation);
          let blocked = false;
          for (const cell of cells) {
            const k = keyOf(cell.row, cell.col);
            const outcome = firedMap.get(k);
            if (outcome === 'miss' || sunkCells.has(k)) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            for (const cell of cells) {
              if (!firedMap.has(keyOf(cell.row, cell.col))) {
                scores[cell.row][cell.col] += 1;
              }
            }
          }
        }
      }
    }
  }

  let bestScore = -1;
  let bestCells: Coord[] = [];
  for (const c of candidates) {
    const score = scores[c.row][c.col];
    if (score > bestScore) {
      bestScore = score;
      bestCells = [c];
    } else if (score === bestScore) {
      bestCells.push(c);
    }
  }

  return pickRandom(bestCells, rng);
}
