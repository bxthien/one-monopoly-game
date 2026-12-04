import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FLEET_SPEC,
  generateRandomFleet,
  getShipCells,
  validateFleetPlacement,
  type Coord,
  type CrewId,
  type Orientation,
  type PlacedShip,
  type ShipId,
  type ShipNames,
  type ShotRecord,
  type ShipPlacementInput,
} from '@one-games/battleship-shared';
import { ArrowRight, Check, Clock3, Compass, RotateCw, Shuffle, Trash2 } from 'lucide-react';
import { OceanTable } from './OceanTable.js';
import { CrewBadge } from './CrewBadge.js';
import './navalMatch.css';
import { BattleshipBoard2D } from './BattleshipBoard2D.js';
import { useBattleshipText } from '../i18n/battleshipTranslations.js';
import { battleshipSound } from '../utils/sound.js';

const noShots: ShotRecord[] = [];

interface FleetPlacementPanelProps {
  spatial: boolean;
  crew: CrewId;
  playerName: string;
  shipNames?: ShipNames;
  confirmedShips?: PlacedShip[];
  onUnavailable?: () => void;
  gridSize: number;
  isReady: boolean;
  opponentReady: boolean;
  remainingSeconds: number | null;
  onConfirmFleet: (ships: ShipPlacementInput[]) => Promise<unknown>;
}

export const FleetPlacementPanel: React.FC<FleetPlacementPanelProps> = ({
  gridSize,
  spatial,
  crew,
  playerName,
  shipNames,
  confirmedShips,
  onUnavailable,
  isReady,
  opponentReady,
  remainingSeconds,
  onConfirmFleet,
}) => {
  const { pick, shipName } = useBattleshipText(shipNames);
  const [placed, setPlaced] = useState<PlacedShip[]>(() => generateRandomFleet(gridSize));
  const [selectedShipId, setSelectedShipId] = useState<ShipId | null>(null);
  const [orientation, setOrientation] = useState<Orientation>('H');
  const [hoverCoord, setHoverCoord] = useState<Coord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [invalidPlacement, setInvalidPlacement] = useState(false);

  const toggleOrientation = useCallback(() => {
    setOrientation((o) => (o === 'H' ? 'V' : 'H'));
    setInvalidPlacement(false);
  }, []);

  const fleet = isReady && confirmedShips?.length ? confirmedShips : placed;
  const placedIds = useMemo(() => new Set(fleet.map((s) => s.id)), [fleet]);

  const activeShipSpec = useMemo(() => {
    if (selectedShipId) return FLEET_SPEC.find((s) => s.id === selectedShipId) ?? null;
    return FLEET_SPEC.find((s) => !placedIds.has(s.id)) ?? null;
  }, [selectedShipId, placedIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isReady || submitting || !activeShipSpec) return;
      if (!(e.target instanceof Element) || !e.target.closest('.naval-match')) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.target instanceof Element &&
        e.target.closest('input, textarea, select, dialog, [contenteditable="true"]')
      )
        return;
      if (e.key.toLowerCase() === 'r') {
        toggleOrientation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReady, submitting, activeShipSpec, toggleOrientation]);

  const occupiedByOthers = useMemo(() => {
    const occupied = new Set<string>();
    for (const ship of placed) {
      if (ship.id === activeShipSpec?.id) continue;
      for (const cell of getShipCells(ship.origin, ship.length, ship.orientation)) {
        occupied.add(`${cell.row},${cell.col}`);
      }
    }
    return occupied;
  }, [placed, activeShipSpec]);

  const candidateAt = useCallback(
    (origin: Coord) => {
      const cells = getShipCells(origin, activeShipSpec?.length ?? 0, orientation);
      const visible = cells.filter(
        (cell) => cell.row >= 0 && cell.row < gridSize && cell.col >= 0 && cell.col < gridSize
      );
      const valid =
        visible.length === cells.length &&
        cells.every((cell) => !occupiedByOthers.has(`${cell.row},${cell.col}`));
      return { visible, valid };
    },
    [activeShipSpec, gridSize, occupiedByOthers, orientation]
  );

  const previewCells = useMemo(() => {
    if (isReady || !activeShipSpec || !hoverCoord) return [];
    const { visible, valid } = candidateAt(hoverCoord);
    return visible.map((cell) => ({ ...cell, valid }));
  }, [isReady, activeShipSpec, hoverCoord, candidateAt]);

  const handleCellClick = (coord: Coord) => {
    if (isReady || submitting) return;

    // Keep the current layout intact until its replacement position is valid.
    const clickedShip = placed.find((s) =>
      getShipCells(s.origin, s.length, s.orientation).some((c) => c.row === coord.row && c.col === coord.col)
    );

    if (!activeShipSpec && clickedShip) {
      setSelectedShipId(clickedShip.id);
      setOrientation(clickedShip.orientation);
      return;
    }

    if (!activeShipSpec) return;

    if (!candidateAt(coord).valid) {
      setInvalidPlacement(true);
      return;
    }

    setInvalidPlacement(false);
    battleshipSound.playPlace();
    const newShip: PlacedShip = {
      id: activeShipSpec.id,
      length: activeShipSpec.length,
      origin: coord,
      orientation,
      hits: 0,
      isSunk: false,
    };
    const nextList = [...placed.filter((ship) => ship.id !== activeShipSpec.id), newShip];
    setPlaced(nextList);
    const nextUnplaced = FLEET_SPEC.find((s) => !nextList.some((p) => p.id === s.id));
    setSelectedShipId(nextUnplaced ? nextUnplaced.id : null);
  };

  const canConfirm = validateFleetPlacement(placed, gridSize).valid;
  const locked = isReady || submitting;
  const chartProps = {
    shipNames,
    gridSize,
    mode: 'placement' as const,
    ships: fleet,
    shots: noShots,
    interactive: !locked,
    previewCells,
    onCellClick: handleCellClick,
    onCellHover: setHoverCoord,
  };
  const selectVessel = (id: ShipId) => {
    const current = placed.find((ship) => ship.id === id);
    if (current) setOrientation(current.orientation);
    setSelectedShipId(id);
    setInvalidPlacement(false);
    setHoverCoord(null);
  };

  const hint = isReady
    ? pick({
        en: 'Fleet locked. Waiting for battle.',
        vi: 'Hạm đội đã chốt. Đang chờ trận đấu.',
        ko: '함대 배치 완료. 전투 대기 중입니다.',
        zh: '舰队已就位，正在等待开战。',
      })
    : invalidPlacement
      ? pick({
          en: 'Ship overlaps or extends beyond the chart. Choose another square.',
          vi: 'Tàu bị chồng hoặc vượt hải đồ. Hãy chọn ô khác.',
          ko: '함선이 겹치거나 해도를 벗어납니다. 다른 칸을 선택하세요.',
          zh: '舰船重叠或超出海图，请选择其他格子。',
        })
      : activeShipSpec
        ? pick({
            en: `Select a square for ${shipName(activeShipSpec.id)}.`,
            vi: `Chọn ô để đặt ${shipName(activeShipSpec.id)}.`,
            ko: `${shipName(activeShipSpec.id)}의 시작 칸을 선택하세요.`,
            zh: `请选择${shipName(activeShipSpec.id)}的起始格。`,
          })
        : pick({
            en: 'Select a ship to reposition it.',
            vi: 'Chọn một tàu để đổi vị trí.',
            ko: '이동할 함선을 선택하세요.',
            zh: '选择一艘舰船以调整位置。',
          });

  const submitFleet = async () => {
    if (locked || !canConfirm) return;
    setSubmitting(true);
    try {
      await onConfirmFleet(
        placed.map(({ id, origin, orientation: direction }) => ({ id, origin, orientation: direction }))
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="naval-match">
      <div className="naval-match-heading">
        <div>
          <h2>{pick({ en: 'Deploy your fleet', vi: 'Bố trí hạm đội', ko: '함대 배치', zh: '部署舰队' })}</h2>
          <p>
            {pick({
              en: 'Position your ships before the first volley.',
              vi: 'Bố trí tàu trước loạt đạn đầu tiên.',
              ko: '첫 포격 전 함선을 배치하세요.',
              zh: '在第一轮齐射前布置舰船。',
            })}
          </p>
        </div>
        <div className="naval-header-tools">
          {remainingSeconds !== null && (
            <span className={`naval-clock ${remainingSeconds <= 10 ? 'naval-urgent' : ''}`} role="timer">
              <Clock3 size={15} aria-hidden />
              {remainingSeconds}s
            </span>
          )}
          <CrewBadge crew={crew} name={playerName} />
        </div>
      </div>

      <div className="naval-match-layout">
        <section className="naval-chart-card" aria-labelledby="naval-deploy-waters">
          <header className="naval-chart-header">
            <h3 id="naval-deploy-waters">
              <Compass size={18} aria-hidden />
              {pick({ en: 'Home waters', vi: 'Hải phận của bạn', ko: '아군 해역', zh: '我方海域' })}
            </h3>
            <span className="naval-chart-dims">
              {gridSize} × {gridSize}
            </span>
          </header>
          <div className={`naval-chart-stage ${spatial ? '' : 'naval-chart-stage--flat'}`}>
            {spatial ? (
              <OceanTable {...chartProps} onUnavailable={onUnavailable} />
            ) : (
              <BattleshipBoard2D {...chartProps} />
            )}
          </div>
          <div className="naval-chart-foot">
            <span role="status" className="naval-chart-hint">
              <span className="naval-signal-dot" />
              {hint}
            </span>
            <button
              className="naval-tool"
              type="button"
              disabled={locked || !activeShipSpec}
              onClick={toggleOrientation}
              aria-keyshortcuts="R"
            >
              <RotateCw size={14} aria-hidden />
              <span className="sr-only">
                {pick({ en: 'Rotate ship.', vi: 'Xoay tàu.', ko: '함선 회전.', zh: '旋转舰船。' })}
              </span>
              {orientation === 'H'
                ? pick({ en: 'Horizontal', vi: 'Ngang', ko: '가로', zh: '横向' })
                : pick({ en: 'Vertical', vi: 'Dọc', ko: '세로', zh: '纵向' })}
              <kbd>R</kbd>
            </button>
          </div>
        </section>

        <aside className="naval-rail">
          <section className="naval-panel" aria-labelledby="naval-roster-title">
            <header className="naval-panel-head">
              <h3 id="naval-roster-title">
                {pick({ en: 'Fleet roster', vi: 'Danh sách tàu', ko: '함대 목록', zh: '舰队名册' })}
              </h3>
              <span className="naval-count">
                {fleet.length} / {FLEET_SPEC.length}
              </span>
            </header>
            <div className="naval-roster">
              {FLEET_SPEC.map((spec) => {
                const ship = fleet.find((s) => s.id === spec.id);
                const selected = activeShipSpec?.id === spec.id && !isReady;
                return (
                  <button
                    type="button"
                    key={spec.id}
                    className={`naval-roster-row ${selected ? 'is-selected' : ''}`}
                    disabled={locked}
                    aria-pressed={selected}
                    onClick={() => selectVessel(spec.id)}
                  >
                    <span className="naval-roster-copy">
                      <strong>{shipName(spec.id)}</strong>
                      <span className="naval-roster-grid">
                        <span className="naval-cell-strip" aria-hidden>
                          {Array.from({ length: spec.length }, (_, i) => (
                            <i key={i} />
                          ))}
                        </span>
                        {pick({
                          en: `${spec.length} cells`,
                          vi: `${spec.length} ô`,
                          ko: `${spec.length}칸`,
                          zh: `${spec.length} 格`,
                        })}
                      </span>
                    </span>
                    <span className="naval-roster-position">
                      {ship ? (
                        <>
                          {String.fromCharCode(65 + ship.origin.col)}
                          {ship.origin.row + 1}
                          <Check size={13} aria-hidden />
                        </>
                      ) : (
                        '—'
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="naval-pair-actions">
              <button
                type="button"
                className="naval-tool"
                disabled={locked}
                data-testid="bs-random-fleet-btn"
                onClick={() => {
                  battleshipSound.playPlace();
                  setPlaced(generateRandomFleet(gridSize));
                  setInvalidPlacement(false);
                  setSelectedShipId(null);
                  setHoverCoord(null);
                }}
              >
                <Shuffle size={15} aria-hidden />
                {pick({ en: 'Shuffle', vi: 'Xếp ngẫu nhiên', ko: '무작위 배치', zh: '随机布阵' })}
              </button>
              <button
                type="button"
                className="naval-tool"
                disabled={locked || !placed.length}
                onClick={() => {
                  setPlaced([]);
                  setInvalidPlacement(false);
                  setSelectedShipId(FLEET_SPEC[0].id);
                  setHoverCoord(null);
                }}
              >
                <Trash2 size={14} aria-hidden />
                {pick({ en: 'Clear', vi: 'Xóa', ko: '초기화', zh: '清空' })}
              </button>
            </div>
            <div className="naval-ready-controls">
              <button
                className="naval-primary"
                type="button"
                data-testid="bs-confirm-fleet-btn"
                onClick={submitFleet}
                disabled={locked || !canConfirm}
              >
                {isReady
                  ? pick({
                      en: 'Fleet ready',
                      vi: 'Hạm đội sẵn sàng',
                      ko: '함대 준비 완료',
                      zh: '舰队已就绪',
                    })
                  : submitting
                    ? pick({ en: 'Deploying…', vi: 'Đang triển khai…', ko: '배치 중…', zh: '正在部署…' })
                    : pick({
                        en: 'Confirm deployment',
                        vi: 'Xác nhận bố trí',
                        ko: '배치 확정',
                        zh: '确认部署',
                      })}
                {isReady ? <Check size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
              </button>
              <p role="status" className="naval-opponent-status">
                <span className={`naval-signal-dot ${opponentReady ? '' : 'is-pending'}`} />
                {opponentReady
                  ? pick({
                      en: 'Opponent ready',
                      vi: 'Đối thủ đã sẵn sàng',
                      ko: '상대 준비 완료',
                      zh: '对手已就绪',
                    })
                  : pick({
                      en: 'Opponent deploying',
                      vi: 'Đối thủ đang bố trí',
                      ko: '상대 배치 중',
                      zh: '对手正在部署',
                    })}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
};
