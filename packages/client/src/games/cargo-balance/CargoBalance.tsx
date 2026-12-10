import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Container,
  Cuboid,
  Flag,
  Grid2X2,
  Move,
  RotateCw,
  Settings2,
  Ship,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useAuth } from '../../auth/AuthContext.js';
import { submitSoloHallScore } from '../../auth/hallScore.js';
import { useI18n } from '../../i18n/I18nContext.js';
import type { GameComponentProps } from '../../registry.js';
import { CargoAudio } from './audio.js';
import { CargoGame } from './physics.js';
import { BAY_Z, CARGO, type CargoEvent, type CargoSnapshot } from './spec.js';
import { CargoScene } from './Scene.js';
import { CargoThumb, Clinometer, SeaState } from './Instruments.js';
import { VoyageSetup, defaultSetup, representatives, type Setup } from './VoyageSetup.js';
import { cargoText, type CopyKey } from './words.js';
import './cargoBalance.css';

const bestKey = 'one.cargo-balance.best',
  soundKey = 'one.cargo-balance.sound';
type CameraPreset = 'quay' | 'bow' | 'top';
type Nudge = 'port' | 'starboard' | 'bow' | 'stern';
const nudges = {
  port: { x: -0.65, z: 0, label: 'port', icon: ArrowLeft },
  bow: { x: 0, z: -0.65, label: 'fore', icon: ArrowUp },
  stern: { x: 0, z: 0.65, label: 'aft', icon: ArrowDown },
  starboard: { x: 0.65, z: 0, label: 'starboard', icon: ArrowRight },
} as const;
const cameras = { quay: Cuboid, bow: Ship, top: Grid2X2 };
function stored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Optional browser storage. */
  }
}
function savedBest() {
  const value = Number(stored(bestKey));
  return Number.isFinite(value) && value > 0 ? value : 0;
}
function NativeSheet({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    if (dialog) {
      dialog.setAttribute('closedby', 'any');
      if (!dialog.open) dialog.showModal();
    }
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  return (
    <dialog
      className="cb-dialog"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        if (!e.currentTarget.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <article>{children}</article>
    </dialog>
  );
}
export default function CargoBalance({ onBackToHub }: GameComponentProps) {
  const { lang } = useI18n(),
    t = useCallback(
      (key: CopyKey, vars?: Record<string, string>) => cargoText(lang, key, vars),
      [lang],
    );
  const [setup, setSetup] = useState<Setup>(defaultSetup);
  const [game, setGame] = useState<CargoGame | null>(null);
  const [snapshot, setSnapshot] = useState<CargoSnapshot | null>(null);
  const [serial, setSerial] = useState(0);
  const { accessToken } = useAuth();
  const [best, setBest] = useState(savedBest),
    bestRef = useRef(best);
  const [sound, setSound] = useState(() => stored(soundKey) !== 'off');
  const audio = useRef<CargoAudio | null>(null);
  const [modal, setModal] = useState<'rules' | 'hub' | 'setup' | 'result' | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('quay'),
    [cameraToken, setCameraToken] = useState(0);
  const [trimPulse, setTrimPulse] = useState(false);
  const currentGame = useRef<CargoGame | null>(null);
  const trimTimer = useRef<number>(),
    keyAction = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    const a = new CargoAudio();
    audio.current = a;
    return () => {
      a.dispose();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    audio.current?.setEnabled(sound);
    remember(soundKey, sound ? 'on' : 'off');
  }, [sound]);
  useEffect(() => () => window.clearTimeout(trimTimer.current), []);
  const paused = modal === 'rules' || modal === 'hub' || modal === 'setup';
  const aiTurn = snapshot?.mode === 'ai' && snapshot.seat === 1 && snapshot.phase !== 'over';
  const canAim = !!game && snapshot?.phase === 'aiming' && !aiTurn && !modal;
  const canRotate = !!snapshot && CARGO[snapshot.current].length >= BAY_Z;
  function seatName(seat: number) {
    return setup.mode === 'ai' && seat === 1
      ? 'AI · ' + t(setup.difficulty)
      : t(seat === 0 ? 'seat1' : 'seat2');
  }
  function launch() {
    audio.current?.unlock();
    window.clearTimeout(trimTimer.current);
    setTrimPulse(false);
    const next = new CargoGame({
      mode: setup.mode,
      vessel: setup.vessel,
      difficulty: setup.difficulty,
      dynamicSwell: setup.dynamicSwell,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    });
    currentGame.current = next;
    setGame(next);
    setSnapshot(next.snapshot());
    setSerial((v) => v + 1);
    setModal(null);
    setPreset('quay');
    setCameraToken((v) => v + 1);
  }
  const updateFrame = useCallback(
    (s: CargoSnapshot, events: readonly CargoEvent[]) => {
      if (currentGame.current !== game) return;
      setSnapshot(s);
      audio.current?.update(s, events);
      if (s.mode === 'solo' && s.score > bestRef.current) {
        bestRef.current = s.score;
        setBest(s.score);
        remember(bestKey, String(s.score));
      }
      if (events.some((e) => e.kind === 'trim')) {
        clearTimeout(trimTimer.current);
        setTrimPulse(true);
        trimTimer.current = window.setTimeout(() => setTrimPulse(false), 1650);
      }
    },
    [game],
  );
  const phase = snapshot?.phase,
    seat = snapshot?.seat,
    drops = snapshot?.drops;
  useEffect(() => {
    if (!game || !aiTurn || phase !== 'aiming' || paused) return;
    let release: number | undefined;
    const decide = window.setTimeout(() => {
      const before = game.snapshot();
      if (before.seat !== 1 || before.phase !== 'aiming' || currentGame.current !== game) return;
      const aim = game.aiAim();
      if (aim.rotated !== before.guide.aim.rotated) game.rotate();
      game.aimAt(aim.x, aim.z);
      setSnapshot(game.snapshot());
      release = window.setTimeout(() => {
        if (currentGame.current === game && game.snapshot().seat === 1) {
          game.drop();
          setSnapshot(game.snapshot());
        }
      }, 600);
    }, 550);
    return () => {
      clearTimeout(decide);
      clearTimeout(release);
    };
  }, [game, aiTurn, phase, seat, drops, paused]);
  useEffect(() => {
    if (phase !== 'over') return;
    if (snapshot?.mode === 'solo' && snapshot.score > 0) {
      void submitSoloHallScore(accessToken, 'cargo-balance', snapshot.score);
    }
    const timer = window.setTimeout(() => setModal((previous) => previous ?? 'result'), 850);
    return () => clearTimeout(timer);
  }, [phase, game]);
  function refresh() {
    if (game) setSnapshot(game.snapshot());
  }
  function nudge(dir: Nudge) {
    if (!canAim || !game) return;
    const delta = nudges[dir];
    game.nudge(delta.x, delta.z);
    refresh();
  }
  function rotate() {
    if (canAim && canRotate && game) {
      game.rotate();
      refresh();
    }
  }
  function drop() {
    if (canAim && game) {
      audio.current?.unlock();
      game.drop();
      refresh();
    }
  }
  function toggleSound() {
    const next = !sound;
    audio.current?.setEnabled(next);
    if (next) audio.current?.unlock();
    setSound(next);
  }
  function setCamera(v: CameraPreset) {
    setPreset(v);
    setCameraToken((n) => n + 1);
  }
  function end(toHub: boolean) {
    currentGame.current = null;
    setGame(null);
    setSnapshot(null);
    setModal(null);
    setTrimPulse(false);
    clearTimeout(trimTimer.current);
    if (toHub) onBackToHub?.();
  }
  keyAction.current = (e) => {
    if (
      !canAim ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      (e.repeat && [' ', 'r', 'R'].includes(e.key)) ||
      (e.target instanceof Element &&
        e.target.closest('dialog,select,input,textarea,[contenteditable],.cb-header'))
    )
      return;
    const dir: Record<string, Nudge> = {
      arrowleft: 'port',
      a: 'port',
      arrowright: 'starboard',
      d: 'starboard',
      arrowup: 'bow',
      w: 'bow',
      arrowdown: 'stern',
      s: 'stern',
    };
    const key = e.key.toLowerCase();
    if (key in dir) {
      e.preventDefault();
      nudge(dir[key]);
    } else if (key === 'r') {
      e.preventDefault();
      rotate();
    } else if (key === ' ') {
      e.preventDefault();
      drop();
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyAction.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const num = (v: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(v);
  const close = () => setModal(null);
  const pressedLong = snapshot && canRotate;
  const header = (
    <header className="cb-header">
      <div className="cb-header-inner">
        <div className="cb-brand-group">
          {(onBackToHub || game) && (
            <button
              className="cb-hub-btn"
              data-testid="cb-exit"
              aria-label={t(onBackToHub ? 'hub' : 'choose')}
              title={t(onBackToHub ? 'hub' : 'choose')}
              onClick={() => (game ? setModal(onBackToHub ? 'hub' : 'setup') : onBackToHub?.())}
            >
              <ArrowLeft size={16} />
              <span>{t(onBackToHub ? 'hub' : 'choose')}</span>
            </button>
          )}
          <b className="cb-one-logo">ONE</b>
          <i />
          <strong>{t('title')}</strong>
        </div>
        <div className="cb-header-tools">
          <button
            className="cb-icon-btn"
            data-testid="cb-sound"
            aria-pressed={sound}
            aria-label={t('sound')}
            title={t(sound ? 'soundOn' : 'soundOff')}
            onClick={toggleSound}
          >
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button
            data-testid="cb-rules"
            className="cb-rules-btn"
            aria-haspopup="dialog"
            onClick={() => setModal('rules')}
          >
            <BookOpen size={15} />
            <span>{t('rules')}</span>
          </button>
          <LanguageToggle variant="light" />
        </div>
      </div>
    </header>
  );
  return (
    <div className="cb-app">
      {header}
      {!game || !snapshot ? (
        <VoyageSetup setup={setup} onChange={setSetup} onStart={launch} t={t} />
      ) : (
        <main
          className="cb-match"
          data-testid="cb-match"
          data-mode={snapshot.mode}
          data-vessel={snapshot.vessel}
          data-phase={snapshot.phase}
          data-seat={snapshot.seat}
          data-drops={snapshot.drops}
          data-weather={snapshot.weather.id}
        >
          <div className="cb-match-heading">
            <div className="cb-voyage-label">
              <span className="cb-vessel-icon">
                <Ship size={20} />
              </span>
              <div>
                <small>{t(snapshot.mode)}</small>
                <h1>{t(snapshot.vessel)}</h1>
              </div>
            </div>
            <div className="cb-heading-side">
              <SeaState snapshot={snapshot} t={t} />
              <button
                className="cb-icon-btn"
                aria-label={t('choose')}
                title={t('choose')}
                onClick={() => setModal('setup')}
              >
                <Settings2 size={16} />
              </button>
            </div>
          </div>
          <div className="cb-match-grid">
            <section
              className="cb-deck"
              data-testid="cb-deck"
              data-aim-x={snapshot.guide.aim.x}
              data-aim-z={snapshot.guide.aim.z}
              data-aim-rotation={snapshot.guide.aim.rotated}
              data-camera={preset}
              aria-label={t('stage')}
            >
              <div className="cb-view-bar">
                <span>
                  <i />
                  {t('stage')}
                </span>
                <div role="group" aria-label={t('camera')}>
                  {(['quay', 'bow', 'top'] as const).map((v) => {
                    const Icon = cameras[v];
                    return (
                      <button
                        key={v}
                        data-testid={'cb-camera-' + v}
                        aria-pressed={preset === v}
                        onClick={() => setCamera(v)}
                      >
                        <Icon size={14} />
                        <span>{t(v)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="cb-scene-wrap">
                <CargoScene
                  key={serial}
                  game={game}
                  preset={preset}
                  cameraToken={cameraToken}
                  disabled={!canAim}
                  paused={paused}
                  onFrame={updateFrame}
                />
                {trimPulse && phase !== 'over' && (
                  <div className="cb-trim-toast" role="status">
                    <Check size={15} />
                    {t('trim')} <b>{snapshot.multiplier.toFixed(1)}×</b>
                  </div>
                )}
                {phase === 'over' && !modal && (
                  <button className="cb-show-result" onClick={() => setModal('result')}>
                    <Flag size={15} />
                    {t('over')}
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
              <div className="cb-scene-footer">
                <Move size={13} />
                <span className="cb-desktop-hint">{t('aimHint')}</span>
                <span className="cb-touch-hint">{t('touchHint')}</span>
              </div>
            </section>
            <aside className="cb-hud">
              <section className="cb-score-card">
                {snapshot.mode === 'solo' ? (
                  <div className="cb-score-main">
                    <div>
                      <span>{t('score')}</span>
                      <b data-testid="cb-score" data-value={snapshot.score}>
                        {num(snapshot.score)}
                      </b>
                    </div>
                    <div className="cb-best">
                      <Trophy size={15} />
                      <span>{t('best')}</span>
                      <strong data-testid="cb-best" data-value={best}>
                        {num(best)}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="cb-duty">
                    <img src={representatives[setup.avatars[snapshot.seat]]} alt="" />
                    <div>
                      <span>{t('turn')}</span>
                      <b>{seatName(snapshot.seat)}</b>
                    </div>
                    <Flag size={17} />
                  </div>
                )}
                <div className="cb-stats">
                  <div>
                    <span>{t('load')}</span>
                    <b data-testid="cb-tonnes" data-value={snapshot.tonnes}>
                      {num(snapshot.tonnes)} t
                    </b>
                  </div>
                  <div>
                    <span>{t('loaded')}</span>
                    <b data-testid="cb-loaded" data-value={snapshot.loaded}>
                      {num(snapshot.loaded)}
                    </b>
                  </div>
                  {snapshot.mode === 'solo' && (
                    <div>
                      <span>{t('streak')}</span>
                      <b>{snapshot.multiplier.toFixed(1)}×</b>
                    </div>
                  )}
                </div>
              </section>
              <Clinometer s={snapshot} t={t} />
              <section
                className="cb-panel cb-working"
                data-testid="cb-spreader"
                data-cargo={snapshot.current}
                data-risk={snapshot.guide.risk}
              >
                <h3>
                  <Container size={15} />
                  {t('spreader')}
                </h3>
                <div className="cb-current">
                  <CargoThumb type={snapshot.current} />
                  <div>
                    <b>{t(snapshot.current)}</b>
                    <span>{CARGO[snapshot.current].tonnes} t</span>
                  </div>
                </div>
                <div className={'cb-risk cb-risk-' + snapshot.guide.risk}>
                  <i />
                  {t(snapshot.guide.risk)}
                </div>
                <div className="cb-manifest">
                  <span>{t('next')}</span>
                  <ol>
                    {snapshot.next.map((cargo, i) => (
                      <li key={i}>
                        <CargoThumb type={cargo} />
                        <span>{t(cargo)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="cb-controls">
                  <div className="cb-control-heading">
                    <span>{t('nudge')}</span>
                    <button
                      data-testid="cb-rotate"
                      className="cb-rotate"
                      aria-label={t('rotate')}
                      title={t('rotate') + ' (R)'}
                      disabled={!canAim || !pressedLong}
                      onClick={rotate}
                    >
                      <RotateCw size={13} />
                      90°
                    </button>
                  </div>
                  <div className="cb-nudges" role="group" aria-label={t('nudge')}>
                    {(Object.keys(nudges) as Nudge[]).map((id) => {
                      const { label, icon: Icon } = nudges[id];
                      return (
                        <button
                          data-testid={'cb-nudge-' + id}
                          key={id}
                          aria-label={t(label)}
                          title={t(label)}
                          disabled={!canAim}
                          onClick={() => nudge(id)}
                        >
                          <Icon size={16} />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    data-testid="cb-drop"
                    className="cb-primary cb-release"
                    disabled={!canAim || !snapshot.guide.legal}
                    onClick={drop}
                  >
                    <ArrowDownToLine size={16} />
                    {t(
                      phase === 'over'
                        ? 'over'
                        : phase === 'settling'
                          ? 'settling'
                          : aiTurn
                            ? 'aiTurn'
                            : snapshot.guide.legal
                              ? 'drop'
                              : 'chooseAim',
                    )}
                  </button>
                </div>
              </section>
            </aside>
          </div>
        </main>
      )}
      {modal === 'rules' && (
        <NativeSheet title={t('instructions')} onClose={close}>
          <div className="cb-dialog-top">
            <span className="cb-sheet-icon">
              <BookOpen size={20} />
            </span>
            <button className="cb-icon-btn" aria-label={t('close')} onClick={close}>
              <X size={17} />
            </button>
          </div>
          <h2>{t('instructions')}</h2>
          <p>{t('objective')}</p>
          {(
            [
              ['controls', 'controlsText'],
              ['trim', 'trimText'],
              ['duel', 'duelText'],
            ] as const
          ).map(([head, text]) => (
            <section key={head}>
              <h3>{t(head)}</h3>
              <p>{t(text)}</p>
            </section>
          ))}
        </NativeSheet>
      )}
      {(modal === 'hub' || modal === 'setup') && (
        <NativeSheet title={t('exitTitle')} onClose={close}>
          <span className="cb-sheet-icon">
            <Compass size={21} />
          </span>
          <h2>{t('exitTitle')}</h2>
          <div className="cb-dialog-actions">
            <button className="cb-secondary" onClick={close}>
              {t('resume')}
            </button>
            <button className="cb-primary" onClick={() => end(modal === 'hub')}>
              {t(modal === 'hub' ? 'hub' : 'choose')}
              <ArrowRight size={15} />
            </button>
          </div>
        </NativeSheet>
      )}
      {modal === 'result' && snapshot && (
        <NativeSheet title={t('over')} onClose={close}>
          <div className="cb-dialog-top">
            <span className="cb-sheet-icon">
              <Flag size={21} />
            </span>
            <button className="cb-icon-btn" aria-label={t('close')} onClick={close}>
              <X size={16} />
            </button>
          </div>
          <p className="cb-result-label">
            {t(snapshot.reason === 'capsize' ? 'capsize' : 'overboard')}
          </p>
          <h2>
            {snapshot.mode === 'solo'
              ? t('over')
              : t('win', { name: seatName(snapshot.loserSeat === 0 ? 1 : 0) })}
          </h2>
          {snapshot.mode !== 'solo' && (
            <p>{t('responsible', { name: seatName(snapshot.loserSeat ?? snapshot.seat) })}</p>
          )}
          <div className="cb-result-stats">
            <div>
              <small>{t(snapshot.mode === 'solo' ? 'score' : 'load')}</small>
              <b>{snapshot.mode === 'solo' ? num(snapshot.score) : num(snapshot.tonnes) + ' t'}</b>
            </div>
            <div>
              <small>{t('loaded')}</small>
              <b>{num(snapshot.loaded)}</b>
            </div>
          </div>
          <div className="cb-dialog-actions">
            <button className="cb-secondary" onClick={() => end(false)}>
              {t('choose')}
            </button>
            <button className="cb-primary" onClick={launch}>
              {t('restart')}
              <ArrowRight size={15} />
            </button>
          </div>
        </NativeSheet>
      )}
    </div>
  );
}
