import React, { useEffect, useRef, useState } from 'react';
import { TILE_CENTER_PERCENT } from './boardCoordinates.js';
import './container-stack-3d.css';

interface Slot {
  x: number;
  y: number;
  tier: number;
}

const MAGENTA_TIERS = [
  { top: '#ff47ab', front: '#e1007a', back: '#c4006a', side: '#a30058', sideDark: '#870048' },
  { top: '#ff5eb6', front: '#eb0a84', back: '#cc0070', side: '#ab005d', sideDark: '#8f004d' },
  { top: '#ff73c1', front: '#f51990', back: '#d40075', side: '#b30062', sideDark: '#960052' },
] as const;

// Tower stacking (Xếp Chồng Tháp) slots for Levels 1-5
function getTowerSlots(level: number): Slot[] {
  if (level <= 0) return [];
  if (level === 1) return [{ x: 0, y: 0, tier: 0 }];
  if (level === 2) return [
    { x: 0, y: 0, tier: 0 },
    { x: 0, y: 0, tier: 1 },
  ];
  if (level === 3) return [
    { x: 0, y: 6.2, tier: 0 },
    { x: 0, y: -6.2, tier: 0 },
    { x: 0, y: 0, tier: 1 },
  ];
  if (level === 4) return [
    { x: 0, y: 6.2, tier: 0 },
    { x: 0, y: -6.2, tier: 0 },
    { x: 0, y: 6.2, tier: 1 },
    { x: 0, y: -6.2, tier: 1 },
  ];
  // Level 5 (24K): 5 containers stacked 3 tiers high + 3D Gantry Crane
  return [
    { x: 0, y: 6.2, tier: 0 },
    { x: 0, y: -6.2, tier: 0 },
    { x: 0, y: 6.2, tier: 1 },
    { x: 0, y: -6.2, tier: 1 },
    { x: 0, y: 0, tier: 2 },
  ];
}

// Position each stack slightly toward the inner harbor quayside so ships & codes stay legible
function getYardPlacement(tileId: number): { left: number; top: number; rotZ: number } {
  const center = TILE_CENTER_PERCENT[tileId];
  if (!center) return { left: 50, top: 50, rotZ: 0 };

  if (tileId >= 1 && tileId <= 7) {
    // Left edge -> inner harbor is +X
    return { left: center.x + 2.5, top: center.y, rotZ: 90 };
  }
  if (tileId >= 9 && tileId <= 15) {
    // Top edge -> inner harbor is +Y
    return { left: center.x, top: center.y + 2.5, rotZ: 0 };
  }
  if (tileId >= 17 && tileId <= 23) {
    // Right edge -> inner harbor is -X
    return { left: center.x - 2.5, top: center.y, rotZ: -90 };
  }
  if (tileId >= 25 && tileId <= 31) {
    // Bottom edge -> inner harbor is -Y
    return { left: center.x, top: center.y - 2.5, rotZ: 0 };
  }
  return { left: center.x, top: center.y, rotZ: 0 };
}

function GantryCrane3D() {
  const H = 35;
  const spanY = 27;
  const legX = 16;
  const legW = 2.6;

  const pillars = [
    [-legX, -spanY / 2],
    [legX, -spanY / 2],
    [-legX, spanY / 2],
    [legX, spanY / 2],
  ];

  return (
    <div className="c3d-crane" aria-hidden="true">
      {pillars.map(([px, py], idx) => (
        <div
          key={idx}
          className="c3d-crane-part"
          style={{ transform: `translate3d(${px}px, ${py}px, ${H / 2}px)` }}
        >
          <div
            className="c3d-pillar-face"
            style={{
              width: legW,
              height: H,
              background: '#e1007a',
              transform: `translate3d(-50%, -50%, 0) translateY(${legW / 2}px) rotateX(-90deg)`,
            }}
          />
          <div
            className="c3d-pillar-face"
            style={{
              width: legW,
              height: H,
              background: '#a30058',
              transform: `translate3d(-50%, -50%, 0) translateY(${-legW / 2}px) rotateZ(180deg) rotateX(-90deg)`,
            }}
          />
          <div
            className="c3d-pillar-face"
            style={{
              width: legW,
              height: H,
              background: '#c4006a',
              transform: `translate3d(-50%, -50%, 0) translateX(${legW / 2}px) rotateZ(-90deg) rotateX(-90deg)`,
            }}
          />
          <div
            className="c3d-pillar-face"
            style={{
              width: legW,
              height: H,
              background: '#870048',
              transform: `translate3d(-50%, -50%, 0) translateX(${-legW / 2}px) rotateZ(90deg) rotateX(-90deg)`,
            }}
          />
        </div>
      ))}

      {/* Top Cross Girders */}
      <div className="c3d-crane-part" style={{ transform: `translate3d(0px, ${-spanY / 2}px, ${H}px)` }}>
        <div
          style={{
            width: legX * 2 + 5,
            height: 3.5,
            background: '#ff47ab',
            transform: 'translate(-50%, -50%)',
            border: '0.6px solid #870048',
          }}
        />
      </div>
      <div className="c3d-crane-part" style={{ transform: `translate3d(0px, ${spanY / 2}px, ${H}px)` }}>
        <div
          style={{
            width: legX * 2 + 5,
            height: 3.5,
            background: '#ff47ab',
            transform: 'translate(-50%, -50%)',
            border: '0.6px solid #870048',
          }}
        />
      </div>

      {/* Center Trolley Boom with 24K label */}
      <div className="c3d-crane-part" style={{ transform: `translate3d(0px, 0px, ${H + 1.5}px)` }}>
        <div
          style={{
            width: 7,
            height: spanY + 14,
            background: 'linear-gradient(90deg, #e1007a, #ff5eb6, #e1007a)',
            transform: 'translate(-50%, -50%)',
            border: '0.6px solid #870048',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontSize: '4px',
              fontWeight: 900,
              color: '#fff',
              writingMode: 'vertical-rl',
              letterSpacing: '0.5px',
            }}
          >
            24K
          </span>
        </div>
      </div>
    </div>
  );
}

interface Props {
  tileId: number;
  level: number;
  hasGreenFleet?: boolean;
}

export const ContainerStack3D: React.FC<Props> = React.memo(({ tileId, level, hasGreenFleet }) => {
  const prevLevel = useRef(level);
  const [animateTop, setAnimateTop] = useState(false);

  useEffect(() => {
    if (level > prevLevel.current) {
      setAnimateTop(true);
    }
    prevLevel.current = level;
  }, [level]);

  if (level <= 0) return null;

  const placement = getYardPlacement(tileId);
  const slots = getTowerSlots(level);

  // Aggregate unique columns for directional ground shadows
  const colHeights = new Map<string, { x: number; y: number; tiers: number }>();
  for (const s of slots) {
    const key = `${s.x},${s.y}`;
    const existing = colHeights.get(key);
    if (!existing || s.tier + 1 > existing.tiers) {
      colHeights.set(key, { x: s.x, y: s.y, tiers: s.tier + 1 });
    }
  }

  return (
    <div
      className="tile-stack-anchor"
      data-container-stack={tileId}
      data-container-level={level}
      style={{
        left: `${placement.left}%`,
        top: `${placement.top}%`,
        transform: `rotateZ(${placement.rotZ}deg)`,
      }}
      aria-hidden="true"
    >
      {hasGreenFleet && <div className="c3d-green-aura" />}

      {/* Directional Sun Cast Shadows */}
      {Array.from(colHeights.values()).map((col, idx) => (
        <div
          key={`sh-${idx}`}
          className="c3d-ground-shadow"
          style={{
            width: 'calc(var(--c-l) + 3px)',
            height: 'calc(var(--c-w) + 3px)',
            transform: `translate3d(calc(-50% + ${col.x}px + var(--ground-x, 3px) * ${(0.45 + col.tiers * 0.35).toFixed(2)}), calc(-50% + ${col.y}px + var(--ground-y, 4px) * ${(0.45 + col.tiers * 0.35).toFixed(2)}), 0.2px)`,
          }}
        />
      ))}

      {/* Stacked 6-Face 3D ONE Magenta Containers */}
      {slots.map((slot, idx) => {
        const p = MAGENTA_TIERS[slot.tier % MAGENTA_TIERS.length];
        const isLast = idx === slots.length - 1;
        return (
          <div
            key={`${tileId}-${idx}`}
            className={`c3d-wrap${animateTop && isLast ? ' c3d-drop-in' : ''}`}
            onAnimationEnd={isLast ? () => setAnimateTop(false) : undefined}
            style={{
              '--c-top': p.top,
              '--c-front': p.front,
              '--c-back': p.back,
              '--c-side': p.side,
              '--c-side-dark': p.sideDark,
              '--cx': `${slot.x}px`,
              '--cy': `${slot.y}px`,
              '--cz': `calc(var(--c-h) * ${slot.tier})`,
              transform: `translate3d(${slot.x}px, ${slot.y}px, calc(var(--c-h) * ${slot.tier}))`,
            } as React.CSSProperties}
          >
            <div className="c3d-contact-ao" />
            <div className="c3d-box">
              <div className="c3d-face c3d-top c3d-roof-ribs" />
              <div className="c3d-face c3d-bottom" />
              <div className="c3d-face c3d-front c3d-ribs">
                <span className="c3d-brand">ONE</span>
              </div>
              <div className="c3d-face c3d-back c3d-ribs">
                <span className="c3d-brand">ONE</span>
              </div>
              <div className="c3d-face c3d-right">
                <div className="c3d-doors">
                  <div className="c3d-door-leaf">
                    <span className="c3d-lock-bar" />
                    <span className="c3d-lock-bar" />
                  </div>
                  <div className="c3d-door-leaf">
                    <span className="c3d-lock-bar" />
                    <span className="c3d-lock-bar" />
                  </div>
                </div>
              </div>
              <div className="c3d-face c3d-left c3d-ribs" />
            </div>
          </div>
        );
      })}

      {/* Level 5 Mega Terminal 3D Gantry Crane */}
      {level >= 5 && <GantryCrane3D />}
    </div>
  );
});
