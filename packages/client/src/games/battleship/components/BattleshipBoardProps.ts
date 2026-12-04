import type { Coord, PlacedShip, ShotRecord } from '@one-games/battleship-shared';

import type { ChartStrike } from './shotPresentation.js';

export interface BattleshipBoardProps {
  gridSize: number;
  mode: 'placement' | 'own' | 'enemy';
  ships: PlacedShip[];
  shots: ShotRecord[];
  interactive: boolean;
  previewCells?: Array<Coord & { valid: boolean }>;
  lastShot?: Coord | null;
  strike?: ChartStrike;
  onCellClick?: (coord: Coord) => void;
  onCellHover?: (coord: Coord | null) => void;
}
