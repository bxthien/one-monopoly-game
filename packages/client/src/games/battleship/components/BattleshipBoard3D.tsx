import React, { useMemo, useRef, useState } from 'react';
import { getShipCells, type Coord } from '@one-games/battleship-shared';
import type { BattleshipBoardProps } from './BattleshipBoardProps.js';
import { FleetMiniature3D } from './FleetMiniature3D.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import './BattleshipBoard3D.css';

const coordinate = ({ row, col }: Coord) => String.fromCharCode(65 + col) + (row + 1);
const cellKey = ({ row, col }: Coord) => `${row},${col}`;

export function BattleshipBoard3D({
  gridSize, mode, ships, shots, interactive, previewCells = [], lastShot,
  onCellClick, onCellHover,
}: BattleshipBoardProps) {
  const { pick, shipName } = useBattleshipText();
  const targets = useRef<HTMLDivElement>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const axis = Array.from({length: gridSize}, (_, index) => index);
  const shotMap = useMemo(() => new Map(shots.map(shot => [cellKey(shot), shot])), [shots]);
  const preview = new Map(previewCells.map(cell => [cellKey(cell), cell.valid]));
  const visibleShips = useMemo(() => {
    const byCell = new Map<string, (typeof ships)[number]>();
    for (const ship of ships) {
      for (const cell of getShipCells(ship.origin, ship.length, ship.orientation)) {
        byCell.set(cellKey(cell), ship);
      }
    }
    return byCell;
  }, [ships]);
  const outcomes = {
    hit: pick({en: 'Hit', vi: 'Trúng', ko: '명중', zh: '命中'}),
    miss: pick({en: 'Miss', vi: 'Trượt', ko: '빗나감', zh: '未命中'}),
    sunk: pick({en: 'Sunk', vi: 'Đã chìm', ko: '침몰', zh: '击沉'}),
  };
  const boardNames = {
    placement: pick({en: 'Fleet placement', vi: 'Bố trí hạm đội', ko: '함대 배치', zh: '舰队部署'}),
    own: pick({en: 'Your fleet', vi: 'Hạm đội của bạn', ko: '내 함대', zh: '我方舰队'}),
    enemy: pick({en: 'Enemy chart', vi: 'Hải đồ địch', ko: '적 해역', zh: '敌方海域'}),
  };
  const last = lastShot && shotMap.get(cellKey(lastShot));

  function moveFocus(event: React.KeyboardEvent<HTMLButtonElement>, row: number, col: number) {
    const max = gridSize - 1;
    switch (event.key) {
      case 'ArrowUp': row = Math.max(0, row - 1); break;
      case 'ArrowDown': row = Math.min(max, row + 1); break;
      case 'ArrowLeft': col = Math.max(0, col - 1); break;
      case 'ArrowRight': col = Math.min(max, col + 1); break;
      case 'Home': col = 0; if (event.ctrlKey) row = 0; break;
      case 'End': col = max; if (event.ctrlKey) row = max; break;
      default: return;
    }
    event.preventDefault();
    targets.current?.querySelector<HTMLButtonElement>(`[data-index="${row * gridSize + col}"]`)?.focus();
  }

  return (
    <div className="bs3-scene" data-mode={mode} data-testid={`bs-board-3d-${mode}`}
      style={{'--bs3-size': gridSize} as React.CSSProperties}>
      <div className="bs3-slab">
        <div className="bs3-ocean" onMouseLeave={() => onCellHover?.(null)}>
          <div className="bs3-axis bs3-letters" aria-hidden="true">
            {axis.map(col => <span key={col}>{String.fromCharCode(65 + col)}</span>)}
          </div>
          <div className="bs3-axis bs3-numbers" aria-hidden="true">
            {axis.map(row => <span key={row}>{row + 1}</span>)}
          </div>

          <div className="bs3-cells" ref={targets} role="group" aria-label={boardNames[mode]}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onCellHover?.(null);
            }}>
            {axis.flatMap(row => axis.map(col => {
              const coord = {row, col};
              const key = cellKey(coord);
              const index = row * gridSize + col;
              const shot = shotMap.get(key);
              const ship = visibleShips.get(key);
              const canClick = interactive && (mode === 'placement' || (mode === 'enemy' && !shot));
              const valid = preview.get(key);
              const label = [coordinate(coord), ship && shipName(ship.id), shot && outcomes[shot.outcome]];
              return (
                <button type="button" key={key} className="bs3-cell" data-index={index}
                  data-testid={`bs-cell-${mode}-${row}-${col}`}
                  aria-label={label.filter(Boolean).join(', ')} aria-disabled={!canClick}
                  tabIndex={Math.min(focusIndex, gridSize * gridSize - 1) === index ? 0 : -1}
                  data-preview={valid === undefined ? undefined : valid ? 'valid' : 'invalid'}
                  data-last={lastShot?.row === row && lastShot?.col === col || undefined}
                  onClick={() => { if (canClick) onCellClick?.(coord); }}
                  onMouseEnter={() => { if (interactive) onCellHover?.(coord); }}
                  onFocus={() => { setFocusIndex(index); if (interactive) onCellHover?.(coord); }}
                  onKeyDown={event => moveFocus(event, row, col)}
                />
              );
            }))}
          </div>

          {ships.map(ship => (
            <div className="bs3-vessel" data-ship-id={ship.id} key={ship.id} aria-hidden="true" style={{
              left: `${100 * ship.origin.col / gridSize}%`, top: `${100 * ship.origin.row / gridSize}%`,
              width: `${100 * (ship.orientation === 'H' ? ship.length : 1) / gridSize}%`,
              height: `${100 * (ship.orientation === 'V' ? ship.length : 1) / gridSize}%`,
            }}>
              <FleetMiniature3D shipId={ship.id} length={ship.length} orientation={ship.orientation} isSunk={ship.isSunk}/>
            </div>
          ))}
          {shots.map(shot => (
            <div key={cellKey(shot)} aria-hidden="true" className="bs3-impact"
              data-outcome={visibleShips.get(cellKey(shot))?.isSunk ? 'sunk' : shot.outcome}
              data-recent={lastShot?.row === shot.row && lastShot?.col === shot.col || undefined}
              style={{left: `${100 * shot.col / gridSize}%`, top: `${100 * shot.row / gridSize}%`}}>
              <i>{shot.outcome === 'miss' ? '' : '×'}</i>
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {last ? `${boardNames[mode]}, ${coordinate(last)}, ${outcomes[last.outcome]}` : ''}
      </span>
    </div>
  );
}
