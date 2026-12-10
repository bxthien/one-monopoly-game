import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext.js';
import { submitSoloHallScore } from '../../auth/hallScore.js';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid2X2,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Ship,
  Undo2,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import type { GameComponentProps } from '../../registry.js';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useI18n } from '../../i18n/I18nContext.js';
import { dockAudio } from '../harbor-stack/dockAudio.js';
import {
  BUOY,
  currentBerth,
  move,
  newGame,
  restore,
  reverseMove,
  salvage,
  SAVE_KEY,
  status,
  TIERS,
  type Direction,
  type Game,
  type Mode,
  type Playback,
} from './engine.js';
import { fleetScene, type CameraAction } from './fleetScene.js';
import { tierIndex, tierPaint } from './fleetModels.js';
import { fleetWords } from './words.js';
import './fleetMerge.css';

const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
function initial() {
  try {
    return restore(localStorage.getItem(SAVE_KEY)) ?? newGame('classic', seed());
  } catch {
    return newGame('classic', seed());
  }
}
function setting(name: string) {
  try {
    return localStorage.getItem('one.fleet-merge.' + name);
  } catch {
    return null;
  }
}
function remember(name: string, value: string) {
  try {
    localStorage.setItem('one.fleet-merge.' + name, value);
  } catch {
    /* Private browsing */
  }
}
const keys: Record<string, Direction> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
};
const icons = { left: ArrowLeft, up: ArrowUp, down: ArrowDown, right: ArrowRight };
const format = (v: number, lang: string) => new Intl.NumberFormat(lang).format(v);
function Thumb({ value }: { value: number }) {
  const i = value === BUOY ? 12 : tierIndex(value);
  return (
    <span
      aria-hidden="true"
      className="fm-thumb"
      style={{ backgroundPositionX: (i / 12) * 100 + '%' }}
    />
  );
}
function Chart({ game, play, turn }: { game: Game; play: Playback | null; turn: number }) {
  const tide = currentBerth(game.mode, game.voyage.moves);
  return (
    <div className="fm-chart">
      <div className="fm-chart-grid" key={turn}>
        {game.voyage.cells.map((v, i) => (
          <div key={i} className={'fm-berth' + (tide === i ? ' fm-current' : '')}>
            {v !== 0 && (
              <div
                className={'fm-chart-tile' + (play ? ' fm-arrive' : '')}
                style={{ '--tier': tierPaint(v) } as React.CSSProperties}
              >
                <Thumb value={v} />
                <b>{v === BUOY ? '✦' : v}</b>
              </div>
            )}
          </div>
        ))}
        {play?.travel.map(({ from, to, value }) => {
          const start = play.reverse ? to : from,
            end = play.reverse ? from : to;
          return (
            <div
              aria-hidden="true"
              key={'slide' + from}
              className="fm-ghost"
              style={
                {
                  left: (start % 4) * 25 + '%',
                  top: Math.floor(start / 4) * 25 + '%',
                  '--dx': ((end % 4) - (start % 4)) * 100 + '%',
                  '--dy': (Math.floor(end / 4) - Math.floor(start / 4)) * 100 + '%',
                  '--tier': tierPaint(value),
                } as React.CSSProperties
              }
            >
              <div className="fm-chart-tile">
                <Thumb value={value} />
                <b>{value === BUOY ? '✦' : value}</b>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export default function FleetMergeApp({ onBackToHub }: GameComponentProps) {
  const { lang } = useI18n(),
    { accessToken } = useAuth(),
    t = fleetWords[lang];
  const [game, setGame] = useState(initial),
    ref = useRef(game);
  const [chart, setChart] = useState(() => setting('view') === 'chart'),
    [muted, setMuted] = useState(() => setting('sound') === 'off');
  const [failed, setFailed] = useState(false),
    [orbit, setOrbit] = useState(false);
  const [confirm, setConfirm] = useState<Mode | null>(null);
  const [notice, setNotice] = useState<{
    kind: 'unlock' | 'combo' | 'merge' | 'undo';
    value: number;
    points: number;
  } | null>(null);
  const [turn, setTurn] = useState(0),
    play = useRef<Playback | null>(null);
  const [audio] = useState(dockAudio);
  const scene = useRef<ReturnType<typeof fleetScene> | null>(null),
    host = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const end = status(game),
    modal = !!confirm || end !== 'active',
    isChart = chart || failed;
  useEffect(() => {
    if (end !== 'active' && game.voyage.score > 0) {
      void submitSoloHallScore(accessToken, 'fleet-merge', game.voyage.score);
    }
  }, [end]);
  const commit = useCallback((next: Game, event: Playback | null) => {
    ref.current = next;
    play.current = event;
    setGame(next);
    setTurn((n) => n + 1);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      /* Keep the game playable without storage. */
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(ref.current));
    } catch {}
    return () => audio.dispose();
  }, [audio]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 1900);
    return () => clearTimeout(id);
  }, [notice]);
  useLayoutEffect(() => {
    if (isChart || !host.current) return;
    const canvas = document.createElement('canvas');
    host.current.replaceChildren(canvas);
    try {
      scene.current = fleetScene(canvas);
    } catch {
      canvas.remove();
      setFailed(true);
      return;
    }
    const fallback = (e: Event) => {
      e.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', fallback);
    return () => {
      canvas.removeEventListener('webglcontextlost', fallback);
      scene.current?.dispose();
      scene.current = null;
      canvas.remove();
    };
  }, [isChart]);
  useLayoutEffect(() => {
    scene.current?.sync(game.voyage.cells, play.current);
    scene.current?.current(currentBerth(game.mode, game.voyage.moves));
  }, [game, isChart, turn]);
  useEffect(() => {
    scene.current?.orbitInput(orbit);
  }, [orbit, isChart]);
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal();
    else if (!modal) dialog.current?.close();
  }, [modal]);
  function sound() {
    if (!muted) audio.wake();
  }
  function steer(dir: Direction) {
    if (modal) return;
    const old = ref.current;
    const result = move(old, scene.current?.cameraRelative(dir) ?? dir);
    if (!result) return;
    sound();
    const m = result.animation.merges,
      points = result.game.voyage.score - old.voyage.score;
    if (result.game.voyage.peak > old.voyage.peak) {
      setNotice({ kind: 'unlock', value: result.game.voyage.peak, points });
      if (!muted) {
        audio.landed(true, m.length);
        audio.horn();
      }
    } else if (m.length) {
      setNotice({ kind: m.length > 1 ? 'combo' : 'merge', value: m.length, points });
      if (!muted) audio.landed(true, m.length);
    } else {
      setNotice(null);
      if (!muted) audio.release();
    }
    commit(result.game, result.animation);
  }
  function undo() {
    const old = ref.current,
      prev = salvage(old);
    if (!prev) return;
    sound();
    if (!muted) audio.release();
    setNotice({ kind: 'undo', value: prev.undos, points: 0 });
    commit(prev, reverseMove(old, prev));
  }
  function restart(mode: Mode) {
    sound();
    setConfirm(null);
    setNotice(null);
    commit(newGame(mode, seed(), ref.current), null);
  }
  function requestMode(mode: Mode) {
    if (game.voyage.moves > 0) setConfirm(mode);
    else restart(mode);
  }
  function camera(a: CameraAction) {
    scene.current?.action(a);
  }
  const handleKey = useRef((_: KeyboardEvent) => {});
  handleKey.current = (e) => {
    if (
      modal ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.defaultPrevented ||
      (e.target instanceof Element &&
        e.target.closest('input,textarea,select,[role="menu"],[role="menuitemradio"]'))
    )
      return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (keys[k]) {
      e.preventDefault();
      steer(keys[k]);
    } else if (!isChart && ['q', 'e', '+', '=', '-', '0'].includes(k)) {
      e.preventDefault();
      camera(
        k === 'q' ? 'left' : k === 'e' ? 'right' : k === '-' ? 'out' : k === '0' ? 'reset' : 'in',
      );
    }
  };
  useEffect(() => {
    const cb = (e: KeyboardEvent) => handleKey.current(e);
    window.addEventListener('keydown', cb);
    return () => window.removeEventListener('keydown', cb);
  }, []);
  function view(flat: boolean) {
    setChart(flat);
    setOrbit(false);
    play.current = null;
    remember('view', flat ? 'chart' : '3d');
  }
  return (
    <main className="fm">
      <header className="fm-nav">
        <div className="fm-nav-inner">
          <button className="fm-back" onClick={onBackToHub}>
            <ArrowLeft size={17} />
            {t.hub}
          </button>
          <div className="fm-nav-tools">
            <div className="fm-modes">
              {(['classic', 'surge'] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={m === game.mode}
                  onClick={() => m !== game.mode && requestMode(m)}
                >
                  {t[m]}
                </button>
              ))}
            </div>
            <button
              className="fm-icon"
              title={t.sound}
              aria-label={t.sound}
              aria-pressed={!muted}
              onClick={() => {
                if (muted) audio.wake();
                setMuted(!muted);
                remember('sound', muted ? 'on' : 'off');
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <LanguageToggle variant="light" />
            <button className="fm-new" aria-label={t.fresh} onClick={() => requestMode(game.mode)}>
              <RotateCcw size={15} />
              <span>{t.fresh}</span>
            </button>
          </div>
        </div>
      </header>
      <div className="fm-page">
        <div className="fm-heading">
          <div>
            <h1>{t.title}</h1>
            <p>{t.goal}</p>
          </div>
          <div className="fm-goal" aria-label={t.ladder[10]}>
            <Ship size={20} />
            2048
          </div>
        </div>
        <div className="fm-layout">
          <section className="fm-board">
            <div className="fm-board-head">
              <h2>
                <Anchor size={17} />
                {t.board}
              </h2>
              <div className="fm-views">
                <button disabled={failed} aria-pressed={!isChart} onClick={() => view(false)}>
                  <Waves />
                  {t.harbor}
                </button>
                <button aria-pressed={isChart} onClick={() => view(true)}>
                  <Grid2X2 />
                  {t.chart}
                </button>
              </div>
            </div>
            <div className="fm-stage" data-view={isChart ? '2d' : '3d'}>
              <div
                className="fm-input"
                tabIndex={0}
                aria-label={t.hint}
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0 || (!isChart && orbit)) {
                    swipe.current = null;
                    return;
                  }
                  swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerCancel={() => {
                  swipe.current = null;
                }}
                onPointerUp={(e) => {
                  const p = swipe.current;
                  swipe.current = null;
                  if (!p || e.pointerId !== p.id) return;
                  const dx = e.clientX - p.x,
                    dy = e.clientY - p.y;
                  if (Math.max(Math.abs(dx), Math.abs(dy)) < 19) return;
                  steer(
                    Math.abs(dx) > Math.abs(dy)
                      ? dx > 0
                        ? 'right'
                        : 'left'
                      : dy > 0
                        ? 'down'
                        : 'up',
                  );
                }}
              >
                {isChart ? (
                  <Chart game={game} turn={turn} play={play.current} />
                ) : (
                  <div className="fm-canvas" ref={host} />
                )}
              </div>
              {notice && (
                <div className="fm-toast" role="status" key={turn}>
                  {notice.kind === 'unlock'
                    ? t.unlocked + ' · ' + t.ladder[tierIndex(notice.value)]
                    : notice.kind === 'combo'
                      ? t.combo + ' ×' + notice.value
                      : notice.kind === 'undo'
                        ? t.undo
                        : '+' + notice.points}
                  {notice.kind === 'unlock' && play.current && play.current.merges.length > 1
                    ? ' · ' + t.combo + ' ×' + play.current.merges.length
                    : ''}
                  {(notice.kind === 'unlock' || notice.kind === 'combo') && notice.points > 0
                    ? '  +' + notice.points
                    : ''}
                </div>
              )}
              {!isChart && (
                <div className="fm-camera">
                  <button
                    title={t.orbit}
                    aria-pressed={orbit}
                    aria-label={t.orbit}
                    onClick={() => setOrbit(!orbit)}
                  >
                    <Compass />
                  </button>
                  {(
                    [
                      ['left', ChevronLeft, t.left + ' (Q)'],
                      ['right', ChevronRight, t.right + ' (E)'],
                      ['in', Plus, t.zoomIn],
                      ['out', Minus, t.zoomOut],
                      ['reset', RotateCcw, t.reset],
                    ] as const
                  ).map(([a, Icon, label]) => (
                    <button key={a} title={label} aria-label={label} onClick={() => camera(a)}>
                      <Icon />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="fm-command">
              <div>
                <span>{t.hint}</span>
                {game.mode === 'surge' && (
                  <small>
                    {t.tideHelp} {t.buoyHelp}
                  </small>
                )}
                {failed && <small>{t.unavailable}</small>}
              </div>
              <div className="fm-arrows">
                {(['left', 'up', 'down', 'right'] as const).map((dir) => {
                  const Icon = icons[dir];
                  return (
                    <button key={dir} aria-label={t[dir]} onClick={() => steer(dir)}>
                      <Icon />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
          <aside className="fm-side">
            <section className="fm-scorecard">
              <div className="fm-scores">
                <div>
                  <small>{t.score}</small>
                  <strong data-testid="fm-score">{format(game.voyage.score, lang)}</strong>
                </div>
                <div>
                  <small>{t.best}</small>
                  <b>{format(game.best, lang)}</b>
                </div>
              </div>
              <div className="fm-metrics">
                <span>
                  {t.moves} <b data-testid="fm-moves">{game.voyage.moves}</b>
                </span>
                <span>
                  {t.peak} <b>{game.voyage.peak}</b>
                </span>
              </div>
              <button
                className="fm-undo"
                title={t.undoHint}
                disabled={!game.history.length || !game.undos}
                onClick={undo}
              >
                <Undo2 size={16} />
                {t.undo}
                <b>{game.undos}/3</b>
              </button>
            </section>
            <section className="fm-log">
              <div className="fm-log-title">
                <h2>
                  <BookOpen size={18} />
                  {t.log}
                </h2>
                <span aria-label={t.discovered}>{game.discovered.length}/12</span>
              </div>
              <div className="fm-stamps">
                {TIERS.map((value, i) => (
                  <div
                    key={value}
                    className={'fm-stamp' + (game.discovered.includes(value) ? ' seen' : '')}
                    title={t.ladder[i]}
                  >
                    <Thumb value={value} />
                    <small>
                      {value}
                      {!game.discovered.includes(value) && <Lock size={9} />}
                    </small>
                    <span>{t.ladder[i]}</span>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
      <dialog
        ref={dialog}
        className="fm-dialog"
        aria-labelledby="fm-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          if (confirm) setConfirm(null);
        }}
      >
        <div className={end === 'victory' && !confirm ? 'fm-commission' : 'fm-emblem'}>
          {end === 'victory' && !confirm ? <Thumb value={2048} /> : <Anchor />}
        </div>
        <h2 id="fm-dialog-title">{confirm ? t.restart : end === 'victory' ? t.victory : t.over}</h2>
        <p>{confirm ? t.resetBody : end === 'victory' ? t.winBody : t.overBody}</p>
        {confirm ? (
          <>
            <button onClick={() => restart(confirm)}>{t.fresh}</button>
            <button onClick={() => setConfirm(null)}>{t.cancel}</button>
          </>
        ) : (
          <>
            {end === 'victory' && (
              <button
                onClick={() => {
                  setNotice(null);
                  commit({ ...game, voyage: { ...game.voyage, endless: true } }, null);
                }}
              >
                {t.endless}
              </button>
            )}
            <button onClick={() => restart(game.mode)}>{t.fresh}</button>
            {game.undos > 0 && game.history.length > 0 && (
              <button onClick={undo}>
                {t.undo} · {game.undos}/3
              </button>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
