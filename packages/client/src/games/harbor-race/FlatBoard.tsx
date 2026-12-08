import type { CSSProperties } from 'react';
import { DOCKS, FINISH, HARBORS, LIGHTHOUSE, PIERS, STARTS, TEAM_COLORS, TEAMS, TRACK, TRACK_KINDS, shipCell, type Cell, type RacePlayer, type RaceShip, type Team, type TileKind } from '@one-games/harbor-race-shared';
import { useI18n } from '../../i18n/I18nContext.js';
import type { RaceBoardProps } from './boardTypes.js';
import { word } from './words.js';
import './flat-board.css';

const boardSize = 15;
const teamTints: Record<Team, string> = {
  magenta: '#edb6ce',
  teal: '#c3e1ce',
  amber: '#f3d69b',
  navy: '#c4d5eb',
};

function teamInk(team: Team) {
  return { '--flat-seat': TEAM_COLORS[team], '--flat-tint': teamTints[team] } as CSSProperties;
}

const center = (cell: Cell) => ({ x: cell.col + 0.5, y: cell.row + 0.5 });
const cellId = ({ row, col }: Cell) => `${row}/${col}`;

function Dock({ team, label }: { team: Team; label: string }) {
  const slots = HARBORS[team].map(center);
  const left = Math.min(...slots.map(slot => slot.x)) - 0.77;
  const right = Math.max(...slots.map(slot => slot.x)) + 0.77;
  const top = Math.min(...slots.map(slot => slot.y)) - 1.14;
  const bottom = Math.max(...slots.map(slot => slot.y)) + 0.75;
  return (
    <g style={teamInk(team)}>
      <rect className="hr-flat-board__dock" x={left} y={top} width={right - left} height={bottom - top} rx=".29" />
      <rect className="hr-flat-board__dock-accent" x={left + 0.11} y={top + 0.12} width={right - left - 0.22} height=".59" rx=".17" />
      <text className="hr-flat-board__dock-text" x={(left + right) / 2} y={top + 0.51} textAnchor="middle">{label}</text>
      {slots.map(({ x, y }) => (
        <g key={`${x}/${y}`}>
          <circle className="hr-flat-board__berth" cx={x} cy={y} r=".43" />
          <circle className="hr-flat-board__berth-stud" cx={x} cy={y} r=".105" />
        </g>
      ))}
    </g>
  );
}

function Signal({ kind }: { kind: TileKind }) {
  const artwork = {
    gate: 'M0-.16a.063.063 0 1 0 0-.126.063.063 0 0 0 0 .126m0 0v.38m-.13-.29h.26m-.37.15q.025.14.24.14t.24-.14m-.22.02-.045-.05.07-.025m.33.075.045-.05-.07-.025',
    safe: 'M0-.27 .08-.09 .27-.083 .12.048 .17.24 0 .136-.17.24-.12.048-.27-.083-.08-.09Z',
    current: 'M-.25-.18-.11 0-.25.18M-.03-.18.11 0-.03.18',
    whirlpool: 'M-.27.04a.27.27 0 1 1 .54 0c0 .24-.37.28-.4.04-.03-.15.18-.2.22-.05',
    tailwind: 'M-.24-.135H.11q.14 0 .087-.10m-.46.22h.43q.13 0 .096.09m-.51.065H.1',
    water: '',
  }[kind];
  return artwork && <path className="hr-flat-board__shield" d={artwork} />;
}

interface Vessel {
  player: RacePlayer;
  ship: RaceShip;
  cell: Cell;
}

function FlatShip({ player, ship, cell, index, count, usable, selected, label, onSelect }: Vessel & {
  index: number;
  count: number;
  usable: boolean;
  selected: boolean;
  label: string;
  onSelect?: (id: string) => void;
}) {
  const { x, y } = center(cell);
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const spacing = count > 4 ? 0.25 : 0.39;
  const left = x + (index % columns - (columns - 1) / 2) * spacing;
  const top = y + (Math.floor(index / columns) - (rows - 1) / 2) * spacing;
  const fill = count === 1 ? 5.96 : 5.8 / columns;
  const props = {
    className: 'hr-flat-board__ship',
    'aria-label': label,
    'data-testid': `hr-flat-ship-${ship.id}`,
    'data-ship-id': ship.id,
    'data-selected': selected,
    'data-row': cell.row,
    'data-col': cell.col,
    'data-progress': ship.progress,
    style: {
      ...teamInk(player.team),
      top: `${100 * top / boardSize}%`,
      left: `${100 * left / boardSize}%`,
      '--flat-ship-size': `${fill}%`,
    } as CSSProperties,
  };
  const art = (
    <span className="hr-flat-board__ship-mark" aria-hidden="true">
      <svg viewBox="0 0 22 22" focusable="false">
        <path d="M11 2.3 16.5 7v9.4l-2.1 3.1H7.6l-2.1-3.1V7Z" fill="#ffe9bd" />
        <path d="M8.3 9.6h5.4v5.6H8.3z" fill="#faf9ea" />
        <path d="M8.1 7.8h5.8M8.1 16.5h5.8" fill="none" stroke="#6e523d" strokeLinecap="round" />
        {ship.shield && <circle cx="17.8" cy="5" r="3.4" fill="#8ef2d7" stroke="#195e60" strokeWidth=".9" />}
      </svg>
      <span className="hr-flat-board__ship-index">{ship.slot + 1}</span>
    </span>
  );
  return (
    <button type="button" {...props} disabled={!usable} data-usable={usable}
      aria-pressed={usable ? selected : undefined} onClick={() => onSelect?.(ship.id)}>{art}</button>
  );
}

export function FlatBoard({ state, selectedShipId, selectableShipIds, onSelectShip, reducedMotion, fast, className }: RaceBoardProps) {
  const { lang, pick } = useI18n();
  const occupancies = new Map<string, Vessel[]>();
  for (const player of state.players) {
    for (const ship of player.ships) {
      const cell = shipCell(player.team, ship);
      const id = cellId(cell);
      const vessel = { player, ship, cell };
      const group = occupancies.get(id);
      if (group) group.push(vessel); else occupancies.set(id, [vessel]);
    }
  }
  const blockades = [...occupancies.values()].flatMap(vessels => TEAMS.flatMap(team => {
    const allies = vessels.filter(({ player, ship }) => player.team === team && ship.progress >= 0 && ship.progress < TRACK.length);
    return allies.length > 1 ? [{ team, cell: allies[0].cell }] : [];
  }));
  const dockLabel = pick({ en: 'Berths', vi: 'Bến tàu', ko: '부두', zh: '泊位' });
  const blockadeLabel = pick({ en: 'Blockade', vi: 'Chặn luồng', ko: '항로 차단', zh: '封锁水道' });
  const beacon = center(LIGHTHOUSE);
  return (
    <div className={['hr-flat-board', className].filter(Boolean).join(' ')} role="group" aria-label={word(lang, 'race')}
      data-testid="hr-flat-board" data-reduced-motion={reducedMotion || undefined} data-fast={fast || undefined}>
      <svg className="hr-flat-board__chart" viewBox="0 0 15 15" aria-hidden="true" focusable="false">
        <rect className="hr-flat-board__rim" x=".032" y=".032" width="14.936" height="14.936" rx=".49" />
        <rect className="hr-flat-board__rim-line" x=".17" y=".17" width="14.66" height="14.66" rx=".37" />
        <rect className="hr-flat-board__paper" x=".28" y=".28" width="14.44" height="14.44" rx=".31" />
        <path className="hr-flat-board__bearing" d="M.44 3.85h14.12M.44 11.15h14.12M3.85.44v14.12M11.15.44v14.12M1.6 1.6l11.8 11.8m0-11.8L1.6 13.4" />
        <path className="hr-flat-board__wake" d="M.78 5.12q.28-.15.61 0t.63 0m1.1.35q.28-.15.61 0t.63 0m6.15-.39q.28-.15.61 0t.63 0m.66.45q.28-.15.61 0t.63 0M.86 9.73q.28-.15.61 0t.63 0m1.25-.34q.28-.15.61 0t.63 0m5.94.28q.28-.15.61 0t.63 0m.67-.39q.28-.15.61 0t.63 0" />
        {TEAMS.map(team => <Dock key={team} team={team} label={dockLabel} />)}
        {TRACK.map((cell, index) => {
          const { x, y } = center(cell);
          const team = TEAMS.find(entry => STARTS[entry] === index);
          const kind = TRACK_KINDS[index];
          return (
            <g key={index} transform={`translate(${x} ${y})`} style={team && teamInk(team)} data-track-index={index}>
              <rect className={`hr-flat-board__marker${team ? ' hr-flat-board__marker--team' : ''}${kind === 'safe' ? ' hr-flat-board__marker--safe' : ''}`} x="-.43" y="-.43" width=".86" height=".86" rx=".14" />
              {kind === 'water' ? <text y=".12" textAnchor="middle" className="hr-flat-board__route-number">{index + 1}</text> : (
                <><g transform="translate(0 -.075) scale(.8)"><Signal kind={kind} /></g>
                  <text y=".31" textAnchor="middle" className="hr-flat-board__route-number hr-flat-board__route-number--marked">{index + 1}</text></>
              )}
            </g>
          );
        })}
        {TEAMS.flatMap(team => PIERS[team].map((cell, i) => {
          const { x, y } = center(cell);
          return (
            <g key={`${team}/${x}/${y}`} style={teamInk(team)}>
              <rect className="hr-flat-board__marker hr-flat-board__marker--team" x={x - 0.43} y={y - 0.43} width=".86" height=".86" rx=".14" />
              <text x={x} y={y + 0.13} textAnchor="middle" fill="#fffaf0" fontSize=".36" fontWeight="800">{i + 1}</text>
            </g>
          );
        }))}
        {TEAMS.map(team => {
          const { x, y } = center(DOCKS[team]);
          return <g key={team} transform={`translate(${x} ${y})`} style={teamInk(team)}>
            <circle className="hr-flat-board__finish" cx="0" cy="0" r=".41" />
            <text y=".14" textAnchor="middle" fill="#fff8d6" fontSize=".4" fontWeight="900">6</text>
          </g>;
        })}
        <g transform={`translate(${beacon.x} ${beacon.y})`}>
          <circle r=".39" fill="#f6d3a1" stroke="#1b5056" strokeWidth=".055" />
          <circle r=".29" fill="#fff0c9" stroke="#d98e65" strokeWidth=".055" />
          <path d="M0-.19 .15-.075 .13.13-.13.13-.15-.075Z" fill="#b8464b" />
        </g>
        {blockades.map(({ cell, team }) => {
          const { x, y } = center(cell);
          return <g key={`${team}/${cellId(cell)}`} transform={`translate(${x} ${y})`} style={teamInk(team)}
            data-testid={`hr-flat-blockade-${cell.row}-${cell.col}`} className="hr-flat-board__blockade">
            <circle className="hr-flat-board__barrier-halo" r=".49" />
            <path className="hr-flat-board__barrier-line" d="M-.34-.34 .34.34" />
            <circle className="hr-flat-board__buoy" cx="-.34" cy="-.34" r=".12" />
            <circle className="hr-flat-board__buoy" cx=".34" cy=".34" r=".12" />
          </g>;
        })}
      </svg>
      <div className="hr-flat-board__ships">
        {[...occupancies.values()].flatMap(vessels => vessels.map((vessel, index) => {
          const { player, ship, cell } = vessel;
          const usable = Boolean(onSelectShip && selectableShipIds?.includes(ship.id));
          const area = ship.progress === FINISH ? word(lang, 'docked')
            : ship.progress < 0 ? dockLabel : `${String.fromCharCode(65 + cell.col)}${cell.row + 1}`;
          const blocking = blockades.some(blockade => blockade.team === player.team && cellId(blockade.cell) === cellId(cell));
          const label = [player.name, `${word(lang, 'ship')} ${ship.slot + 1}`, area, blocking && blockadeLabel,
            ship.shield && pick({ en: 'Shielded', vi: 'Có khiên', ko: '보호 중', zh: '受保护' })].filter(Boolean).join(', ');
          return (
            <FlatShip key={ship.id} {...vessel} index={index} count={vessels.length} label={label} usable={usable}
              selected={selectedShipId === ship.id} onSelect={onSelectShip} />
          );
        }))}
      </div>
    </div>
  );
}
