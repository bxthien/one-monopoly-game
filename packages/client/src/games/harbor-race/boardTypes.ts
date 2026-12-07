import type { RaceState } from '@one-games/harbor-race-shared';

export interface RaceBoardProps {
  state: RaceState;
  selectedShipId?: string | null;
  selectableShipIds?: readonly string[];
  onSelectShip?: (id: string) => void;
  view?: '3d' | '2d';
  follow?: boolean;
  reducedMotion?: boolean;
  fast?: boolean;
  soundEnabled?: boolean;
  onVictoryReady?: () => void;
  className?: string;
}
