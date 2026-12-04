import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FLEET_SPEC,
  generateRandomFleet,
  getShipCells,
  validateFleetPlacement,
  type Coord,
  type Orientation,
  type PlacedShip,
  type ShipId,
  type ShipPlacementInput,
} from '@one-games/battleship-shared';
import { Check, RotateCw, Shuffle, Trash2 } from 'lucide-react';
import { BattleshipBoard2D } from './BattleshipBoard2D.js';
import { BattleshipBoard3D } from './BattleshipBoard3D.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { battleshipSound } from '../utils/sound.js';

interface FleetPlacementPanelProps {
  is3D: boolean;
  gridSize: number;
  isReady: boolean;
  opponentReady: boolean;
  remainingSeconds: number | null;
  onConfirmFleet: (ships: ShipPlacementInput[]) => Promise<any>;
}

export const FleetPlacementPanel: React.FC<FleetPlacementPanelProps> = ({
  gridSize,
  is3D,
  isReady,
  opponentReady,
  remainingSeconds,
  onConfirmFleet,
}) => {
  const { pick, shipName } = useBattleshipText();
  const Board = is3D ? BattleshipBoard3D : BattleshipBoard2D;
  const [placed, setPlaced] = useState<PlacedShip[]>(() => generateRandomFleet(gridSize));
  const [selectedShipId, setSelectedShipId] = useState<ShipId | null>(null);
  const [orientation, setOrientation] = useState<Orientation>('H');
  const [hoverCoord, setHoverCoord] = useState<Coord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleOrientation = useCallback(() => {
    setOrientation((o) => (o === 'H' ? 'V' : 'H'));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isReady) return;
      if (e.key === 'r' || e.key === 'R') {
        toggleOrientation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReady, toggleOrientation]);

  const placedIds = useMemo(() => new Set(placed.map((s) => s.id)), [placed]);

  const activeShipSpec = useMemo(() => {
    if (selectedShipId) return FLEET_SPEC.find((s) => s.id === selectedShipId) ?? null;
    return FLEET_SPEC.find((s) => !placedIds.has(s.id)) ?? null;
  }, [selectedShipId, placedIds]);

  const previewCells = useMemo(() => {
    if (isReady || !hoverCoord || !activeShipSpec) return [];
    const candidateCells = getShipCells(hoverCoord, activeShipSpec.length, orientation);
    const occupiedByOthers = new Set<string>();
    for (const s of placed) {
      if (s.id === activeShipSpec.id) continue;
      for (const c of getShipCells(s.origin, s.length, s.orientation)) {
        occupiedByOthers.add(`${c.row},${c.col}`);
      }
    }
    const allValid = candidateCells.every(
      (c) =>
        c.row >= 0 &&
        c.row < gridSize &&
        c.col >= 0 &&
        c.col < gridSize &&
        !occupiedByOthers.has(`${c.row},${c.col}`)
    );
    return candidateCells
      .filter((c) => c.row >= 0 && c.row < gridSize && c.col >= 0 && c.col < gridSize)
      .map((c) => ({ ...c, valid: allValid }));
  }, [isReady, hoverCoord, activeShipSpec, orientation, placed, gridSize]);

  const handleCellClick = (coord: Coord) => {
    if (isReady) return;

    // If clicking an existing ship while no unplaced ship is selected, pick it up
    const clickedShip = placed.find((s) =>
      getShipCells(s.origin, s.length, s.orientation).some(
        (c) => c.row === coord.row && c.col === coord.col
      )
    );

    if (!activeShipSpec && clickedShip) {
      setPlaced((prev) => prev.filter((s) => s.id !== clickedShip.id));
      setSelectedShipId(clickedShip.id);
      setOrientation(clickedShip.orientation);
      return;
    }

    if (!activeShipSpec) return;

    const candidate: ShipPlacementInput = {
      id: activeShipSpec.id,
      origin: coord,
      orientation,
    };

    const nextOthers = placed.filter((s) => s.id !== activeShipSpec.id);
    const candidateCells = getShipCells(coord, activeShipSpec.length, orientation);
    const occupiedByOthers = new Set<string>();
    for (const s of nextOthers) {
      for (const c of getShipCells(s.origin, s.length, s.orientation)) {
        occupiedByOthers.add(`${c.row},${c.col}`);
      }
    }
    const fits = candidateCells.every(
      (c) =>
        c.row >= 0 &&
        c.row < gridSize &&
        c.col >= 0 &&
        c.col < gridSize &&
        !occupiedByOthers.has(`${c.row},${c.col}`)
    );
    if (!fits) return;

    battleshipSound.playPlace();
    const newShip: PlacedShip = {
      id: activeShipSpec.id,
      length: activeShipSpec.length,
      origin: candidate.origin,
      orientation: candidate.orientation,
      hits: 0,
      isSunk: false,
    };
    const nextList = [...nextOthers, newShip];
    setPlaced(nextList);
    const nextUnplaced = FLEET_SPEC.find((s) => !nextList.some((p) => p.id === s.id));
    setSelectedShipId(nextUnplaced ? nextUnplaced.id : null);
  };

  const canConfirm = validateFleetPlacement(placed, gridSize).valid;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-black text-slate-900">
            {pick({ en: 'Deploy Your ONE Fleet', vi: 'Bố trí hạm đội ONE', ko: 'ONE 함대 배치', zh: '部署你的 ONE 舰队' })}
          </h2>
          {remainingSeconds !== null && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
              {remainingSeconds}s
            </span>
          )}
        </div>
        <Board
          gridSize={gridSize}
          mode="placement"
          ships={placed}
          shots={[]}
          interactive={!isReady}
          previewCells={previewCells}
          onCellClick={handleCellClick}
          onCellHover={setHoverCoord}
        />
      </div>

      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900">
            {pick({ en: 'Vessels', vi: 'Danh sách tàu', ko: '선박 목록', zh: '舰船列表' })}
          </h3>
          <span className="text-xs font-semibold text-slate-500">
            {opponentReady
              ? pick({ en: 'Opponent ready', vi: 'Đối thủ đã sẵn sàng', ko: '상대 준비 완료', zh: '对手已就绪' })
              : pick({ en: 'Opponent deploying...', vi: 'Đối thủ đang xếp tàu...', ko: '상대 배치 중...', zh: '对手正在部署...' })}
          </span>
        </div>

        <div className="space-y-2">
          {FLEET_SPEC.map((spec) => {
            const isPlaced = placedIds.has(spec.id);
            const isSelected = activeShipSpec?.id === spec.id;
            return (
              <button
                key={spec.id}
                type="button"
                disabled={isReady}
                onClick={() => {
                  if (isPlaced) {
                    const existing = placed.find((p) => p.id === spec.id);
                    if (existing) setOrientation(existing.orientation);
                    setPlaced((prev) => prev.filter((p) => p.id !== spec.id));
                  }
                  setSelectedShipId(spec.id);
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between text-left transition-colors ${
                  isSelected
                    ? 'border-[#E1007A] bg-pink-50/70'
                    : isPlaced
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold text-slate-900">{shipName(spec.id)}</div>
                  <div className="flex gap-1 mt-1">
                    {Array.from({ length: spec.length }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-3.5 h-2 rounded-sm ${
                          isPlaced ? 'bg-[#E1007A]' : 'bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-500">
                  {isPlaced ? '✓' : `${spec.length}`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            disabled={isReady}
            onClick={toggleOrientation}
            className="py-2 px-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1"
          >
            <RotateCw size={14} />
            {orientation === 'H' ? 'H (R)' : 'V (R)'}
          </button>
          <button
            type="button"
            disabled={isReady}
            data-testid="bs-random-fleet-btn"
            onClick={() => {
              battleshipSound.playPlace();
              setPlaced(generateRandomFleet(gridSize));
              setSelectedShipId(null);
            }}
            className="py-2 px-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1"
          >
            <Shuffle size={14} />
            {pick({ en: 'Random', vi: 'Ngẫu nhiên', ko: '무작위', zh: '随机' })}
          </button>
          <button
            type="button"
            disabled={isReady}
            onClick={() => {
              setPlaced([]);
              setSelectedShipId(FLEET_SPEC[0].id);
            }}
            className="py-2 px-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1 text-rose-600"
          >
            <Trash2 size={14} />
            {pick({ en: 'Clear', vi: 'Xóa', ko: '초기화', zh: '清空' })}
          </button>
        </div>

        <button
          type="button"
          disabled={isReady || !canConfirm || submitting}
          data-testid="bs-confirm-fleet-btn"
          onClick={async () => {
            setSubmitting(true);
            await onConfirmFleet(
              placed.map((s) => ({
                id: s.id,
                origin: s.origin,
                orientation: s.orientation,
              }))
            );
            setSubmitting(false);
          }}
          className="w-full py-3 rounded-xl bg-[#E1007A] hover:bg-[#c5006b] disabled:opacity-40 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <Check size={16} />
          {isReady
            ? pick({ en: 'Ready — Waiting for Opponent', vi: 'Đã sẵn sàng — Đang chờ đối thủ', ko: '준비 완료 — 상대 대기 중', zh: '已就绪 — 等待对手' })
            : pick({ en: 'Confirm Fleet & Battle', vi: 'Sẵn sàng chiến đấu', ko: '배치 완료 및 전투 시작', zh: '确认部署并开战' })}
        </button>
      </div>
    </div>
  );
};
