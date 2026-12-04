import React, { useMemo } from 'react';
import { getShipCells, type ShipId } from '@one-games/battleship-shared';
import type { BattleshipBoardProps } from './BattleshipBoardProps.js';
import { ShipSvg } from './ShipSvg.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { ChartStrike2D } from './ChartStrike2D.js';
import { usePendingImpact } from './usePendingImpact.js';
import { chartBeforeImpact, resolveChartStrike } from './shotPresentation.js';

const COL_LABELS = 'ABCDEFGHIJKLMNO';

export const BattleshipBoard2D: React.FC<BattleshipBoardProps> = ({
  gridSize,
  mode,
  ships,
  shipNames,
  shots,
  interactive,
  previewCells = [],
  lastShot,
  strike: incomingStrike,
  onCellClick,
  onCellHover,
}) => {
  const { pick, shipName } = useBattleshipText(shipNames);
  const outcomes = {
    hit: pick({ en: 'Hit', vi: 'Trúng', ko: '명중', zh: '命中' }),
    miss: pick({ en: 'Miss', vi: 'Trượt', ko: '빗나감', zh: '未命中' }),
    sunk: pick({ en: 'Sunk', vi: 'Đã chìm', ko: '격침', zh: '击沉' }),
  };
  const strike = useMemo(() => resolveChartStrike(incomingStrike, ships), [incomingStrike, ships]);
  const pending = usePendingImpact(strike);
  const chart = chartBeforeImpact({ ships, shots, lastShot, mode }, strike, pending);
  const shotMap = new Map<string, (typeof shots)[number]>();
  for (const s of shots) {
    shotMap.set(`${s.row},${s.col}`, s);
  }

  const previewMap = new Map<string, boolean>();
  for (const p of previewCells) {
    previewMap.set(`${p.row},${p.col}`, p.valid);
  }

  const shipCellMap = new Map<string, { shipId: ShipId; isSunk: boolean }>();
  for (const ship of chart.ships) {
    for (const c of getShipCells(ship.origin, ship.length, ship.orientation)) {
      shipCellMap.set(`${c.row},${c.col}`, { shipId: ship.id, isSunk: ship.isSunk });
    }
  }

  return (
    <div className="select-none" onMouseLeave={() => onCellHover?.(null)}>
      {/* Column headers */}
      <div
        className="grid gap-0 mb-1 pl-6"
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: gridSize }).map((_, col) => (
          <div key={col} className="text-center text-[11px] font-bold text-slate-500">
            {COL_LABELS[col] ?? col + 1}
          </div>
        ))}
      </div>

      <div className="flex">
        {/* Row headers */}
        <div
          className="grid gap-0 pr-1.5 w-6"
          style={{ gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: gridSize }).map((_, row) => (
            <div
              key={row}
              className="flex items-center justify-end text-[11px] font-bold text-slate-500"
            >
              {row + 1}
            </div>
          ))}
        </div>

        {/* Main 10x10 board */}
        <div
          className="relative flex-1 aspect-square rounded-xl border-2 border-cyan-700/40 overflow-hidden shadow-inner bs-chart-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
          }}
        >
          {/* Ship SVG overlays */}
          {chart.ships.map((ship) => {
            const leftPct = (ship.origin.col / gridSize) * 100;
            const topPct = (ship.origin.row / gridSize) * 100;
            const widthPct = ((ship.orientation === 'H' ? ship.length : 1) / gridSize) * 100;
            const heightPct = ((ship.orientation === 'V' ? ship.length : 1) / gridSize) * 100;

            return (
              <div
                key={ship.id}
                className={`absolute pointer-events-none z-10 p-[2px] transition-opacity ${
                  ship.isSunk ? 'opacity-85' : 'opacity-95'
                }`}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                }}
              >
                <ShipSvg
                  name={shipName(ship.id)}
                  length={ship.length}
                  orientation={ship.orientation}
                  isSunk={ship.isSunk}
                />
              </div>
            );
          })}

          {strike && <ChartStrike2D strike={strike} size={gridSize} />}

          {/* Grid cells */}
          {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
            const row = Math.floor(idx / gridSize);
            const col = idx % gridSize;
            const key = `${row},${col}`;
            const record = shotMap.get(key);
            const shot = pending && strike?.row === row && strike.col === col ? undefined : record;
            const hasPreview = previewMap.has(key);
            const previewValid = previewMap.get(key);
            const shipCell = shipCellMap.get(key);
            const isLast = chart.lastShot?.row === row && chart.lastShot.col === col;

            const canClick = interactive && (mode === 'placement' || (mode === 'enemy' && !record));

            return (
              <button
                key={key}
                type="button"
                disabled={!canClick}
                data-testid={`bs-cell-${mode}-${row}-${col}`}
                onClick={() => canClick && onCellClick?.({ row, col })}
                onMouseEnter={() => interactive && onCellHover?.({ row, col })}
                className={`relative border border-cyan-800/15 flex items-center justify-center transition-colors focus:outline-none ${
                  canClick ? 'cursor-crosshair bs-cell-interactive' : 'cursor-default'
                } ${
                  hasPreview
                    ? previewValid
                      ? 'bg-emerald-400/45 ring-1 ring-inset ring-emerald-600'
                      : 'bg-rose-500/45 ring-1 ring-inset ring-rose-600'
                    : ''
                } ${isLast ? 'ring-2 ring-inset ring-amber-400' : ''}`}
                aria-label={[`${COL_LABELS[col] ?? col + 1}${row + 1}`, shipCell && shipName(shipCell.shipId), shot && outcomes[shot.outcome]].filter(Boolean).join(', ')}
              >
                {shot?.outcome === 'miss' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-600/50 ring-2 ring-white/80 bs-hit-pop z-20" />
                )}
                {(shot?.outcome === 'hit' || shot?.outcome === 'sunk') && (
                  <span
                    className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white shadow bs-hit-pop z-20 ${
                      shot.outcome === 'sunk' || shipCell?.isSunk
                        ? 'bg-slate-900 ring-2 ring-rose-400'
                        : 'bg-rose-600 ring-2 ring-amber-300'
                    }`}
                  >
                    ✕
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
