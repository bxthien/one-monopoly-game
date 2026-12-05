import React, { useLayoutEffect, useRef, useState } from 'react';
import { Player } from '@one-monopoly/shared';
import { Container, Fuel, Sailboat, Ship, Snowflake, Sparkles, TrainFront, Truck } from 'lucide-react';
import { TOKEN_CONFIG } from './TokenBadge.js';
import { TokenModel } from './TokenModel.js';
import { useI18n } from '../i18n/I18nContext.js';
import { localizeBotName } from '../i18n/helpers.js';
import { getTokenLocalized } from './TokenBadge.js';
import './board-shadows.css';
import './pawn-locator.css';
import './ship-waterline.css';

interface Props {
  children?: React.ReactNode;
  player: Player;
  is3D: boolean;
  isMe?: boolean;
  isActiveTurn?: boolean;
  pingSeq?: number;
  stackIndex: number;
  stackSize: number;
  heading: number;
  idle: boolean;
  gliding?: boolean;
  exposure: number;
  cameraYaw?: number;
  cameraTilt?: number;
}

function GantryIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M2 20h9M4 20V5l4-2 13 2v3H8v12M4 12l4-4M4 17l4-4" />
      <g className="chart-gantry-load">
        <path d="M17 8v6" />
        <rect x="13" y="14" width="8" height="4" rx=".7" />
      </g>
    </svg>
  );
}

const marineTokens: ReadonlySet<Player['token']> = new Set(['ONE_APUS', 'ONE_MAGENTA', 'PILOT_BOAT', 'BUNKER_BARGE']);

const counterArt = {
  ONE_APUS: { Icon: Ship, idleMotion: 'hull' },
  ONE_MAGENTA: { Icon: Container, idleMotion: 'hull' },
  GANTRY_CRANE: { Icon: GantryIcon, idleMotion: 'hoist' },
  CONTAINER_TRUCK: { Icon: Truck, idleMotion: 'engine' },
  FREIGHT_TRAIN: { Icon: TrainFront, idleMotion: 'engine' },
  REEFER_TRUCK: { Icon: Snowflake, idleMotion: 'engine' },
  PILOT_BOAT: { Icon: Sailboat, idleMotion: 'hull' },
  BUNKER_BARGE: { Icon: Fuel, idleMotion: 'hull' },
  WOODLAND_SPRITE: { Icon: Sparkles, idleMotion: 'hull' },
};

export const Pawn3D: React.FC<Props> = ({
  player,
  is3D,
  isMe = false,
  isActiveTurn = false,
  pingSeq = 0,
  stackIndex,
  stackSize,
  heading,
  idle,
  gliding = false,
  exposure,
  cameraYaw,
  cameraTilt,
  children,
}) => {
  const { lang, locale, pick } = useI18n();
  const pawnRef = useRef<HTMLSpanElement>(null);
  const [camera, setCamera] = useState({ yaw: 0, tilt: 0 });

  useLayoutEffect(() => {
    if (!is3D) return;
    const pawn = pawnRef.current!;
    const viewport = pawn.closest('.board-viewport');
    const syncCamera = () => {
      const style = getComputedStyle(pawn);
      const yaw = parseFloat(style.getPropertyValue('--board-yaw')) || 0;
      const tilt = parseFloat(style.getPropertyValue('--board-tilt')) || 0;
      setCamera(previous => previous.yaw === yaw && previous.tilt === tilt ? previous : { yaw, tilt });
    };
    syncCamera();
    const observer = new ResizeObserver(syncCamera);
    observer.observe(viewport ?? pawn);
    return () => observer.disconnect();
  }, [is3D]);

  const cfg = TOKEN_CONFIG[player.token] || TOKEN_CONFIG.ONE_APUS;
  const tokenLoc = getTokenLocalized(player.token, lang);
  const direction = locale.compass[String(heading) as '0' | '90' | '180' | '270'] ?? `${heading}°`;
  const playerName = localizeBotName(player.name, lang);
  const label = pick({
    en: `${playerName} (${tokenLoc.label}), heading ${direction}`,
    vi: `${playerName} (${tokenLoc.label}), hướng ${direction}`,
    ko: `${playerName} (${tokenLoc.label}), 방향 ${direction}`,
    zh: `${playerName}（${tokenLoc.label}），朝向${direction}`,
  });
  const columns = Math.min(stackSize, 2);
  const row = Math.floor(stackIndex / columns);
  const rowLength = Math.min(columns, stackSize - row * columns);
  const x = stackIndex % columns - (rowLength - 1) / 2;
  const y = row - (Math.ceil(stackSize / columns) - 1) / 2;
  const effectiveYaw = cameraYaw ?? camera.yaw;
  const effectiveTilt = cameraTilt ?? camera.tilt;
  const { Icon, idleMotion } = counterArt[player.token] || counterArt.ONE_APUS;
  const marine = is3D && marineTokens.has(player.token);
  const azimuth = heading + (is3D ? effectiveYaw : 0);
  const radians = Math.PI / 180;
  // The tilted board compresses its vertical screen axis. Keep the fallback arrow on that path.
  const screenBearing = is3D
    ? Math.atan2(Math.sin(azimuth * radians) * Math.cos(effectiveTilt * radians), Math.cos(azimuth * radians)) / radians
    : heading;
  // CSS interpolates rotation matrices along the short arc, including north to east.
  const cos = Math.cos(screenBearing * radians);
  const sin = Math.sin(screenBearing * radians);
  // Normalize oval shadow angle to [-90, 90] so it always aligns with the vessel's keel
  const baseAngle = (((screenBearing + 90) % 180) + 180) % 180 - 90;

  return (
    <span
      ref={pawnRef}
      className={is3D ? 'chart-model-pawn' : 'chart-counter'}
      data-grouped={stackSize > 1}
      data-tall={player.token === 'GANTRY_CRANE' || player.token === 'WOODLAND_SPRITE' ? '' : undefined}
      data-heading={heading}
      data-marine={marine || undefined}
      data-idle-motion={idle ? idleMotion : undefined}
      data-face-left={Math.cos(azimuth * radians) < -0.01 ? '' : undefined}
      title={label}
      role="img"
      aria-label={label}
      style={{
        '--vessel-color': cfg.color,
        '--stack-x': `${x * 96}%`,
        '--stack-y': `${y * (is3D ? 72 : 96)}%`,
        '--pawn-base-angle': `${baseAngle.toFixed(1)}deg`,
        '--hull-bearing': `${azimuth}deg`,
        '--waterline-scale': Math.cos(effectiveTilt * radians),
      } as React.CSSProperties}
    >
      {marine && gliding && (
        <svg className="ship-stern-wake" viewBox="-85 -30 170 60" aria-hidden="true" focusable="false">
          <g fill="#3e999d" opacity=".58">
            <path d="M-20-8Q-45-9-80-23Q-52-19-28-16ZM-20 8Q-45 9-80 22Q-52 20-28 16Z" />
            <path d="M-24-3Q-37 0-68-1Q-46 5-24 3Z" opacity=".63" />
          </g>
          <g fill="none" stroke="#f8fff3" strokeLinecap="round">
            <path d="M-19-8Q-47-12-75-21M-19 8Q-47 12-75 21" strokeWidth="2.3" />
            <path d="M-31-4Q-43-4-52-6m-4-.7-7-1M-30 4Q-42 4-51 6m-5 1  -7 1" strokeWidth="1.5" strokeDasharray="6 2 2 2" />
          </g>
        </svg>
      )}
      {pingSeq > 0 && (
        <React.Fragment key={`sonar-${pingSeq}`}>
          <span className="pawn-sonar-wave" data-testid="pawn-sonar-ping" aria-hidden="true" />
          <span className="pawn-sonar-wave pawn-sonar-wave-2" aria-hidden="true" />
          <span className="pawn-sonar-wave pawn-sonar-wave-3" aria-hidden="true" />
        </React.Fragment>
      )}
      {is3D
        ? <TokenModel
            token={player.token}
            cameraOrbit={`${player.token === 'WOODLAND_SPRITE' ? azimuth - 90 : azimuth}deg ${effectiveTilt}deg auto`}
            idle={idle}
            exposure={exposure}
          />
        : <Icon strokeWidth={2.2} aria-hidden="true" />}
      <span className="chart-pawn-heading" aria-hidden="true"
        style={{ transform: `matrix(${cos}, ${sin}, ${-sin}, ${cos}, 0, 0)` }} />
      {pingSeq > 0 ? (
        <span
          key={`tag-ping-${pingSeq}`}
          className="pawn-indicator-tag is-pinged"
          data-testid="pawn-ping-label"
          style={{ '--tag-bg': cfg.color } as React.CSSProperties}
          aria-hidden="true"
        >
          📍 {player.name}
        </span>
      ) : isMe ? (
        <span
          className={`pawn-indicator-tag${isActiveTurn ? ' is-active-turn' : ''}`}
          data-testid="my-pawn-tag"
          style={{ '--tag-bg': '#e1007a' } as React.CSSProperties}
          aria-hidden="true"
        >
          {pick({ en: 'YOU', vi: 'BẠN', ko: '나', zh: '你' })}
        </span>
      ) : null}
      {children}
    </span>
  );
};
