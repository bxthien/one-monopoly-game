import React, { memo, useLayoutEffect, useRef } from 'react';
import type { Orientation, ShipId } from '@one-games/battleship-shared';

interface FleetMiniatureProps {
  shipId: ShipId;
  length: number;
  orientation: Orientation;
  isSunk?: boolean;
}

type Point = readonly [number, number];
type CargoColor = readonly [string, string];
const hullColors: Record<ShipId, string> = {
  ONE_INNOVATION: '#de077d',
  ONE_APUS: '#254689',
  FEEDER_VESSEL: '#138b8d',
  BUNKER_BARGE: '#7455a9',
  PILOT_BOAT: '#d74435',
};
const cargoColors: CargoColor[] = [
  ['#fa63a7', '#9e205e'],
  ['#65c4c8', '#367e91'],
  ['#e4af6b', '#a2693b'],
  ['#a1b9d9', '#577290'],
];

const em = (value: number) => `${value}em`;
const faceStyle: React.CSSProperties = { position: 'absolute', left: 0, top: 0, transformOrigin: '0 0' };

function rectangle(x: number, y: number, width: number, depth: number): Point[] {
  return [[x, y], [x + width, y], [x + width, y + depth], [x, y + depth]];
}

interface PrismProps {
  outline: Point[];
  base: number;
  height: number;
  deck: string;
  sides: string;
}

/** Extrude a deck plan in board space. One em is one unprojected grid cell. */
function Prism({ outline, base, height, deck, sides }: PrismProps) {
  const left = Math.min(...outline.map(([x]) => x));
  const top = Math.min(...outline.map(([, y]) => y));
  const width = Math.max(...outline.map(([x]) => x)) - left;
  const depth = Math.max(...outline.map(([, y]) => y)) - top;
  const polygon = outline.map(([x, y]) => `${100 * (x - left) / width}% ${100 * (y - top) / depth}%`).join(', ');
  return <>
    {outline.map(([x, y], index) => {
      const [nx, ny] = outline[(index + 1) % outline.length];
      const angle = Math.atan2(ny - y, nx - x);
      const shade = 0.11 + 0.09 * Math.cos(angle - 0.7);
      return <i key={index} style={{
        ...faceStyle, width: em(Math.hypot(nx - x, ny - y)), height: em(height), background: sides,
        boxShadow: `inset 0 0 0 1em rgba(7,22,38,${shade})`,
        transform: `translate3d(${em(x)},${em(y)},${em(base)}) rotateZ(${angle}rad) rotateX(90deg)`,
      }} />;
    })}
    <i style={{
      ...faceStyle, width: em(width), height: em(depth), background: deck, clipPath: `polygon(${polygon})`,
      transform: `translate3d(${em(left)},${em(top)},${em(base + height)})`,
    }} />
  </>;
}

function Bridge({ x, width, sunk }: { x: number; width: number; sunk: boolean }) {
  const roof = sunk ? '#84919c' : '#fff2da';
  const wall = sunk ? '#667380' : '#dedbcd';
  const windows = `linear-gradient(0deg,${wall} 0 22%,transparent 23% 75%,${wall} 76%),
    repeating-linear-gradient(90deg,#193e57 0 .095em,${wall} .1em .126em)`;
  return <>
    <Prism outline={rectangle(x + .045, .28, width - .09, .44)} base={.16} height={.15} deck={wall} sides={wall} />
    <Prism outline={rectangle(x, .21, width, .58)} base={.3} height={.18} deck={roof} sides={windows} />
    <Prism outline={rectangle(x + .055, .36, width * .28, .28)} base={.48} height={.065} deck={wall} sides={wall} />
  </>;
}

function Cargo({ shipId, length, sunk }: { shipId: ShipId; length: number; sunk: boolean }) {
  const bays = length + 1;
  const pitch = (length - .64) / bays;
  const bridgeBay = shipId === 'ONE_INNOVATION' ? 2 : 0;
  return <>
    {Array.from({ length: bays }, (_, bay) => {
      const x = .25 + bay * pitch;
      if (bay === bridgeBay) return <Bridge key={bay} x={x + .02} width={pitch - .075} sunk={sunk} />;
      return [0, 1].map((lane) => {
        const [top, side] = sunk ? ['#78848a', '#465563'] : cargoColors[(bay + lane * 3 + length) % cargoColors.length];
        const ridges = `repeating-linear-gradient(90deg,transparent 0 .064em,#091f3519 .065em .083em),linear-gradient(145deg,${top},${top} 55%,${side})`;
        return <Prism key={`${bay}-${lane}`} outline={rectangle(x, .22 + lane * .29, pitch - .048, .265)}
          base={.165} height={.14 + ((bay + lane) % 3) * .035} deck={ridges} sides={side} />;
      });
    })}
  </>;
}

/** Two horizontal, faceted LNG tanks sit above the bunker barge's deck. */
function Tank({ y, sunk }: { y: number; sunk: boolean }) {
  const radius = .133;
  const x = .91;
  const length = 1.60;
  const z = .322;
  return <>
    {Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI * 2 * i / 10;
      const b = Math.PI * 2 * (i + 1) / 10;
      const dy = radius * (Math.cos(b) - Math.cos(a));
      const dz = radius * (Math.sin(b) - Math.sin(a));
      const shade = Math.round(52 + 23 * Math.sin((a + b) / 2));
      const skin = `hsl(${sunk ? '211 7%' : '173 26%'} ${shade}%)`;
      return <i key={i} style={{ ...faceStyle, width: em(length), height: em(Math.hypot(dy, dz) + .002),
        background: `linear-gradient(90deg,transparent 15%,#44556899 15% 18%,transparent 18% 79%,#44556899 79% 82%,transparent 82%),${skin}`,
        transform: `translate3d(${em(x)},${em(y + radius * Math.cos(a))},${em(z + radius * Math.sin(a))}) rotateX(${Math.atan2(dz, dy)}rad)`,
      }} />;
    })}
    {[x, x + length].map((end) => <i key={end} style={{ ...faceStyle, width: em(radius * 2), height: em(radius * 2),
      borderRadius: '50%', background: sunk ? '#697583' : '#80a9a2',
      transform: `translate3d(${em(end)},${em(y - radius)},${em(z + radius)}) rotateY(90deg)`,
    }} />)}
  </>;
}

export const FleetMiniature3D = memo(function FleetMiniature3D({
  shipId, length, orientation, isSunk = false,
}: FleetMiniatureProps) {
  const frame = useRef<HTMLDivElement>(null);

  // Layout size, unlike the projected bounds, is independent of the board camera.
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const size = (w: number, h: number) => {
      element.style.fontSize = `${orientation === 'H' ? h : w}px`;
    };
    size(element.clientWidth, element.clientHeight);
    const resize = new ResizeObserver(([entry]) => size(entry.contentRect.width, entry.contentRect.height));
    resize.observe(element);
    return () => resize.disconnect();
  }, [orientation]);

  const color = isSunk ? '#566575' : hullColors[shipId];
  const barge = shipId === 'BUNKER_BARGE';
  const pilot = shipId === 'PILOT_BOAT';
  const bow = barge ? .23 : pilot ? .62 : .49;
  const hull: Point[] = [
    [.055, .27], [.20, .126], [length - bow, .126], [length - .18, barge ? .18 : .30],
    [length - .045, barge ? .32 : .475], [length - .045, barge ? .68 : .525],
    [length - .18, barge ? .82 : .70], [length - bow, .874], [.20, .874], [.055, .73],
  ];
  const deck = isSunk ? '#5f6f7a' : barge ? '#abbab2' : pilot ? '#f2ba76' : '#d2bf9e';
  const hullSide = `linear-gradient(0deg,#203847 0 20%,${color} 22% 84%,#f6e8d0 85% 96%,${color} 97%)`;
  return <div ref={frame} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', transformStyle: 'preserve-3d' }}>
    <div style={{
      ...faceStyle, width: em(length), height: '1em', transformStyle: 'preserve-3d',
      transform: orientation === 'V' ? 'translateX(1em) rotateZ(90deg)' : undefined,
    }}>
      <i style={{ ...faceStyle, left: '.035em', top: '.17em', width: em(length - .09), height: '.73em',
        borderRadius: '22% 40% 35% 20% / 42%', background: '#122c3a55',
        boxShadow: '.035em .055em .075em #092b3840', transform: 'translateZ(.001em)' }} />
      <Prism outline={hull} base={.016} height={.15} deck={deck} sides={hullSide} />
      {barge ? <>
        <Bridge x={.26} width={.48} sunk={isSunk} />
        <Tank y={.326} sunk={isSunk} /><Tank y={.674} sunk={isSunk} />
      </> : pilot ? <>
        <Bridge x={.62} width={.67} sunk={isSunk} />
        <Prism outline={rectangle(.18, .32, .22, .36)} base={.166} height={.072}
          deck={isSunk ? '#78818b' : '#cb5c3f'} sides={color} />
        <Prism outline={rectangle(.92, .446, .14, .108)} base={.481} height={.072}
          deck={isSunk ? '#677581' : '#ff9839'} sides={color} />
      </> : <Cargo shipId={shipId} length={length} sunk={isSunk} />}
    </div>
  </div>;
});
