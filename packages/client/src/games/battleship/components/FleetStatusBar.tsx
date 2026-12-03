import React from 'react';
import type { EnemyShipSummary, PlacedShip } from '@one-games/battleship-shared';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';

interface FleetStatusBarProps {
  items: ReadonlyArray<Pick<PlacedShip | EnemyShipSummary, 'id' | 'length' | 'isSunk'>>;
}

export const FleetStatusBar: React.FC<FleetStatusBarProps> = ({ items }) => {
  const { shipName } = useBattleshipText();
  return (
    <div className="flex flex-wrap gap-1.5 mt-3">
      {items.map((ship) => (
        <div
          key={ship.id}
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
            ship.isSunk
              ? 'bg-slate-100 border-slate-200 text-slate-400 line-through'
              : 'bg-pink-50/70 border-pink-200 text-slate-800'
          }`}
        >
          <span>{shipName(ship.id)}</span>
          <span className="text-[10px] opacity-70">({ship.length})</span>
        </div>
      ))}
    </div>
  );
};
