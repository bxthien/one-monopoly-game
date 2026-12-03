import React from 'react';
import type { GameComponentProps } from '../../registry.js';

export const BattleshipApp: React.FC<GameComponentProps> = ({ onBackToHub }) => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-800 p-6">
      <div className="text-center space-y-3">
        <h1 className="text-2xl font-black">ONE Battleship</h1>
        {onBackToHub && (
          <button
            type="button"
            onClick={onBackToHub}
            className="px-4 py-2 rounded-lg bg-[#E1007A] text-white font-semibold"
          >
            Back to Games
          </button>
        )}
      </div>
    </div>
  );
};
