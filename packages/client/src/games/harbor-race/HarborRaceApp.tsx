import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDefaultPlayerName } from '../../auth/useDefaultPlayerName.js';
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  DoorOpen,
  Flag,
  Gauge,
  Link2,
  Plus,
  Radio,
  Sailboat,
  Ship,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Dice5,
  Compass,
  Send,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  CAPTURE_STYLES,
  DEFAULT_OPTIONS,
  TRACK,
  chooseBotMove,
  createRace,
  isLaunchRoll,
  isShipSettled,
  legalMoves,
  moveRace,
  rollRace,
  type CaptureStyle,
  type RaceOptions,
  type RaceState,
} from '@one-games/harbor-race-shared';
import { createRaceAudio } from './raceAudio.js';
import { useI18n } from '../../i18n/I18nContext.js';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { RaceBoard } from './RaceBoard.js';
import { RaceGuide } from './RaceGuide.js';
import { RaceOptionsEditor, Modal, RollDice, Timer, Victory } from './RaceControls.js';
import { readStored, saveStored, useRaceRoom, type RadioLine } from './useRaceRoom.js';
import { word, type Key } from './words.js';
import './harbor-race.css';

const roomFromUrl = () =>
  new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase() || '';
const soloKey = 'one-harbor-race-solo-v1',
  styleKey = 'one-harbor-race-style-v1';
const teamColors = { magenta: '#cb287a', teal: '#118b83', amber: '#d58a26', navy: '#284c68' };
const styles: Record<CaptureStyle, Key> = {
  random: 'random',
  broadside: 'broadside',
  ram: 'wave',
  crane: 'crane',
  kraken: 'kraken',
  orca: 'orca',
};
const presets = ['welcome', 'nice', 'hurry', 'unlucky', 'good-luck', 'gg'] as const;
const reactions = ['⚓', '🚢', '💥', '👏', '😂', '🔥', '🎲', '🐙'];
const randomDice = (count: number) =>
  Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 6));
const numberColor = (n: number) => ['#c32977', '#15887e', '#c17f24', '#345873'][n % 4];
function loadSolo(): RaceState | null {
  const saved = readStored<RaceState | null>(soloKey, null);
  if (
    !saved ||
    roomFromUrl() ||
    !['roll', 'move', 'finished'].includes(saved.phase) ||
    !Array.isArray(saved.players) ||
    saved.players.length < 2 ||
    !saved.options ||
    !Array.isArray(saved.events)
  )
    return null;
  return saved;
}
function latestCue(state: RaceState): Key | null {
  const eventTypes = state.events.map((e) => e.type);
  if (eventTypes.includes('capture')) return 'knockout';
  if (eventTypes.includes('dock')) return 'dockingToast';
  if (eventTypes.includes('three-sixes')) return 'three';
  if (eventTypes.includes('current')) return 'current';
  if (eventTypes.includes('whirlpool')) return 'whirlpool';
  if (eventTypes.includes('shield')) return 'shield';
  if (eventTypes.includes('pass')) return 'passed';
  if (eventTypes.includes('bonus-roll')) return 'extra';
  return null;
}

export function HarborRaceApp({ onBackToHub }: { onBackToHub?: () => void }) {
  const { lang } = useI18n(),
    t = (k: Key, vars?: Record<string, string | number>) => word(lang, k, vars);
  const [inviteCode] = useState(roomFromUrl);
  const net = useRaceRoom(inviteCode);
  const [solo, setSolo] = useState<RaceState | null>(loadSolo);
  const state = net.room?.state ?? (net.room ? null : solo);
  const [pane, setPane] = useState<'solo' | 'online'>(inviteCode ? 'online' : 'solo');
  const [onlineAction, setOnlineAction] = useState<'new' | 'join'>(inviteCode ? 'join' : 'new');
  const [code, setCode] = useState(inviteCode);
  const [name, setName] = useDefaultPlayerName(() =>
    readStored<string>('one-harbor-race-name-v1', ''),
  );
  const [options, setOptions] = useState<RaceOptions>({ ...DEFAULT_OPTIONS });
  const [count, setCount] = useState(2);
  const [captureStyle, setCaptureStyle] = useState<CaptureStyle>(() =>
    readStored(styleKey, 'random'),
  );
  const [view, setView] = useState<'2d' | '3d'>(() => readStored('one-harbor-race-view-v1', '3d'));
  const [sound, setSound] = useState(() => readStored('one-harbor-race-sound-v2', true));
  const [audio] = useState(createRaceAudio);
  const [fast, setFast] = useState(() => readStored('one-harbor-race-fast-v1', false));
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  const [showExit, setShowExit] = useState(false);
  const [victoryFor, setVictoryFor] = useState<string | null>(null);
  const dismissedVictory = useRef<string | null>(null);
  const [highlightShip, setHighlightShip] = useState<string | null>(null);
  const [invite, setInvite] = useState<'copied' | 'link' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chat, setChat] = useState<(typeof presets)[number]>('nice');
  const [localLines, setLocalLines] = useState<RadioLine[]>([]);
  const [localDeadline, setLocalDeadline] = useState<number | null>(null);
  const localClock = useRef<{ key: string; deadline: number } | null>(null);
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [rollReceipt, setRollReceipt] = useState<number[]>([]);
  const rollTimeout = useRef<number>(),
    noticeTimer = useRef<number>();
  const [newRound, setNewRound] = useState(0);
  const room = net.room,
    me = room ? net.playerId : 'captain',
    active = state?.players[state.activeIndex];
  const ownTurn = !!state && active?.id === me && state.phase !== 'finished';
  const host = !!room && room.hostId === me;
  const turnReady = ownTurn && !busy && !rolling && (!room || net.connected);
  const currentStyle = room?.players.find((p) => p.id === me)?.knockoutStyle ?? captureStyle;
  const raceOptions = state?.options ?? room?.options ?? options;
  const moves = useMemo(() => (state?.phase === 'move' ? legalMoves(state) : []), [state]);
  const myMoves = ownTurn ? moves : [];
  const selectable = useMemo(
    () => Array.from(new Set((ownTurn ? moves : []).map((m) => m.shipId))),
    [ownTurn, moves],
  );
  const roundKey = room ? room.id + '-' + room.round : 'solo-' + newRound;
  const revealVictory = useCallback(() => {
    if (dismissedVictory.current !== roundKey) setVictoryFor(roundKey);
  }, [roundKey]);
  const localeRef = useRef(lang);
  localeRef.current = lang;
  const inviteUrl = room
    ? new URL('/harbor-race?room=' + encodeURIComponent(room.id), window.location.origin).href
    : '';
  const back = () => onBackToHub?.();
  const flash = useCallback((id: string, text: string) => {
    window.clearTimeout(noticeTimer.current);
    setNotice({ id, text });
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2250);
  }, []);
  const previous = useRef<{ round: string; revision: number; turn: number } | null>(null);
  useEffect(() => {
    if (!state) {
      previous.current = null;
      setNotice(null);
      setRollReceipt([]);
      return;
    }
    const prev = previous.current,
      restored = !prev || prev.round !== roundKey;
    if (!restored && prev.revision === state.revision) return;
    previous.current = { round: roundKey, revision: state.revision, turn: state.turn };
    if (restored) {
      setRollReceipt(state.dice);
    }
    const roll = state.events.find((e) => e.type === 'roll');
    if (roll?.type === 'roll') {
      setRollReceipt(roll.dice);
      window.clearTimeout(rollTimeout.current);
      if (!restored) {
        setRolling(true);
        audio.diceRoll();
        const roller = state.players.find((p) => p.id === roll.playerId);
        const rollerName = roller?.id === me ? word(localeRef.current, 'you') : (roller?.name ?? '');
        const totalVal = roll.dice.length > 1
          ? `${roll.dice.join(' + ')} = ${roll.dice.reduce((a, b) => a + b, 0)}`
          : String(roll.dice[0]);
        const isBonus = isLaunchRoll(roll.dice, state.options);
        const rollBanner = word(
          localeRef.current,
          isBonus ? 'rolledBonusToast' : 'rolledToast',
          { name: rollerName, value: totalVal },
        );
        rollTimeout.current = window.setTimeout(() => {
          setRolling(false);
          audio.diceReveal(isBonus);
        }, fast ? 140 : 460);
        flash(roundKey + '-roll-' + state.revision, rollBanner);
      }
    }
    if (!restored) {
      const eventTypes = new Set(state.events.map((e) => e.type));
      if (eventTypes.has('win')) audio.victory();
      else if (eventTypes.has('capture')) audio.capture();
      else if (eventTypes.has('dock')) audio.dock();
      else if (eventTypes.has('launch')) audio.launch();
      else if (eventTypes.has('move')) audio.step(0);
    }
    if (state.phase === 'finished') {
      setNotice(null);
      if (restored) revealVictory();
      return;
    }
    const cue = !restored ? latestCue(state) : null;
    const player = state.players[state.activeIndex];
    const turnText =
      player.id === me
        ? word(localeRef.current, 'yourTurn')
        : word(localeRef.current, 'otherTurn', { name: player.name });
    if (cue) {
      flash(roundKey + '-' + state.revision, word(localeRef.current, cue));
    } else if (!roll && (restored || prev.turn !== state.turn)) {
      flash(roundKey + '-' + state.revision, turnText);
    }
  }, [state, roundKey, me, fast, flash, revealVictory, audio]);
  useEffect(() => () => audio.dispose(), [audio]);
  useEffect(() => {
    audio.setMuted(!sound);
    saveStored('one-harbor-race-sound-v2', sound);
  }, [sound, audio]);
  useEffect(
    () => () => {
      window.clearTimeout(noticeTimer.current);
      window.clearTimeout(rollTimeout.current);
    },
    [],
  );
  useEffect(() => {
    if (solo) saveStored(soloKey, solo);
  }, [solo]);
  useEffect(() => {
    if (room && solo) setSolo(null);
  }, [room, solo]);
  useEffect(() => {
    if (!invite) return;
    const id = window.setTimeout(() => setInvite(null), 4500);
    return () => clearTimeout(id);
  }, [invite]);
  useEffect(() => {
    saveStored('one-harbor-race-fast-v1', fast);
  }, [fast]);
  useEffect(() => {
    saveStored('one-harbor-race-view-v1', view);
  }, [view]);
  useEffect(() => {
    if (!solo || room || solo.phase === 'finished') {
      localClock.current = null;
      setLocalDeadline(null);
      return;
    }
    const player = solo.players[solo.activeIndex],
      revision = solo.revision;
    const turnKey = roundKey + '-' + solo.turn;
    if (localClock.current?.key !== turnKey)
      localClock.current = { key: turnKey, deadline: Date.now() + 30000 };
    const deadline = localClock.current.deadline;
    setLocalDeadline(deadline);
    const remaining = Math.max(0, deadline - Date.now());
    const playbackDelay = fast ? 430 : solo.events.some((e) => e.type === 'capture') ? 2700 : 1350;
    const delay = player.isBot ? Math.min(remaining, playbackDelay) : remaining;
    const id = window.setTimeout(
      () =>
        setSolo((current) => {
          if (!current || current.revision !== revision) return current;
          if (current.phase === 'roll')
            return rollRace(current, randomDice(current.options.diceCount));
          const move = chooseBotMove(current);
          return move
            ? moveRace(current, move.id, player.isBot ? 'random' : captureStyle)
            : current;
        }),
      delay,
    );
    return () => window.clearTimeout(id);
  }, [solo, room, roundKey, fast, captureStyle]);
  async function withBusy(task: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function startSolo() {
    void net.leave();
    const nick = name.trim().slice(0, 28) || t('you');
    saveStored('one-harbor-race-name-v1', name.trim());
    const players = Array.from({ length: count }, (_, i) => ({
      id: i ? 'pilot-' + i : 'captain',
      name: i ? ['', 'Mako', 'Coral', 'Finn'][i] : nick,
      isBot: !!i,
    }));
    setNewRound((r) => r + 1);
    setRolling(false);
    setLocalLines([]);
    setChatOpen(false);
    setVictoryFor(null);
    setSolo(createRace(players, options));
  }
  function playMove(shipId: string) {
    if (!turnReady || !state || state.phase !== 'move') return;
    const move = myMoves.find((m) => m.shipId === shipId);
    if (!move) return;
    if (room)
      void withBusy(() =>
        net.action('game:move', { round: room.round, revision: state.revision, moveId: move.id }),
      );
    else
      setSolo((prev) =>
        prev?.revision === state.revision ? moveRace(prev, move.id, captureStyle) : prev,
      );
  }
  function playRoll() {
    if (!turnReady || !state || state.phase !== 'roll') return;
    if (room)
      void withBusy(() => net.action('game:roll', { round: room.round, revision: state.revision }));
    else
      setSolo((prev) =>
        prev?.revision === state.revision
          ? rollRace(prev, randomDice(prev.options.diceCount))
          : prev,
      );
  }
  function changeStyle(style: CaptureStyle) {
    setCaptureStyle(style);
    saveStored(styleKey, style);
    if (room) void withBusy(() => net.action('room:set_style', { knockoutStyle: style }));
  }
  function sendRadio(value: string, emoji: boolean) {
    if (room)
      void net.action(
        emoji ? 'game:reaction' : 'game:quick_chat',
        emoji ? { emoji: value } : { messageId: value },
      );
    else if (state)
      setLocalLines((old) => [
        ...old.slice(-6),
        {
          playerId: me,
          playerName: state.players.find((p) => p.id === me)?.name || t('you'),
          at: Date.now(),
          ...(emoji ? { emoji: value } : { messageId: value }),
        },
      ]);
  }
  async function enter() {
    const nick = name.trim().slice(0, 28) || t('you');
    saveStored('one-harbor-race-name-v1', name.trim());
    await withBusy(() =>
      onlineAction === 'join'
        ? net.enter('room:join', nick, {
            roomId: code.trim().toUpperCase(),
            knockoutStyle: captureStyle,
          })
        : net.enter('room:create', nick, {
            options,
            seatCount: count,
            knockoutStyle: captureStyle,
          }),
    );
  }
  function leaveGame() {
    if (!room) saveStored(soloKey, null);
    setShowExit(false);
    setVictoryFor(null);
    setNotice(null);
    setRolling(false);
    setChatOpen(false);
    setLocalLines([]);
    setSolo(null);
    if (room) void net.leave();
  }
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setInvite('copied');
    } catch {
      setInvite('link');
    }
  }
  const lines = room ? net.lines : localLines;
  function setRule(next: RaceOptions) {
    if (room) {
      if (host) void withBusy(() => net.action('room:options', { options: next }));
    } else setOptions(next);
  }
  function startAgain() {
    if (room) void withBusy(() => net.action('game:rematch'));
    else if (solo) {
      setLocalLines([]);
      setNewRound((r) => r + 1);
      setVictoryFor(null);
      setSolo(
        createRace(
          solo.players.map(({ id, name, isBot, team }) => ({ id, name, isBot, team })),
          solo.options,
        ),
      );
    }
  }
  const keyAction = useRef<(e: KeyboardEvent) => void>(() => {});
  keyAction.current = (e) => {
    if (
      !state ||
      state.phase === 'finished' ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.repeat ||
      (e.target instanceof Element &&
        e.target.closest('input,textarea,select,[contenteditable],dialog')) ||
      document.querySelector('dialog[open]')
    )
      return;
    if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setFast((v) => !v);
    }
    if (e.code === 'Space' && !(e.target instanceof Element && e.target.closest('button,a'))) {
      e.preventDefault();
      playRoll();
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 4) {
      const ship = active?.ships.find((s) => s.slot === n - 1);
      if (ship) playMove(ship.id);
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => keyAction.current(e);
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const error = net.error && (
    <div role="alert" className="hr-error">
      <WifiOff size={16} />
      <span>{t(net.error)}</span>
      <button onClick={net.clearError} aria-label={t('close')}>
        <X size={15} />
      </button>
    </div>
  );
  const header = (
    <header className="hr-header">
      <div className="hr-header-inner">
        <div className="hr-brand-group">
          {(state || room || onBackToHub) && (
            <button
              aria-label={t('games')}
              title={t('games')}
              className="hr-icon"
              onClick={() => (state || room ? setShowExit(true) : back())}
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <span className="hr-brand">ONE</span>
          <span className="hr-brand-line" />
          <span className="hr-brand-title">{t('title')}</span>
        </div>
        <nav className="hr-header-actions">
          {state && (
            <>
              <button
                type="button"
                className="hr-icon"
                title={t('fast') + ' (F)'}
                aria-label={t('fast')}
                aria-pressed={fast}
                onClick={() => setFast((v) => !v)}
              >
                <Gauge size={17} />
              </button>
              <button
                className="hr-icon"
                title={t('sound')}
                aria-label={t('sound')}
                aria-pressed={sound}
                onClick={() => setSound((v) => !v)}
              >
                {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
            </>
          )}
          <RaceGuide options={raceOptions} />
          <LanguageToggle variant="light" />
        </nav>
      </div>
    </header>
  );
  return (
    <div className={'hr-app' + (state ? ' hr-playing' : '')}>
      {header}
      {!state ? (
        <main className="hr-lobby-layout">
          <section className="hr-cover">
            <img
              src="/images/harbor-race-cover.webp"
              alt=""
              className="hr-cover-image"
              fetchPriority="high"
            />
            <div className="hr-cover-shade" />
            <div className="hr-cover-copy">
              <div className="hr-cover-flag">
                <Flag size={19} fill="currentColor" />
              </div>
              <h1>{t('title')}</h1>
              <p>{t('intro')}</p>
              <div className="hr-cover-meta">
                <span>
                  <Users size={15} />
                  2–4 {t('captains')}
                </span>
                <i />
                <span>
                  <Anchor size={15} />4 {t('berths')}
                </span>
              </div>
            </div>
          </section>
          <section className="hr-setup-card">
            <div className="hr-panel-heading">
              <div className="hr-small-icon">
                {room ? <Radio size={21} /> : <Compass size={22} />}
              </div>
              <h2>{t(room ? 'lobby' : 'setup')}</h2>
            </div>
            {error}
            {room ? (
              <>
                <div className="hr-code-block">
                  <div>
                    <span className="hr-label">{t('code')}</span>
                    <b data-testid="hr-room-code">{room.id}</b>
                  </div>
                  <button className="hr-soft-btn" onClick={copyInvite}>
                    {invite === 'copied' ? <Check size={16} /> : <Copy size={16} />}{' '}
                    {t(invite === 'copied' ? 'copied' : 'copy')}
                  </button>
                </div>
                {invite === 'link' && (
                  <label>
                    {t('invite')}
                    <input readOnly value={inviteUrl} onFocus={(e) => e.target.select()} />
                  </label>
                )}
                <div className="hr-seats">
                  {Array.from({ length: room.seatCount }, (_, i) => {
                    const p = room.players.find((p) => p.seat === i);
                    return (
                      <div key={i} className="hr-seat">
                        <span
                          className="hr-seat-swatch"
                          style={{ background: p ? numberColor(i) : '#a5b6b3' }}
                        >
                          <Ship size={15} />
                        </span>
                        <b>{p ? p.name : t('open')}</b>
                        {p ? (
                          <>
                            <small>
                              {t(
                                !p.isOnline && !p.isBot
                                  ? 'offline'
                                  : p.id === room.hostId
                                    ? 'host'
                                    : p.isBot
                                      ? 'bot'
                                      : p.id === me
                                        ? 'you'
                                        : 'ready',
                              )}
                            </small>
                            {host && p.isBot && (
                              <button
                                className="hr-plain"
                                disabled={busy}
                                aria-label={t('remove') + ' ' + p.name}
                                onClick={() =>
                                  void withBusy(() =>
                                    net.action('room:remove_bot', { playerId: p.id }),
                                  )
                                }
                              >
                                <X size={14} />
                              </button>
                            )}
                          </>
                        ) : host ? (
                          <button
                            className="hr-link-inline"
                            disabled={busy}
                            onClick={() => void withBusy(() => net.action('room:add_bot'))}
                          >
                            <Plus size={13} />
                            {t('add')}
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <RaceOptionsEditor
                  options={room.options}
                  disabled={!host || busy}
                  onChange={setRule}
                />
                {room.players.length < 2 && <p className="hr-help">{t('needTwo')}</p>}
                {host ? (
                  <button
                    className="hr-primary"
                    disabled={busy || !net.connected || room.players.length < 2}
                    onClick={() => void withBusy(() => net.action('room:start'))}
                  >
                    {t('start')}
                    <ArrowRight size={17} />
                  </button>
                ) : (
                  <div className="hr-help">{t('waitHost')}</div>
                )}
                <button className="hr-link" onClick={leaveGame}>
                  {t('leave')}
                </button>
              </>
            ) : (
              <>
                <div className="hr-tabs" role="group" aria-label={t('setup')}>
                  {(['solo', 'online'] as const).map((item) => (
                    <button
                      aria-pressed={pane === item}
                      onClick={() => {
                        setPane(item);
                        net.clearError();
                      }}
                      key={item}
                    >
                      {item === 'solo' ? <Sailboat size={16} /> : <Users size={16} />} {t(item)}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (pane === 'solo') startSolo();
                    else void enter();
                  }}
                >
                  {pane === 'online' && (
                    <div className="hr-room-select">
                      <button
                        type="button"
                        aria-pressed={onlineAction === 'new'}
                        onClick={() => setOnlineAction('new')}
                      >
                        <Plus size={14} />
                        {t('create')}
                      </button>
                      <button
                        type="button"
                        aria-pressed={onlineAction === 'join'}
                        onClick={() => setOnlineAction('join')}
                      >
                        <Link2 size={14} />
                        {t('join')}
                      </button>
                    </div>
                  )}
                  <label>
                    {t('captainName')}
                    <input
                      name="captain"
                      maxLength={28}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('nameHint')}
                      autoComplete="nickname"
                    />
                  </label>
                  {pane === 'online' && onlineAction === 'join' ? (
                    <label>
                      {t('code')}
                      <input
                        data-testid="hr-code-input"
                        required
                        value={code}
                        maxLength={14}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="ABC123"
                        autoCapitalize="characters"
                        spellCheck={false}
                      />
                    </label>
                  ) : (
                    <>
                      <div className="hr-label">{t('seatCount')}</div>
                      <div className="hr-pills hr-count" role="group" aria-label={t('seatCount')}>
                        {[2, 3, 4].map((n) => (
                          <button
                            type="button"
                            aria-pressed={count === n}
                            key={n}
                            onClick={() => setCount(n)}
                          >
                            <Users size={15} />
                            {n}
                          </button>
                        ))}
                      </div>
                      <RaceOptionsEditor options={options} onChange={setRule} />
                    </>
                  )}
                  <button
                    data-testid="hr-launch"
                    className="hr-primary"
                    disabled={
                      busy || (pane === 'online' && onlineAction === 'join' && !code.trim())
                    }
                  >
                    {t(
                      busy
                        ? 'waiting'
                        : pane === 'solo'
                          ? 'start'
                          : onlineAction === 'join'
                            ? 'join'
                            : 'create',
                    )}
                    <ArrowRight size={17} />
                  </button>
                </form>
              </>
            )}
          </section>
        </main>
      ) : (
        <main className="hr-match">
          <div className="hr-table-heading">
            <div>
              <Flag size={16} />
              <h1>{t('race')}</h1>
              <span className="hr-game-mode">{t(state.options.mode)}</span>
            </div>
            <div className="hr-match-meta">
              <span>
                {room ? <Radio size={13} /> : <Sailboat size={14} />} {room ? room.id : t('solo')}
              </span>
              <button
                className="hr-icon"
                aria-label={t('exit')}
                title={t('exit')}
                onClick={() => setShowExit(true)}
              >
                <DoorOpen size={16} />
              </button>
            </div>
          </div>
          {error}
          {room && !net.connected && (
            <div className="hr-error">
              <WifiOff size={15} />
              {t('reconnecting')}
            </div>
          )}
          <div className="hr-match-layout">
            <section className="hr-stage" aria-label={t('race')}>
              <div className="hr-stage-bar">
                <span>
                  <i /> {t('seats', { n: state.players.length })}
                </span>
                <div className="hr-view-toggle">
                  {(['3d', '2d'] as const).map((v) => (
                    <button
                      data-testid={'hr-view-' + v}
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                      key={v}
                    >
                      {v.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <RaceBoard
                key={roundKey}
                onVictoryReady={revealVictory}
                selectedShipId={
                  highlightShip && selectable.includes(highlightShip) ? highlightShip : null
                }
                state={state}
                view={view}
                fast={fast}
                soundEnabled={sound}
                selectableShipIds={turnReady ? selectable : []}
                onSelectShip={playMove}
              />
              {notice && (
                <div className="hr-turn-toast" key={notice.id} role="status">
                  <Flag size={15} />
                  {notice.text}
                </div>
              )}
            </section>
            <aside className="hr-hud">
              <section className="hr-turn-panel">
                <div className="hr-turn-top">
                  <span>
                    <Flag size={12} />
                    {t('turn')} {state.turn}
                  </span>
                  <Timer deadline={room ? room.deadlineAt : localDeadline} />
                </div>
                <div className="hr-turn-main">
                  <div>
                    <h2>
                      {t(
                        state.phase === 'finished' ? 'finish' : ownTurn ? 'yourTurn' : 'otherTurn',
                        { name: active?.name ?? '' },
                      )}
                    </h2>
                    <p>
                      {state.phase === 'finished'
                        ? t('won', {
                            name: state.players.find((p) => p.id === state.winnerId)?.name ?? '',
                          })
                        : ownTurn
                          ? t(state.phase === 'move' ? 'pickShip' : 'rollHint')
                          : t('awaiting', { name: active?.name ?? '' })}
                    </p>
                  </div>
                  <RollDice
                    values={
                      rollReceipt.length
                        ? rollReceipt
                        : state.dice.length
                          ? state.dice
                          : Array(state.options.diceCount).fill(1)
                    }
                    rolling={rolling}
                  />
                </div>
                {state.phase === 'finished' ? (
                  <button className="hr-primary" onClick={() => setVictoryFor(roundKey)}>
                    {t('result')}
                    <Trophy size={16} />
                  </button>
                ) : state.phase === 'move' && ownTurn ? (
                  <div className="hr-moves" role="group" aria-label={t('pickMove')}>
                    {myMoves.map((m) => {
                      const ship = active?.ships.find((s) => s.id === m.shipId);
                      return (
                        <button
                          data-testid={'hr-move-' + m.shipId}
                          key={m.id}
                          className={m.willCapture ? 'hr-move-capture' : undefined}
                          disabled={!turnReady}
                          onFocus={() => setHighlightShip(m.shipId)}
                          onBlur={() => setHighlightShip(null)}
                          onPointerEnter={() => setHighlightShip(m.shipId)}
                          onPointerLeave={() => setHighlightShip(null)}
                          onClick={() => playMove(m.shipId)}
                        >
                          <Ship size={15} />
                          <span>
                            {t('ship')} {(ship?.slot ?? 0) + 1}
                          </span>
                          <small>
                            {m.willCapture
                              ? t('captureTag')
                              : m.to >= TRACK.length
                                ? t('pierTag', { slot: m.to - TRACK.length + 1 })
                                : t(m.kind === 'launch' ? 'launch' : 'move')}
                          </small>
                          <ChevronRight size={13} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    data-testid="hr-roll"
                    className="hr-primary"
                    disabled={!turnReady || state.phase !== 'roll'}
                    onClick={playRoll}
                  >
                    <Dice5 size={18} />
                    {t(rolling ? 'rolling' : ownTurn ? 'roll' : 'waiting')}
                  </button>
                )}
              </section>
              <section className="hr-fleet">
                <div className="hr-card-title">
                  <Anchor size={16} />
                  <h3>{t('fleet')}</h3>
                </div>
                {state.players.map((p) => {
                  const total = p.ships.length,
                    done = p.ships.filter((s) => isShipSettled(p.ships, s)).length;
                  return (
                    <div
                      className={'hr-fleet-row' + (active?.id === p.id ? ' current' : '')}
                      key={p.id}
                    >
                      <span className="hr-team-icon" style={{ color: teamColors[p.team] }}>
                        <Ship size={19} />
                      </span>
                      <div className="hr-fleet-name">
                        <b>{p.name}</b>
                        <span>{t(p.id === me ? 'you' : p.isBot ? 'bot' : 'captain')}</span>
                      </div>
                      <div
                        className="hr-ship-markers"
                        aria-label={t('progress') + ' ' + done + '/' + total}
                      >
                        {p.ships.map((s) => (
                          <i
                            key={s.id}
                            style={{
                              background: isShipSettled(p.ships, s) ? teamColors[p.team] : undefined,
                            }}
                          />
                        ))}
                      </div>
                      <small>
                        {done}/{total}
                      </small>
                    </div>
                  );
                })}
              </section>
              <div className="hr-lower-controls">
                <label className="hr-style-label">
                  <span>
                    <Zap size={15} />
                    {t('style')}
                  </span>
                  <select
                    data-testid="hr-style"
                    aria-label={t('style')}
                    disabled={busy}
                    value={currentStyle}
                    onChange={(e) => changeStyle(e.target.value as CaptureStyle)}
                  >
                    {(['random', ...CAPTURE_STYLES] as const).map((s) => (
                      <option value={s} key={s}>
                        {t(styles[s])}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="hr-radio-toggle"
                  aria-expanded={chatOpen}
                  onClick={() => setChatOpen((v) => !v)}
                >
                  <Radio size={16} />
                  <b>{t('messages')}</b>
                  <ChevronRight size={15} className={chatOpen ? 'open' : ''} />
                </button>
                {chatOpen && (
                  <div className="hr-chat">
                    <div className="hr-emoji" role="group" aria-label={t('reactions')}>
                      {reactions.map((e) => (
                        <button
                          key={e}
                          aria-label={t('react') + ' ' + e}
                          onClick={() => sendRadio(e, true)}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                    <div className="hr-chat-send">
                      <select
                        aria-label={t('quickChat')}
                        value={chat}
                        onChange={(e) => setChat(e.target.value as typeof chat)}
                      >
                        {presets.map((k) => (
                          <option value={k} key={k}>
                            {t(k)}
                          </option>
                        ))}
                      </select>
                      <button aria-label={t('send')} onClick={() => sendRadio(chat, false)}>
                        <Send size={15} />
                      </button>
                    </div>
                  </div>
                )}
                {lines.length > 0 && (
                  <ul className="hr-radio-lines" aria-live="polite">
                    {lines.slice(-3).map((line, i) => (
                      <li key={line.at + '-' + i}>
                        <b>{line.playerName}</b>{' '}
                        {line.emoji ??
                          (presets.includes(line.messageId as typeof chat)
                            ? t(line.messageId as Key)
                            : '')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </main>
      )}
      {state?.phase === 'finished' && victoryFor === roundKey && (
        <Victory
          state={state}
          again={startAgain}
          exit={leaveGame}
          onClose={() => {
            dismissedVictory.current = roundKey;
            setVictoryFor(null);
          }}
          voted={!!room?.rematchVotes.includes(me)}
        />
      )}
      {showExit && (
        <Modal label={t('exitTitle')} onCancel={() => setShowExit(false)}>
          <div className="hr-small-icon">
            <DoorOpen size={22} />
          </div>
          <h2>{t('exitTitle')}</h2>
          <div className="hr-dialog-actions">
            <button className="hr-soft-btn" onClick={() => setShowExit(false)}>
              {t('keep')}
            </button>
            <button className="hr-primary" onClick={leaveGame}>
              {t('exit')}
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export default HarborRaceApp;
