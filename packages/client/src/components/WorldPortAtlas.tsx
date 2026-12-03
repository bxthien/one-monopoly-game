import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, Crosshair, Dices, Globe2, Maximize2, Minimize2, Navigation, X } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName } from '../i18n/helpers.js';
import { localizePort, portGuide, type PortArrival, type PortGuide } from './ports/portGuide.js';
import { atlasPoint, atlasWidth as worldWidth, unwrapAtlasX } from './ports/atlasGeometry.js';
import './world-port-atlas.css';

// The coastline asset uses the same equirectangular WGS84 projection.
const harborScale = 14;
const ports = Object.values(portGuide);
const world = { x: 180, y: 90, scale: 1 };
type Camera = typeof world;

function coordinates(port: PortGuide) {
  const lat = Math.abs(port.latitude).toFixed(2);
  const lon = Math.abs(port.longitude).toFixed(2);
  return `${lat}°${port.latitude < 0 ? 'S' : 'N'} · ${lon}°${port.longitude < 0 ? 'W' : 'E'}`;
}

interface Props {
  arrival: PortArrival;
  is3D: boolean;
  onClose: () => void;
  dice?: readonly number[];
  focusTerminalOnArrival?: boolean;
  freight?: {
    status: string; actionLabel: string; onOpenTerminal: () => void;
    feeder?: { stops: { tileId: number; code: string; distanceNm: number }[]; open: (tileId?: number) => void };
  };
}

export function WorldPortAtlas(props: Props) {
  return <AtlasArrival key={props.arrival.id} {...props} />;
}

const AUTO_HIDE_MS = 4500;

function AtlasArrival({ arrival, is3D, onClose, dice, freight, focusTerminalOnArrival }: Props) {
  const { lang, locale, pick } = useI18n();
  const { port, origin } = arrival;
  const { name: portName, country: portCountry, fact: portFact } = localizePort(port, lang);
  const focus = atlasPoint(port);
  const reduceMotion = useReducedMotion();
  const isManualInspect = !arrival.playerName;
  const [overview, setOverview] = useState(false);
  const [expanded, setExpanded] = useState(isManualInspect);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(1);
  const remainingRef = useRef(AUTO_HIDE_MS);
  const shouldAutoHide = !isManualInspect && !expanded && !overview && !freight;

  useEffect(() => {
    if (!shouldAutoHide || paused) return;
    let raf = 0;
    const start = performance.now();
    const initialLeft = remainingRef.current;
    const tick = (now: number) => {
      const left = Math.max(0, initialLeft - (now - start));
      remainingRef.current = left;
      setProgress(left / AUTO_HIDE_MS);
      if (left <= 0) {
        onClose();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [shouldAutoHide, paused, onClose]);
  const [camera, setCamera] = useState<Camera>(() => reduceMotion ? { ...focus, scale: harborScale } : world);
  const currentCamera = useRef(camera);
  const map = useRef<SVGSVGElement>(null);
  const overviewButton = useRef<HTMLButtonElement>(null);
  const terminalButton = useRef<HTMLButtonElement>(null);
  const [mapSize, setMapSize] = useState({ height: 180, overviewScale: 1 });
  const { height: mapHeight, overviewScale } = mapSize;

  useEffect(() => {
    if (focusTerminalOnArrival && !document.hidden && !document.querySelector('dialog[open]') &&
        (document.activeElement === document.body || document.activeElement?.matches('[data-desk-feeder-chart], [data-atlas-feeder]'))) {
      terminalButton.current?.focus({ preventScroll: true });
    }
  }, [focusTerminalOnArrival]);

  useEffect(() => {
    if (arrival.playerName) return;
    const frame = requestAnimationFrame(() => overviewButton.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [arrival.id, arrival.playerName]);

  useLayoutEffect(() => {
    const el = map.current;
    if (!el) return;
    const resize = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      const height = worldWidth * el.clientHeight / el.clientWidth;
      const styles = getComputedStyle(el);
      const radians = (cssVariable: string) =>
        is3D ? parseFloat(styles.getPropertyValue(cssVariable)) * Math.PI / 180 : 0;
      const yaw = radians('--board-yaw');
      const stretch = 1 / Math.cos(radians('--board-tilt'));
      // Fit the entire north-up world inside the projected chart, including its corners.
      const widthNeeded = worldWidth * Math.abs(Math.cos(yaw)) + 180 * stretch * Math.abs(Math.sin(yaw));
      const heightNeeded = worldWidth * Math.abs(Math.sin(yaw)) + 180 * stretch * Math.abs(Math.cos(yaw));
      setMapSize({ height, overviewScale: Math.min(1, worldWidth / widthNeeded, height / heightNeeded) });
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [is3D]);

  const targetX = overview ? world.x : focus.x;
  const targetY = overview ? world.y : focus.y;
  const targetScale = overview ? overviewScale : harborScale;
  useEffect(() => {
    const target = { x: targetX, y: targetY, scale: targetScale };
    const start = currentCamera.current;
    if (start.x === target.x && start.y === target.y && start.scale === target.scale) return;
    const apply = (next: Camera) => { currentCamera.current = next; setCamera(next); };
    if (reduceMotion) { apply(target); return; }
    const startingAt = performance.now();
    let frame = 0;
    const move = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - startingAt) / 1050));
      if (t === 1) { apply(target); return; }
      const ease = t * t * (3 - 2 * t);
      apply({
        x: start.x + (target.x - start.x) * ease,
        y: start.y + (target.y - start.y) * ease,
        scale: start.scale * (target.scale / start.scale) ** ease,
      });
      frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [reduceMotion, targetX, targetY, targetScale]);

  const project = (x: number, y: number) => ({
    x: (x - camera.x) * camera.scale + 180,
    y: (y - camera.y) * camera.scale + mapHeight / 2,
  });
  const marker = project(focus.x, focus.y);
  const from = origin && origin.code !== port.code ? atlasPoint(origin) : null;
  // Unwrap the preceding port across the date line for trans-Pacific passages.
  if (from) from.x = unwrapAtlasX(from.x, focus.x);
  const labels: { name: string; x: number; y: number }[] = [];
  const regional = camera.scale > 2.5;
  const continents = locale.continents;
  const countries = locale.countries;
  for (const [name, longitude, latitude] of regional ? countries : continents) {
    const point = project(longitude + 180, 90 - latitude);
    if (point.x < 13 || point.x > 347 || point.y < 10 || point.y > mapHeight - 5) continue;
    if (Math.abs(point.x - marker.x) < name.length * 2.1 + 7 && Math.abs(point.y - marker.y) < 9) continue;
    if (labels.some(other => Math.abs(other.x - point.x) < (other.name.length + name.length) * 2.1 + 3 &&
          Math.abs(other.y - point.y) < 10)) continue;
    labels.push({ name, ...point });
  }
  const nmUnit = pick({ en: 'nm', vi: 'hải lý', ko: '해리', zh: '海里' });
  const arrivalCaption = arrival.playerName
    ? `${localizeBotName(arrival.playerName, lang)} · ${pick({ en: 'Port Arrival', vi: 'Cập cảng', ko: '입항', zh: '抵达港口' })}`
    : pick({ en: 'Port Chart', vi: 'Hải đồ cảng', ko: '항구 해도', zh: '港口海图' });

  return (
    <section
      className={`world-port-atlas world-port-atlas-pip${expanded || overview ? ' is-expanded' : ''}${is3D ? ' world-port-atlas-tilted' : ''}`}
      aria-label={`${pick({ en: 'Port chart', vi: 'Hải đồ cảng', ko: '항구 해도', zh: '港口海图' })} ${portName}`} data-port-code={port.code}
      data-view={overview ? 'world' : 'port'} data-latitude={port.latitude} data-longitude={port.longitude}
      data-has-freight={freight ? '' : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        const atlas = event.currentTarget;
        if (!atlas.contains(event.target as Node) || atlas.ownerDocument.querySelector('dialog[open]')) return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}>
      <div className="world-atlas-sheet">
        <header className="world-atlas-heading">
          <div>
            {overview
              ? <h3>{pick({ en: 'World Port Atlas', vi: 'Bản đồ thế giới', ko: '세계 항구 지도', zh: '世界港口海图' })}</h3>
              : <>
                <span className="world-atlas-arrival">{arrivalCaption}</span>
                <h3>{portName} <span>{portCountry}</span></h3>
              </>}
          </div>
          <nav aria-label={pick({ en: 'Chart controls', vi: 'Điều khiển hải đồ', ko: '해도 제어', zh: '海图控制' })}>
            <button ref={overviewButton} type="button" className="world-atlas-toggle" onClick={() => setOverview(value => !value)}
              aria-label={overview ? `${pick({ en: 'Back to', vi: 'Quay lại', ko: '돌아가기', zh: '返回' })} ${portName}` : pick({ en: 'View world map', vi: 'Xem bản đồ thế giới', ko: '세계 지도 보기', zh: '查看世界地图' })}>
              {overview ? <Crosshair aria-hidden="true" /> : <Globe2 aria-hidden="true" />}
              <span>{overview ? pick({ en: 'Port', vi: 'Về cảng', ko: '항구', zh: '港口' }) : pick({ en: 'World', vi: 'Toàn cầu', ko: '세계', zh: '全球' })}</span>
            </button>
            <button
              type="button"
              className="world-atlas-close"
              onClick={() => setExpanded(v => !v)}
              aria-label={expanded ? pick({ en: 'Collapse', vi: 'Thu gọn', ko: '접기', zh: '收起' }) : pick({ en: 'Expand', vi: 'Phóng to', ko: '확대', zh: '展开' })}
              title={expanded ? pick({ en: 'Collapse', vi: 'Thu gọn', ko: '접기', zh: '收起' }) : pick({ en: 'Expand', vi: 'Phóng to', ko: '확대', zh: '展开' })}
            >
              {expanded ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
            </button>
            <button type="button" className="world-atlas-close" onClick={onClose}
              aria-label={pick({ en: 'Close', vi: 'Đóng', ko: '닫기', zh: '关闭' })} title={pick({ en: 'Close', vi: 'Đóng', ko: '닫기', zh: '关闭' })}><X aria-hidden="true" /></button>
          </nav>
        </header>
        <div className="world-atlas-map-window">
          <svg ref={map} className="world-atlas-map" viewBox={`0 0 360 ${mapHeight}`}
            data-camera-x={camera.x} data-camera-y={camera.y} data-camera-scale={camera.scale}
            role="img" aria-label={`${portName}, ${portCountry}. ${coordinates(port)}`}>
            <defs>
              <pattern id="world-atlas-grid" width="15" height="15" patternUnits="userSpaceOnUse">
                <path d="M15 0H0V15" fill="none" stroke="#608d93" strokeWidth={.65 / camera.scale} opacity=".5" />
              </pattern>
            </defs>
            <g className="world-atlas-geography">
              <g transform={`translate(180 ${mapHeight / 2}) scale(${camera.scale}) translate(${-camera.x} ${-camera.y})`}>
                {(camera.scale > 1 ? [-360, 0, 360] : [0]).map(offset => (
                  <g key={offset} transform={`translate(${offset} 0)`}>
                    <image href="/images/world-atlas.svg" width="360" height="180" />
                    <rect width="360" height="180" fill="url(#world-atlas-grid)" />
                    {from && <path d={`M${from.x} ${from.y}L${focus.x} ${focus.y}`} stroke="#9c3460"
                      fill="none" strokeDasharray="3 3" strokeWidth="1.1" vectorEffect="non-scaling-stroke" />}
                    {ports.filter(other => other.code !== port.code).map(other => (
                      <circle key={other.code} cx={other.longitude + 180} cy={90 - other.latitude}
                        r={1.5 / camera.scale} fill="#376a73" stroke="#f6f5dc" strokeWidth={.55 / camera.scale} />
                    ))}
                  </g>
                ))}
              </g>
              <g className={regional ? 'world-atlas-countries' : 'world-atlas-continents'} aria-hidden="true">
                {labels.map(label => <text key={label.name} x={label.x} y={label.y}>{label.name}</text>)}
              </g>
              {!overview && regional && freight?.feeder?.stops.map(stop => {
                const other = portGuide[stop.code];
                const point = project(unwrapAtlasX(other.longitude + 180, camera.x), 90 - other.latitude);
                if (point.x < 7 || point.x > 353 || point.y < 7 || point.y > mapHeight - 7) return null;
                const dx = point.x - marker.x, dy = point.y - marker.y;
                const distance = Math.hypot(dx, dy);
                const lift = distance > 0 && distance < 14 ? 14 / distance : 1;
                const x = marker.x + dx * lift, y = marker.y + dy * lift;
                return <g key={stop.code} className="world-atlas-feeder-pin" aria-hidden="true"
                  data-atlas-feeder-pin={stop.tileId} onClick={() => freight.feeder?.open(stop.tileId)}>
                  <title>{localizePort(other, lang).name} · {stop.distanceNm} {nmUnit}</title>
                  {lift > 1 && <path d={`M${point.x} ${point.y}L${x} ${y}`} stroke="#326b73" />}
                  <circle cx={x} cy={y} r="7" fill="transparent" />
                  <circle cx={x} cy={y} r="3.5" fill="#f6f3da" stroke="#23616b" strokeWidth="1.5" />
                  <circle cx={x} cy={y} r="1.3" fill="#23616b" />
                </g>;
              })}
              <g className="world-atlas-destination" transform={`translate(${marker.x} ${marker.y})`} aria-hidden="true">
                <circle r="7.5" fill="#a5195b" opacity=".16" />
                <circle r="3.8" fill="#ac185f" stroke="#fffaf0" strokeWidth="1.3" />
                <g transform="translate(6 -12)">
                  <rect width="32" height="12" rx="2" fill="#792148" stroke="#fff7e8" strokeWidth=".75" />
                  <text x="16" y="8.4" className="world-atlas-pin-code">{port.code}</text>
                </g>
              </g>
            </g>
          </svg>
        </div>
        <footer className="world-atlas-caption">
          <div className="world-atlas-meta">
            <span className="world-atlas-coordinates">{coordinates(port)}</span>
            {dice && dice.length === 2 && <span className="world-atlas-roll"
              aria-label={`${dice[0]} + ${dice[1]}`}>
              <Dices aria-hidden="true" />{dice[0]} + {dice[1]}
            </span>}
          </div>
          <p>{overview ? `${portName} · ${portCountry}` : portFact}</p>
          {freight && <div className="world-atlas-freight" data-atlas-freight>
            <span role="status" aria-atomic="true">{freight.status}</span>
            {freight.feeder && <button type="button" className="world-atlas-feeder-open" data-atlas-feeder aria-haspopup="dialog"
              aria-label={pick({ en: `Compare ${freight.feeder.stops.length} feeder ports`, vi: `So sánh ${freight.feeder.stops.length} cảng nối chuyến`, ko: `피더 항구 ${freight.feeder.stops.length}곳 비교`, zh: `比较 ${freight.feeder.stops.length} 个支线港` })} onClick={() => freight.feeder?.open()}>
              <Navigation aria-hidden="true" />{pick({ en: 'Feeder', vi: 'Nối chuyến', ko: '피더', zh: '支线' })}
            </button>}
            <button ref={terminalButton} type="button" data-atlas-terminal onClick={freight.onOpenTerminal}>
              {freight.actionLabel}<ChevronRight aria-hidden="true" />
            </button>
          </div>}
        </footer>
        {shouldAutoHide && (
          <div className="world-atlas-autohide-track" aria-hidden="true">
            <div className="world-atlas-autohide-fill" style={{ transform: `scaleX(${progress})` }} />
          </div>
        )}
      </div>
    </section>
  );
}
