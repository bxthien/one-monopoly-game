/// <reference types="vite/client" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowUpCircle,
  Box,
  Building2,
  Check,
  Compass,
  Crown,
  Flame,
  Grid3X3,
  Heart,
  House,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  Sparkles,
  Store,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { useAuth } from '../../auth/AuthContext.js';
import { submitSoloHallScore } from '../../auth/hallScore.js';
import { useI18n } from '../../i18n/I18nContext.js';
import type { GameComponentProps } from '../../registry.js';
import {
  BUILDINGS,
  FEVER_STREAK,
  GRID_CELLS,
  GRID_SIZE,
  MAX_MISSES,
  calculateBuildPopulation,
  canDemolishPlot,
  canPlaceTier,
  canReplacePlot,
  cellBonusSummary,
  cityRankIndex,
  countByTier,
  countPlacedBuildings,
  dependentNeighbors,
  emptyCity,
  floorPopulationGain,
  isGoldenFloor,
  isWaterfrontPlot,
  land,
  loadWidth,
  missingRequirements,
  pendulumPose,
  plotCoordLabel,
  readPort,
  saveKey,
  totalPopulation,
  validPlotsForTier,
  type BuildingTier,
  type CityProgress,
  type Load,
} from './campaign.js';
import { createHarbor, tier, type HarborSceneHandle } from './harborScene.js';
import { dockAudio } from './dockAudio.js';
import { flatHarbor } from './flatHarbor.js';
import { harborWords } from './words.js';
import './harbor.css';

function newRun() {
  return {
    loads: [] as Load[],
    time: 0,
    trolleyX: 0,
    x: 0,
    tilt: 0,
    dropTime: -1,
    streak: 0,
    best: 0,
    perfects: 0,
    misses: 0,
    earnedPop: 0,
    lean: 0,
    wind: 0,
    done: false,
  };
}

type Screen = 'map' | 'play' | 'failed';
type Feedback = 'aim' | 'perfect' | 'placed' | 'miss';
type MapView = '3d' | '2d';

interface ArrivalToast {
  plot: number;
  tier: BuildingTier;
  population: number;
  roofBonus: boolean;
  keptBest: boolean;
}

interface FloatingBadge {
  id: number;
  text: string;
  tone: 'normal' | 'perfect' | 'gold' | 'miss';
}

const TIER_ICONS = [House, Store, Building2, Crown] as const;

export default function HarborStack({ onBackToHub }: GameComponentProps) {
  const { lang } = useI18n();
  const { accessToken } = useAuth();
  const t = harborWords(lang);

  const [city, setCity] = useState<CityProgress>(readPort);
  const [selectedTier, setSelectedTier] = useState<BuildingTier>(0);
  const [selectedPlot, setSelectedPlot] = useState<number | null>(null);
  const [buildTarget, setBuildTarget] = useState<{ plot: number; tier: BuildingTier } | null>(null);
  const [screen, setScreen] = useState<Screen>('map');
  const [mapView, setMapView] = useState<MapView>('3d');
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(0);
  const [misses, setMisses] = useState(0);
  const [livePop, setLivePop] = useState(0);
  const [liveStreak, setLiveStreak] = useState(0);
  const [liveWind, setLiveWind] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>('aim');
  const [popups, setPopups] = useState<FloatingBadge[]>([]);
  const [offline, setOffline] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [arrival, setArrival] = useState<ArrivalToast | null>(null);
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem('harbor-sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [audio] = useState(dockAudio);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const popupId = useRef(0);

  useEffect(() => () => audio.dispose(), [audio]);

  function pushPopup(text: string, tone: FloatingBadge['tone']) {
    const id = ++popupId.current;
    setPopups((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((item) => item.id !== id));
    }, 1050);
  }

  function toggleSound() {
    if (!sound) audio.wake();
    setSound(!sound);
    try {
      localStorage.setItem('harbor-sound', sound ? 'off' : 'on');
    } catch {
      /* Device storage is optional. */
    }
  }

  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HarborSceneHandle | null>(null);
  const run = useRef(newRun());
  const playing = screen === 'play';
  const activeTier: BuildingTier = buildTarget?.tier ?? selectedTier;
  const activeSpec = BUILDINGS[activeTier];

  const population = useMemo(() => totalPopulation(city.grid), [city.grid]);
  const placedCount = useMemo(() => countPlacedBuildings(city.grid), [city.grid]);
  const tierCounts = useMemo(() => countByTier(city.grid), [city.grid]);
  const rankIdx = cityRankIndex(population);

  const validByTier = useMemo(
    () => [0, 1, 2, 3].map((tierIdx) => validPlotsForTier(city.grid, tierIdx as BuildingTier)),
    [city.grid],
  );
  const validSetForSelected = useMemo(
    () => new Set(validByTier[selectedTier]),
    [validByTier, selectedTier],
  );

  function save(next: CityProgress) {
    setCity(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  function startBuild(plot: number, targetTier: BuildingTier) {
    if (!canReplacePlot(city.grid, plot, targetTier)) return;
    setArrival(null);
    setSelectedPlot(plot);
    setSelectedTier(targetTier);
    setBuildTarget({ plot, tier: targetTier });
    if (sound) audio.wake();
    run.current = newRun();
    setCount(0);
    setMisses(0);
    setLivePop(0);
    setLiveStreak(0);
    setLiveWind(0);
    setPopups([]);
    setFeedback('aim');
    setPaused(false);
    setScreen('play');
  }

  function finishBuild(floors: number, earnedBase: number, bestStreak: number, completedRoof: boolean) {
    if (!buildTarget) return;
    const { plot, tier: builtTier } = buildTarget;
    if (floors <= 0) {
      setScreen('failed');
      return;
    }

    const finalBasePop =
      earnedBase + (completedRoof && floors >= BUILDINGS[builtTier].target ? BUILDINGS[builtTier].roofBonus : 0);
    const existing = city.grid[plot];
    const keptBest =
      existing !== null && existing.tier === builtTier && existing.population > finalBasePop;

    const nextCell = keptBest
      ? existing!
      : {
          tier: builtTier,
          floors,
          population: finalBasePop,
          bestStreak: Math.max(bestStreak, existing?.tier === builtTier ? existing.bestStreak : 0),
        };

    const nextGrid = city.grid.slice();
    nextGrid[plot] = nextCell;
    const nextTotalPop = totalPopulation(nextGrid);
    const effectiveCellPop = cellBonusSummary(nextGrid, plot).effectivePopulation;
    const nextProgress: CityProgress = {
      grid: nextGrid,
      bestPopulation: Math.max(city.bestPopulation, nextTotalPop),
      bestStreak: Math.max(city.bestStreak, bestStreak),
    };

    if (soundRef.current) {
      audio.wake();
      audio.arrive();
    }
    save(nextProgress);
    if (nextProgress.bestPopulation > 0) {
      void submitSoloHallScore(accessToken, 'harbor-stack', nextProgress.bestPopulation);
    }
    setArrival({
      plot,
      tier: builtTier,
      population: effectiveCellPop,
      roofBonus: completedRoof && !keptBest,
      keptBest,
    });
    setBuildTarget(null);
    setScreen('map');
  }

  function capEarly() {
    const r = run.current;
    if (!playing || r.done || r.loads.length < 3) return;
    r.done = true;
    finishBuild(r.loads.length, r.earnedPop, r.best, false);
  }

  function demolishSelected() {
    if (selectedPlot === null || !canDemolishPlot(city.grid, selectedPlot)) return;
    const nextGrid = city.grid.slice();
    nextGrid[selectedPlot] = null;
    save({ ...city, grid: nextGrid });
    setArrival(null);
  }

  function handleResetCity() {
    if (placedCount > 0 && !window.confirm(t.resetConfirm)) return;
    const fresh = emptyCity();
    fresh.bestPopulation = city.bestPopulation;
    fresh.bestStreak = city.bestStreak;
    save(fresh);
    setSelectedPlot(null);
    setSelectedTier(0);
    setArrival(null);
    setScreen('map');
  }

  function handlePlotClick(plot: number) {
    setArrival(null);
    const cell = city.grid[plot];
    if (!cell && selectedPlot === plot && canPlaceTier(city.grid, plot, selectedTier)) {
      startBuild(plot, selectedTier);
      return;
    }
    setSelectedPlot(plot);
  }

  function drop() {
    const r = run.current;
    if (playing && !paused && !r.done && r.dropTime < 0) {
      r.dropTime = 0;
      if (soundRef.current) {
        audio.wake();
        audio.release();
      }
    }
  }

  const actions = useRef({ finishBuild, handlePlotClick, drop, pushPopup, paused });
  actions.current = { finishBuild, handlePlotClick, drop, pushPopup, paused };

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const controller = new AbortController();
    navigator.serviceWorker
      .register('/harbor-stack-sw.js', { scope: '/harbor-stack' })
      .then((registration) => {
        const worker = registration.active ?? registration.installing ?? registration.waiting;
        if (!worker || controller.signal.aborted) return;
        const report = () => {
          if (worker.state === 'activated') setOffline(true);
        };
        worker.addEventListener('statechange', report, { signal: controller.signal });
        report();
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!playing) return;
    function hide() {
      if (document.hidden) setPaused(true);
    }
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [playing]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof Element &&
        e.target.closest('button,a,input,select,[role="menu"]')
      ) {
        return;
      }
      if (playing && e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) actions.current.drop();
      } else if ((playing || mapView === '3d') && (e.key === 'q' || e.key === 'Q')) {
        sceneRef.current?.quarterTurn(-1);
      } else if ((playing || mapView === '3d') && (e.key === 'e' || e.key === 'E')) {
        sceneRef.current?.quarterTurn(1);
      } else if ((playing || mapView === '3d') && (e.key === '0' || e.key === 'r' || e.key === 'R')) {
        sceneRef.current?.resetCamera();
      } else if ((playing || mapView === '3d') && (e.key === '+' || e.key === '=')) {
        sceneRef.current?.zoomBy(1.18);
      } else if ((playing || mapView === '3d') && e.key === '-') {
        sceneRef.current?.zoomBy(1 / 1.18);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, mapView]);

  const showCanvas = playing || mapView === '3d';

  useEffect(() => {
    if (!showCanvas) return;
    const node = host.current;
    if (!node) return;
    let canvas = document.createElement('canvas');
    node.replaceChildren(canvas);
    let scene: HarborSceneHandle;
    try {
      scene = createHarbor(canvas, {
        playing,
        grid: city.grid,
        selectedTier: activeTier,
        selectedPlot,
        revealPlot: arrival?.plot ?? null,
        onPlot: (n) => actions.current.handlePlotClick(n),
        onTapPlay: () => actions.current.drop(),
      });
    } catch {
      canvas = document.createElement('canvas');
      node.replaceChildren(canvas);
      scene = flatHarbor(canvas, playing, city.grid, activeTier, selectedPlot);
    }
    sceneRef.current = scene;

    let frame = 0;
    let previous = performance.now();
    const r = run.current;

    function tick(now: number) {
      const dt = Math.min(0.06, (now - previous) / 1000);
      previous = now;
      const n = r.loads.length;
      const width = loadWidth(activeTier, n);
      const below = r.loads[n - 1] ?? { x: 0, width: 3 };
      const falling = r.dropTime >= 0;
      const top = (n + 0.5) * tier;
      const lift = 1.95;
      let arcDrop = 0;

      if (!document.hidden && (!playing || !actions.current.paused) && (!playing || !r.done)) {
        r.time += dt;
        if (playing && !falling) {
          const swing = pendulumPose(r.time, activeTier, n, r.wind);
          r.trolleyX = swing.trolleyX;
          r.x = swing.x;
          r.tilt = swing.tilt;
          arcDrop = swing.arcDrop;
        }
        if (playing && falling) r.dropTime += dt;
      }

      const fraction = falling ? Math.min(1, r.dropTime / 0.34) : 0;
      const swayMagnitude = playing ? Math.min(0.065, r.lean * (0.011 + n * 0.0018)) : 0;
      scene.draw(
        {
          trolleyX: r.trolleyX,
          x: r.x,
          y: top + lift * (1 - fraction * fraction) + (falling ? 0 : arcDrop),
          width,
          count: n,
          time: r.time,
          released: falling,
          tilt: r.tilt,
          sway: swayMagnitude,
          fever: r.streak >= FEVER_STREAK,
        },
        r.loads,
      );

      if (playing && falling && fraction === 1 && !r.done) {
        r.dropTime = -1;
        const landed = land(r.x, width, below);
        if (landed) {
          const perfect = landed.perfect === true;
          const golden = isGoldenFloor(n);
          r.streak = perfect ? r.streak + 1 : 0;
          r.best = Math.max(r.best, r.streak);
          if (perfect) {
            r.perfects += 1;
            r.lean *= 0.5;
          } else {
            r.lean = Math.min(3.5, r.lean + Math.abs(landed.x - below.x) * 1.15);
          }

          const gain = floorPopulationGain(activeTier, perfect, r.streak, golden);
          r.earnedPop += gain;
          r.loads.push({ ...landed, golden, fever: r.streak >= FEVER_STREAK });

          if (soundRef.current) audio.landed(perfect, r.streak, golden);
          scene.triggerLandingFx(landed.x, (n + 0.5) * tier, perfect, golden);

          const nextFloors = r.loads.length;
          // Shift high-altitude wind gently starting at floor 7
          if (nextFloors >= 7) {
            const nextWind = Number(((Math.sin(nextFloors * 1.7 + r.time) * 1.6)).toFixed(1));
            r.wind = nextWind;
            setLiveWind(nextWind);
          }

          setCount(nextFloors);
          setLivePop(r.earnedPop);
          setLiveStreak(r.streak);
          setFeedback(perfect ? 'perfect' : 'placed');

          if (golden) {
            actions.current.pushPopup(`★ +${gain} (${t.goldenCrate})`, 'gold');
          } else if (perfect && r.streak >= FEVER_STREAK) {
            actions.current.pushPopup(`🔥 +${gain} · ${t.fever}`, 'gold');
          } else if (perfect) {
            actions.current.pushPopup(`+${gain} · ${t.perfect}`, 'perfect');
          } else {
            actions.current.pushPopup(`+${gain}`, 'normal');
          }

          if (nextFloors >= BUILDINGS[activeTier].target) {
            r.done = true;
            actions.current.finishBuild(nextFloors, r.earnedPop, r.best, true);
          }
        } else {
          r.streak = 0;
          r.misses += 1;
          if (soundRef.current) audio.miss();
          setMisses(r.misses);
          setLiveStreak(0);
          setFeedback('miss');
          actions.current.pushPopup(t.miss, 'miss');
          if (r.misses >= MAX_MISSES) {
            r.done = true;
            actions.current.finishBuild(r.loads.length, r.earnedPop, r.best, false);
          }
        }
      }
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (sceneRef.current === scene) sceneRef.current = null;
      scene.dispose();
      canvas.remove();
    };
  }, [showCanvas, playing, activeTier, city.grid, selectedPlot, arrival, audio]);

  const selectedCell = selectedPlot !== null ? city.grid[selectedPlot] : null;
  const selectedBonus = selectedPlot !== null ? cellBonusSummary(city.grid, selectedPlot) : null;
  const selectedMissing =
    selectedPlot !== null && !selectedCell
      ? missingRequirements(city.grid, selectedPlot, selectedTier)
      : [];
  const selectedDependents =
    selectedPlot !== null && selectedCell ? dependentNeighbors(city.grid, selectedPlot, null) : [];
  const upgradeOptions = useMemo(() => {
    if (selectedPlot === null || !selectedCell) return [];
    return ([0, 1, 2, 3] as BuildingTier[]).filter(
      (candidate) => candidate > selectedCell.tier && canReplacePlot(city.grid, selectedPlot, candidate),
    );
  }, [city.grid, selectedPlot, selectedCell]);

  const nextIsGolden = playing && isGoldenFloor(count);
  const inFever = playing && liveStreak >= FEVER_STREAK;

  return (
    <main className="harbor">
      <header className="hs-nav">
        <button type="button" onClick={onBackToHub}>
          <ArrowLeft size={16} />
          {t.hub}
        </button>
        <div className="hs-toolbar">
          <button
            type="button"
            className="hs-reset-btn"
            onClick={handleResetCity}
            disabled={playing}
            title={t.resetCity}
          >
            <RotateCcw size={15} />
            <span>{t.resetCity}</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={t.sound}
            title={t.sound}
            aria-pressed={sound}
          >
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <LanguageToggle variant="light" />
        </div>
      </header>

      <div className="hs-heading">
        <div>
          <div className="hs-title-row">
            <h1>{t.title}</h1>
            <span className="hs-rank-pill">
              <Trophy size={14} />
              {t.ranks[rankIdx]}
            </span>
          </div>
          <p>{t.subtitle}</p>
        </div>
        <div className="hs-totals">
          <span>
            <Users />
            <strong>{population.toLocaleString()}</strong> <small>{t.citizens}</small>
          </span>
          <span>
            <Trophy />
            <strong>{city.bestPopulation.toLocaleString()}</strong> <small>{t.bestPop}</small>
          </span>
          <span>
            <Anchor />
            <strong>
              {placedCount}/{GRID_CELLS}
            </strong>{' '}
            <small>{t.plotsFilled}</small>
          </span>
        </div>
      </div>

      <div className="hs-layout">
        <section className="hs-board">
          <div className="hs-bar">
            <h2>
              {playing && buildTarget
                ? `${t.buildings[buildTarget.tier]} · ${plotCoordLabel(buildTarget.plot)}`
                : mapView === '2d'
                  ? `${t.map2d} (${GRID_SIZE}×${GRID_SIZE})`
                  : t.map3d}
            </h2>
            <div className="hs-bar-actions">
              {playing ? (
                <>
                  <button
                    type="button"
                    aria-label={paused ? t.resume : t.pause}
                    title={paused ? t.resume : t.pause}
                    onClick={() => setPaused(!paused)}
                  >
                    {paused ? <Play /> : <Pause />}
                  </button>
                  <button
                    type="button"
                    aria-label={t.cancelBuild}
                    title={t.cancelBuild}
                    onClick={() => {
                      setBuildTarget(null);
                      setScreen('map');
                    }}
                  >
                    <X />
                  </button>
                </>
              ) : (
                <div className="hs-view-group" role="group" aria-label="Map View">
                  <button
                    type="button"
                    aria-pressed={mapView === '3d'}
                    onClick={() => setMapView('3d')}
                  >
                    <Box size={15} />
                    <span>{t.map3d}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mapView === '2d'}
                    onClick={() => setMapView('2d')}
                  >
                    <Grid3X3 size={15} />
                    <span>{t.map2d}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {showCanvas ? (
            <div className="hs-stage-wrap">
              <div
                className={'hs-water' + (playing ? ' hs-active' : '')}
                ref={host}
                aria-label={playing ? t.buildings[activeTier] : t.map3d}
              />

              {/* Live Gameplay Juice Overlays (Fever / Golden Crate / Wind / Floating Popups) */}
              {playing && (
                <>
                  <div className="hs-status-pills">
                    {inFever && (
                      <span className="hs-pill-fever">
                        <Flame size={14} /> {t.fever}
                      </span>
                    )}
                    {nextIsGolden && (
                      <span className="hs-pill-gold">
                        <Sparkles size={14} /> {t.goldenCrate}
                      </span>
                    )}
                    {count >= 7 && Math.abs(liveWind) >= 0.2 && (
                      <span className="hs-pill-wind">
                        <Wind size={14} /> {t.wind} {liveWind > 0 ? '→' : '←'}{' '}
                        {Math.abs(liveWind).toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="hs-popup-layer" aria-hidden="true">
                    {popups.map((item) => (
                      <span key={item.id} className={`hs-float-badge hs-tone-${item.tone}`}>
                        {item.text}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {/* Floating Bottom-Left 3D Orbit & Zoom Camera HUD */}
              <div
                className="hs-camera-hud"
                role="group"
                aria-label={t.orbitHint}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  data-testid="hs-zoom-out"
                  title={t.zoomOut}
                  aria-label={t.zoomOut}
                  onClick={() => sceneRef.current?.zoomBy(1 / 1.2)}
                >
                  <Minus size={14} />
                </button>
                <button
                  type="button"
                  data-testid="hs-zoom-in"
                  title={t.zoomIn}
                  aria-label={t.zoomIn}
                  onClick={() => sceneRef.current?.zoomBy(1.2)}
                >
                  <Plus size={14} />
                </button>
                <span className="hs-hud-divider" aria-hidden="true" />
                <button
                  type="button"
                  data-testid="hs-orbit-left"
                  title={t.rotateLeft}
                  aria-label={t.rotateLeft}
                  onClick={() => sceneRef.current?.quarterTurn(-1)}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  data-testid="hs-orbit-right"
                  title={t.rotateRight}
                  aria-label={t.rotateRight}
                  onClick={() => sceneRef.current?.quarterTurn(1)}
                >
                  <RotateCw size={14} />
                </button>
                <button
                  type="button"
                  data-testid="hs-reset-camera"
                  title={t.resetView}
                  aria-label={t.resetView}
                  onClick={() => sceneRef.current?.resetCamera()}
                >
                  <Scan size={14} />
                </button>
                <span className="hs-hud-hint">
                  <Compass size={13} aria-hidden="true" />
                  <span>{t.orbitHint}</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="hs-grid-stage">
              <div className="hs-grid-6x6" role="grid" aria-label={t.map2d}>
                {city.grid.map((cell, idx) => {
                  const coord = plotCoordLabel(idx);
                  const isValid = validSetForSelected.has(idx);
                  const isSelected = selectedPlot === idx;
                  const bonus = cell ? cellBonusSummary(city.grid, idx) : null;
                  const waterfrontEmpty = !cell && isWaterfrontPlot(idx);
                  const TierIcon = cell ? TIER_ICONS[cell.tier] : TIER_ICONS[selectedTier];
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`hs-plot-${idx}`}
                      data-coord={coord}
                      data-occupied={cell ? String(cell.tier) : undefined}
                      data-valid={isValid ? 'true' : undefined}
                      data-selected={isSelected ? 'true' : undefined}
                      className="hs-plot-cell"
                      style={
                        cell
                          ? ({
                              '--tile-color': BUILDINGS[cell.tier].color,
                              '--tile-bg': BUILDINGS[cell.tier].wall,
                            } as React.CSSProperties)
                          : isValid
                            ? ({
                                '--tile-color': BUILDINGS[selectedTier].color,
                              } as React.CSSProperties)
                            : undefined
                      }
                      onClick={() => handlePlotClick(idx)}
                      onDoubleClick={() => {
                        if (!cell && isValid) startBuild(idx, selectedTier);
                      }}
                    >
                      <span className="hs-plot-coord">{coord}</span>
                      {bonus?.district && (
                        <span className="hs-plot-tag hs-tag-gold" title={t.districtBonus}>
                          ★
                        </span>
                      )}
                      {bonus?.waterfront && (
                        <span className="hs-plot-tag hs-tag-sea" title={t.waterfrontBonus}>
                          ~
                        </span>
                      )}
                      {waterfrontEmpty && (
                        <span className="hs-plot-sea-dot" title={t.waterfrontBonus} aria-hidden="true" />
                      )}
                      {cell ? (
                        <>
                          <span className="hs-plot-icon">
                            <TierIcon size={18} />
                          </span>
                          <strong className="hs-plot-pop">
                            {bonus!.effectivePopulation.toLocaleString()}
                          </strong>
                          <small className="hs-plot-floors">
                            {cell.floors}/{BUILDINGS[cell.tier].target}
                          </small>
                        </>
                      ) : isValid ? (
                        <span className="hs-plot-open">
                          <TierIcon size={16} />
                          <span>+</span>
                        </span>
                      ) : (
                        <span className="hs-plot-locked" aria-hidden="true">
                          ·
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="hs-grid-tip">{t.strategyTip}</p>
            </div>
          )}

          {!playing && arrival && screen === 'map' && (
            <div className="hs-arrival" role="status">
              <Check size={18} />
              <strong>
                {t.buildings[arrival.tier]} ({plotCoordLabel(arrival.plot)})
              </strong>
              <span>
                {arrival.keptBest
                  ? t.keptBest
                  : `+${arrival.population.toLocaleString()} ${t.citizens.toLowerCase()}${arrival.roofBonus ? ` · ${t.roofBonus}` : ''}`}
              </span>
            </div>
          )}

          {screen === 'failed' && buildTarget && (
            <div className="hs-controls">
              <div>
                <strong>{t.buildings[buildTarget.tier]}</strong>
                <span className="hs-response hs-miss">{t.zeroFloors}</span>
              </div>
              <div className="hs-inline-actions">
                <button
                  type="button"
                  className="hs-secondary"
                  onClick={() => {
                    setBuildTarget(null);
                    setScreen('map');
                  }}
                >
                  {t.backToMap}
                </button>
                <button
                  type="button"
                  className="hs-primary"
                  onClick={() => startBuild(buildTarget.plot, buildTarget.tier)}
                >
                  <Play size={16} />
                  {t.tryAgain}
                </button>
              </div>
            </div>
          )}

          {playing && (
            <div className="hs-controls">
              <div className="hs-play-meta">
                <div className="hs-play-numbers">
                  <strong>
                    {t.floors} {count}/{activeSpec.target}
                  </strong>
                  <span className="hs-live-pop">
                    <Users size={14} /> +{livePop.toLocaleString()}
                  </span>
                  <span
                    className="hs-hearts"
                    aria-label={`${t.lives}: ${MAX_MISSES - misses}/${MAX_MISSES}`}
                  >
                    {Array.from({ length: MAX_MISSES }, (_, i) => (
                      <Heart
                        key={i}
                        size={15}
                        className={i < MAX_MISSES - misses ? 'hs-heart-full' : 'hs-heart-empty'}
                      />
                    ))}
                  </span>
                </div>
                <span role="status" className={'hs-response hs-' + feedback}>
                  {paused ? t.paused : t[feedback]}
                  {!paused && feedback === 'perfect' && liveStreak > 1 && ` ×${liveStreak}`}
                </span>
              </div>
              <div className="hs-inline-actions">
                {count >= 3 && (
                  <button type="button" className="hs-secondary" onClick={capEarly}>
                    <Check size={15} />
                    {t.capEarly}
                  </button>
                )}
                <button
                  type="button"
                  className="hs-primary"
                  onClick={paused ? () => setPaused(false) : drop}
                >
                  {paused ? <Play /> : <ArrowDown />}
                  {paused ? t.resume : t.drop}
                </button>
              </div>
            </div>
          )}
        </section>

        <aside className="hs-side">
          <section className="hs-card hs-palette">
            <div className="hs-kicker">
              <Building2 size={16} />
              {t.paletteTitle}
            </div>
            <div className="hs-tier-list">
              {BUILDINGS.map((spec) => {
                const Icon = TIER_ICONS[spec.tier];
                const openCount = validByTier[spec.tier].length;
                const active = selectedTier === spec.tier;
                const minPop = calculateBuildPopulation(spec.tier, spec.target, 0, true);
                const maxPop = calculateBuildPopulation(spec.tier, spec.target, spec.target, true);
                return (
                  <button
                    key={spec.tier}
                    type="button"
                    data-testid={`hs-tier-${spec.tier}`}
                    disabled={playing}
                    aria-pressed={active}
                    className="hs-tier-btn"
                    style={{ '--tier-color': spec.color } as React.CSSProperties}
                    onClick={() => {
                      setSelectedTier(spec.tier);
                      setArrival(null);
                    }}
                  >
                    <span className="hs-tier-badge">
                      <Icon size={17} />
                    </span>
                    <span className="hs-tier-info">
                      <span className="hs-tier-top">
                        <strong>{t.buildings[spec.tier]}</strong>
                        <span className="hs-tier-count" data-open={openCount > 0 ? 'true' : 'false'}>
                          {t.validPlots(openCount)}
                        </span>
                      </span>
                      <span className="hs-tier-reqs">
                        {spec.requires.length === 0 ? (
                          <span>{t.anyEmpty}</span>
                        ) : (
                          <>
                            <span>{t.needsAdj}:</span>
                            {spec.requires.map((req) => (
                              <span
                                key={req}
                                className="hs-req-dot"
                                style={{ background: BUILDINGS[req].color }}
                              >
                                {t.shortNames[req]}
                              </span>
                            ))}
                          </>
                        )}
                      </span>
                      <small className="hs-tier-stats">
                        {spec.target} {t.floors.toLowerCase()} · {minPop.toLocaleString()}–
                        {maxPop.toLocaleString()}+ {t.citizens.toLowerCase()} · ×{tierCounts[spec.tier]}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="hs-card hs-inspector">
            {selectedPlot === null ? (
              <>
                <div className="hs-kicker">
                  <Anchor size={16} />
                  {t.plot}
                </div>
                <p className="hs-inspector-hint">{t.choosePlotHint}</p>
                {validByTier[selectedTier].length > 0 && !playing && (
                  <button
                    type="button"
                    className="hs-primary"
                    onClick={() => startBuild(validByTier[selectedTier][0], selectedTier)}
                  >
                    <Play size={16} />
                    {t.startBuild} ({plotCoordLabel(validByTier[selectedTier][0])})
                  </button>
                )}
              </>
            ) : selectedCell ? (
              <>
                <div className="hs-kicker" style={{ color: BUILDINGS[selectedCell.tier].color }}>
                  <Anchor size={16} />
                  {t.plot} {plotCoordLabel(selectedPlot)}
                </div>
                <h2>{t.buildings[selectedCell.tier]}</h2>
                {(selectedBonus?.waterfront || selectedBonus?.district) && (
                  <div className="hs-bonus-chips">
                    {selectedBonus.waterfront && (
                      <span className="hs-bonus-sea">
                        <Waves size={13} /> {t.waterfrontBonus}
                      </span>
                    )}
                    {selectedBonus.district && (
                      <span className="hs-bonus-gold">
                        <Crown size={13} /> {t.districtBonus}
                      </span>
                    )}
                  </div>
                )}
                <div className="hs-detail">
                  <span>{t.citizens}</span>
                  <b>{selectedBonus!.effectivePopulation.toLocaleString()}</b>
                </div>
                <div className="hs-detail">
                  <span>{t.floors}</span>
                  <b>
                    {selectedCell.floors}/{BUILDINGS[selectedCell.tier].target}
                  </b>
                </div>
                <div className="hs-detail">
                  <span>{t.best}</span>
                  <b>{selectedCell.bestStreak}</b>
                </div>

                {!playing && (
                  <div className="hs-inspector-actions">
                    <button
                      type="button"
                      className="hs-primary"
                      onClick={() => startBuild(selectedPlot, selectedCell.tier)}
                    >
                      <Play size={16} />
                      {t.rebuild}
                    </button>

                    {upgradeOptions.map((nextTier) => (
                      <button
                        key={nextTier}
                        type="button"
                        className="hs-upgrade-btn"
                        style={{ '--tier-color': BUILDINGS[nextTier].color } as React.CSSProperties}
                        onClick={() => startBuild(selectedPlot, nextTier)}
                      >
                        <ArrowUpCircle size={16} />
                        {t.upgradeTo} {t.buildings[nextTier]}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="hs-danger-btn"
                      disabled={selectedDependents.length > 0}
                      onClick={demolishSelected}
                    >
                      <Trash2 size={15} />
                      {t.demolish}
                    </button>

                    {selectedDependents.length > 0 && (
                      <p className="hs-dep-warn">
                        {t.cannotDemolish}{' '}
                        <strong>{selectedDependents.map(plotCoordLabel).join(', ')}</strong>
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="hs-kicker">
                  <Anchor size={16} />
                  {t.plot} {plotCoordLabel(selectedPlot)} · {t.emptyPlot}
                </div>
                <h2>{t.buildings[selectedTier]}</h2>
                {(selectedTier === 0 || selectedTier === 2) && isWaterfrontPlot(selectedPlot) && (
                  <div className="hs-bonus-chips">
                    <span className="hs-bonus-sea">
                      <Waves size={13} /> {t.waterfrontBonus}
                    </span>
                  </div>
                )}
                {selectedMissing.length === 0 ? (
                  <>
                    <div className="hs-detail">
                      <span>{t.floors}</span>
                      <b>{BUILDINGS[selectedTier].target}</b>
                    </div>
                    <div className="hs-detail">
                      <span>{t.citizens}</span>
                      <b>
                        {calculateBuildPopulation(
                          selectedTier,
                          BUILDINGS[selectedTier].target,
                          0,
                          true,
                        ).toLocaleString()}
                        +
                      </b>
                    </div>
                    {!playing && (
                      <button
                        type="button"
                        data-testid="hs-start-build"
                        className="hs-primary"
                        onClick={() => startBuild(selectedPlot, selectedTier)}
                      >
                        <Play size={16} />
                        {t.startBuild}
                      </button>
                    )}
                  </>
                ) : (
                  <div className="hs-missing-box">
                    <p>{t.missingAdj}:</p>
                    <div className="hs-missing-chips">
                      {selectedMissing.map((req) => (
                        <button
                          key={req}
                          type="button"
                          className="hs-missing-chip"
                          style={{ background: BUILDINGS[req].color }}
                          onClick={() => setSelectedTier(req)}
                        >
                          {t.switchToBuild}: {t.buildings[req]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </aside>
      </div>
      <footer>{storageError ? t.storage : offline ? t.saved : ''}</footer>
    </main>
  );
}
