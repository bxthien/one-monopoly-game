import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Crown,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  Spade,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  categories,
  defaults,
  getRankTier,
  personalities,
  type BotPersonality,
  type CardBackStyle,
  type EloResultEntry,
  type TableTheme,
} from '@one-games/poker-shared';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { TierCrest } from '../../components/RankBadges.js';
import { AccountMenu } from '../../auth/AccountMenu.js';
import { useAuth, type PlatformProfile } from '../../auth/AuthContext.js';
import { CustomCard } from './CustomCard.js';
import { ChipStack } from './ChipStack.js';
import { PokerTable } from './PokerTable.js';
import { usePokerRoom } from './usePokerRoom.js';
import { useWords } from './words.js';
import { unlock } from './pokerAudio.js';
import './poker.css';
const themes = {
  emerald: 'Monte Carlo Emerald',
  obsidian: 'Obsidian VIP',
  burgundy: 'Burgundy Royale',
};
function Choice({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string | number;
  items: (string | number | [string | number, string])[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="pr-field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {items.map((item) => {
          const [v, name] = Array.isArray(item) ? item : [item, item];
          return (
            <option key={v} value={v}>
              {name}
            </option>
          );
        })}
      </select>
    </label>
  );
}
export default function PokerApp({
  onBackToHub,
}: {
  onBackToHub?: () => void;
}) {
  const { t, handName } = useWords(),
    auth = useAuth(),
    game = usePokerRoom(auth.accessToken, () => void auth.refreshProfile()),
    [code, setCode] = useState(
      new URLSearchParams(location.search).get('room') ?? '',
    ),
    [online, setOnline] = useState(!!code);
  const [name, setName] = useState(
      auth.profile?.displayName ?? localStorage.getItem('royale.name') ?? 'Guest',
    ),
    [opts, setOpts] = useState(defaults);
  const [theme, setTheme] = useState<TableTheme>(
      (localStorage.getItem('royale.theme') as TableTheme) || 'emerald',
    ),
    [back, setBack] = useState<CardBackStyle>(
      (localStorage.getItem('royale.back') as CardBackStyle) || 'emerald',
    ),
    [pro, setPro] = useState(localStorage.getItem('royale.pro') === 'true'),
    [mute, setMute] = useState(localStorage.getItem('royale.mute') === '1');
  const [bot, setBot] = useState<BotPersonality>('professor'),
    [qr, setQr] = useState(''),
    [copied, setCopied] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null),
    [modal, setModal] = useState<'guide' | 'settings' | 'exit' | 'leaderboard'>('guide'),
    [lbTab, setLbTab] = useState<'rank' | 'history'>('rank'),
    [leaderboard, setLeaderboard] = useState<{
      entries: PlatformProfile[];
      me: PlatformProfile | null;
    }>({ entries: [], me: null }),
    [history, setHistory] = useState<
      Array<{
        id: string;
        roomCode: string;
        handsPlayed: number;
        players: EloResultEntry[];
        createdAt: string;
      }>
    >([]),
    [lbLoading, setLbLoading] = useState(false);
  const room = game.room,
    url = room ? location.origin + '/poker?room=' + room.code : '';
  useEffect(() => {
    if (auth.profile?.displayName) {
      setName(auth.profile.displayName);
    }
  }, [auth.profile?.displayName]);
  useEffect(() => {
    if (url) void QRCode.toDataURL(url, { width: 112, margin: 1 }).then(setQr);
  }, [url]);
  useEffect(() => {
    localStorage.setItem('royale.name', name);
    localStorage.setItem('royale.theme', theme);
    localStorage.setItem('royale.back', back);
    localStorage.setItem('royale.pro', String(pro));
    localStorage.setItem('royale.mute', mute ? '1' : '0');
  }, [name, theme, back, pro, mute]);
  async function loadLeaderboard() {
    setLbLoading(true);
    try {
      const origin =
        (
          import.meta as ImportMeta & { env?: Record<string, string> }
        ).env?.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
      const headers: Record<string, string> = auth.accessToken
        ? { Authorization: `Bearer ${auth.accessToken}` }
        : {};
      const lbRes = await fetch(`${origin}/api/poker/leaderboard?limit=50`, { headers });
      if (lbRes.ok) {
        const data = (await lbRes.json()) as {
          entries: PlatformProfile[];
          me: PlatformProfile | null;
        };
        setLeaderboard({ entries: data.entries ?? [], me: data.me ?? null });
      }
      if (auth.accessToken) {
        const hRes = await fetch(`${origin}/api/poker/history`, { headers });
        if (hRes.ok) {
          const hData = (await hRes.json()) as { matches: typeof history };
          setHistory(hData.matches ?? []);
        }
      } else {
        setHistory([]);
      }
    } catch {
      /* ignore transient fetch error */
    } finally {
      setLbLoading(false);
    }
  }
  function open(m: typeof modal) {
    setModal(m);
    if (m === 'leaderboard') {
      setLbTab('rank');
      void loadLeaderboard();
    }
    dlg.current?.showModal();
  }
  const appearance = (
    <>
      <Choice
        label={t('theme')}
        value={theme}
        items={Object.entries(themes)}
        onChange={(v) => setTheme(v as TableTheme)}
      />
      <Choice
        label={t('back')}
        value={back}
        items={[
          ['emerald', 'Emerald'],
          ['obsidian', 'Obsidian'],
          ['crimson', 'Crimson'],
        ]}
        onChange={(v) => setBack(v as CardBackStyle)}
      />
      <label>
        <input
          type="checkbox"
          checked={pro}
          onChange={(e) => setPro(e.target.checked)}
        />{' '}
        {t('pro')}
      </label>
    </>
  );
  return (
    <main
      className="pr"
      data-theme={theme}
      onPointerDownCapture={unlock}
      onKeyDownCapture={unlock}
    >
      <header className="pr-header">
        <button
          aria-label={game.state || room ? t('exit') : t('hub')}
          onClick={() => (game.state || room ? open('exit') : onBackToHub?.())}
        >
          <ArrowLeft size={17} />
        </button>
        <div className="pr-mark">
          <Crown size={19} /> GRAND ROYALE
        </div>
        <div className="pr-tools">
          <button
            aria-label={t('leaderboard')}
            title={t('leaderboard')}
            data-testid="poker-leaderboard-btn"
            onClick={() => open('leaderboard')}
          >
            <Trophy size={17} />
          </button>
          <button
            aria-label={t('guide')}
            title={t('guide')}
            onClick={() => open('guide')}
          >
            <BookOpen size={17} />
          </button>
          <button aria-label={t('settings')} onClick={() => open('settings')}>
            <SlidersHorizontal size={17} />
          </button>
          <button
            aria-label={t('sound')}
            aria-pressed={!mute}
            onClick={() => setMute(!mute)}
          >
            {mute ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <AccountMenu variant="poker" />
          <LanguageToggle />
        </div>
      </header>
      {game.error && (
        <p className="pr-error" role="alert">
          {game.error === 'duplicate_account' ? t('dupAccount') : t('err')}
        </p>
      )}
      {game.state ? (
        <PokerTable
          s={game.state}
          i={game.seat}
          deadline={game.deadline}
          back={back}
          pro={pro}
          host={!room || room.host}
          next={game.next}
          finish={room ? game.finish : undefined}
          lobby={() => (room ? game.request('lobby') : game.leave())}
          act={game.action}
          react={game.react}
          reactions={game.reactions}
          messages={game.messages}
          sendChat={game.sendChat}
          throws={game.throws}
          throwItem={game.throwItem}
          members={room?.members}
          ranked={room?.ranked}
          eloSummary={room?.eloSummary}
        />
      ) : room ? (
        <section className="pr-room">
          <small>{t('code')}</small>
          <h1>{room.code}</h1>
          <div className={'pr-ranked-pill ' + (room.ranked ? 'is-ranked' : 'is-unranked')}>
            <strong>{room.ranked ? `★ ${t('ranked')}` : t('unranked')}</strong>
            {!room.ranked && (
              <span>
                {room.rankedReason === 'rebuy_enabled'
                  ? t('rebuyUnranked')
                  : t('needTwoRanked')}
              </span>
            )}
          </div>
          <div className="pr-share">
            {qr && <img src={qr} width="80" height="80" alt="QR" />}
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                } catch {
                  window.prompt(t('share'), url);
                }
              }}
            >
              {t(copied ? 'copied' : 'share')}
            </button>
          </div>
          <ol>
            {room.members.map((p, j) => (
              <li key={j}>
                <span className="pr-member-name">
                  {p.name}
                  {p.elo != null && (
                    <em
                      className="pr-seat-elo"
                      style={{ color: getRankTier(p.elo).color }}
                    >
                      {p.elo}
                    </em>
                  )}
                </span>
                <small>
                  {p.bot ? 'AI' : p.ready ? '✓ ' + t('ready') : t('wait')}
                </small>
                {room.host && p.bot && (
                  <button onClick={() => game.request('remove', j)}>×</button>
                )}
              </li>
            ))}
          </ol>
          {room.host ? (
            <>
              {room.members.length < room.options.seats && (
                <div className="pr-inline">
                  <select
                    value={bot}
                    onChange={(e) => setBot(e.target.value as BotPersonality)}
                  >
                    {personalities.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                  <button onClick={() => game.request('bot', bot)}>
                    {t('bot')}
                  </button>
                </div>
              )}
              <button
                className="pr-gold"
                disabled={
                  room.members.length < 2 || room.members.some((m) => !m.ready)
                }
                onClick={() => game.request('start')}
              >
                {t('start')}
              </button>
            </>
          ) : (
            <button onClick={() => game.request('ready')}>
              {t('ready')} {room.members[game.seat]?.ready ? '✓' : ''}
            </button>
          )}
        </section>
      ) : (
        <div className="pr-lobby">
          <section className="pr-poster">
            <div className="pr-poster-frame" />
            <div className="pr-poster-top">
              <Spade size={19} />
              <span>TEXAS HOLD’EM</span>
              <Spade size={19} />
            </div>
            <h1>
              Grand
              <br />
              <em>Royale</em>
            </h1>
            <div className="pr-fan" aria-hidden="true">
              <CustomCard back={back} />
              <CustomCard card={{ rank: 13, suit: 'h' }} />
              <CustomCard card={{ rank: 14, suit: 's' }} />
            </div>
            <div className="pr-poster-foot">
              <ChipStack amount={8890} />
              <span>{t('salon')}</span>
              <ChipStack amount={3780} />
            </div>
          </section>
          <section className="pr-entry">
            <div className="pr-tabs">
              {(['solo', 'online'] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={online === (k === 'online')}
                  onClick={() => setOnline(k === 'online')}
                >
                  {t(k)}
                </button>
              ))}
            </div>
            <h2>{t(online ? 'online' : 'solo')}</h2>
            <p>{t(online ? 'onlineInfo' : 'soloInfo')}</p>
            {auth.profile ? (
              <div className="pr-elo-banner" data-testid="poker-rank-card">
                <div>
                  <TierCrest tier={auth.profile.tier} size={28} />
                  <span
                    className="pr-tier-badge"
                    style={{
                      color: getRankTier(auth.profile.elo).color,
                      background: getRankTier(auth.profile.elo).bg,
                    }}
                  >
                    {auth.profile.tier.replace('_', ' ').toUpperCase()}
                  </span>
                  <strong>{auth.profile.elo} ELO</strong>
                  <small>
                    Peak {auth.profile.peakElo} · {auth.profile.wins}W / {auth.profile.gamesPlayed}G
                  </small>
                </div>
                <button
                  type="button"
                  className="pr-lb-link"
                  onClick={() => open('leaderboard')}
                >
                  <Trophy size={14} /> {t('leaderboard')}
                </button>
              </div>
            ) : (
              <div className="pr-elo-guest" data-testid="poker-elo-guest">
                <span>{t('signInForElo')}</span>
                <button
                  type="button"
                  className="pr-lb-link"
                  onClick={() => open('leaderboard')}
                >
                  <Trophy size={14} /> {t('leaderboard')}
                </button>
              </div>
            )}
            <label className="pr-field">
              {t('name')}
              <input
                maxLength={20}
                value={name}
                disabled={Boolean(auth.profile)}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="pr-grid">
              <Choice
                label={t('seats')}
                value={opts.seats}
                items={[2, 3, 4, 5, 6]}
                onChange={(v) => setOpts({ ...opts, seats: +v })}
              />
              <Choice
                label={t('stack')}
                value={opts.stack}
                items={[1000, 2500, 5000, 10000]}
                onChange={(v) => setOpts({ ...opts, stack: +v })}
              />
            </div>
            <details>
              <summary>
                <SlidersHorizontal size={14} /> {t('setup')}
              </summary>
              <div className="pr-grid">
                <Choice
                  label={t('blinds')}
                  value={opts.blind}
                  items={[
                    [20, '10 / 20'],
                    [50, '25 / 50'],
                    [100, '50 / 100'],
                  ]}
                  onChange={(v) => setOpts({ ...opts, blind: +v })}
                />
                <Choice
                  label={t('pace')}
                  value={opts.escalation}
                  items={[
                    [0, t('fixed')],
                    [5, 'Turbo · 5'],
                    [10, 'Tournament · 10'],
                  ]}
                  onChange={(v) => setOpts({ ...opts, escalation: +v })}
                />
                <Choice
                  label={t('timer')}
                  value={opts.timer}
                  items={[
                    [0, t('none')],
                    [15, '15s'],
                    [25, '25s'],
                    [45, '45s'],
                  ]}
                  onChange={(v) => setOpts({ ...opts, timer: +v })}
                />
                {appearance}
                <label>
                  <input
                    type="checkbox"
                    checked={opts.rebuy}
                    onChange={(e) =>
                      setOpts({ ...opts, rebuy: e.target.checked })
                    }
                  />{' '}
                  {t('rebuy')}
                </label>
              </div>
            </details>
            <button
              className="pr-gold pr-cta"
              onClick={() =>
                online
                  ? game.connect('create', name, code, opts)
                  : game.startSolo(opts, name.trim() || 'Guest')
              }
            >
              {t(online ? 'create' : 'open')} <ArrowUpRight size={18} />
            </button>
            {online && (
              <div className="pr-inline">
                <input
                  aria-label={t('code')}
                  placeholder={t('code')}
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <button
                  disabled={code.length !== 6}
                  onClick={() => game.connect('join', name, code)}
                >
                  {t('join')}
                </button>
              </div>
            )}
            <footer>◇　{t('money')}　◇</footer>
          </section>
        </div>
      )}
      <dialog
        ref={dlg}
        onClick={(e) => {
          if (e.target === dlg.current) dlg.current.close();
        }}
      >
        <section>
          <button
            className="pr-x"
            aria-label={t('close')}
            onClick={() => dlg.current?.close()}
          >
            ×
          </button>
          <h2>
            {t(
              modal === 'guide'
                ? 'guide'
                : modal === 'settings'
                  ? 'settings'
                  : modal === 'leaderboard'
                    ? 'leaderboard'
                    : 'exit',
            )}
          </h2>
          {modal === 'leaderboard' ? (
            <div className="pr-lb-modal" data-testid="poker-leaderboard-modal">
              <div className="pr-lb-tabs">
                <button
                  type="button"
                  aria-pressed={lbTab === 'rank'}
                  onClick={() => setLbTab('rank')}
                >
                  <Trophy size={13} /> {t('leaderboard')}
                </button>
                <button
                  type="button"
                  aria-pressed={lbTab === 'history'}
                  onClick={() => setLbTab('history')}
                >
                  {t('history')}
                </button>
              </div>

              {lbLoading ? (
                <p className="pr-lb-empty">...</p>
              ) : lbTab === 'rank' ? (
                leaderboard.entries.length === 0 ? (
                  <p className="pr-lb-empty">{t('noMatches')}</p>
                ) : (
                  <ol className="pr-lb-list">
                    {leaderboard.entries.map((entry, idx) => {
                      const tier = getRankTier(entry.elo);
                      const isMe = auth.profile?.userId === entry.userId;
                      return (
                        <li
                          key={entry.userId}
                          className={isMe ? 'pr-lb-me' : undefined}
                        >
                          <span className="pr-lb-pos">#{entry.rank ?? idx + 1}</span>
                          {entry.avatarUrl ? (
                            <img
                              src={entry.avatarUrl}
                              alt={entry.displayName}
                              className="pr-lb-avatar"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="pr-lb-avatar pr-lb-init">
                              {entry.displayName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <span className="pr-lb-user">
                            <b>{entry.displayName}</b>
                            <small>
                              {entry.wins}W / {entry.gamesPlayed}G
                            </small>
                          </span>
                          <TierCrest tier={tier.id} size={24} />
                          <span
                            className="pr-tier-badge"
                            style={{ color: tier.color, background: tier.bg }}
                          >
                            {entry.elo}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )
              ) : history.length === 0 ? (
                <p className="pr-lb-empty">{t('noMatches')}</p>
              ) : (
                <ol className="pr-hist-list">
                  {history.map((m) => {
                    const mine = m.players.find(
                      (p) => p.userId === auth.profile?.userId,
                    );
                    return (
                      <li key={m.id}>
                        <div>
                          <b>
                            #{mine?.placement ?? '—'} · Room {m.roomCode}
                          </b>
                          <small>
                            {m.handsPlayed} {t('hand')} · {m.players.length}P
                          </small>
                        </div>
                        {mine && (
                          <span
                            className={
                              'pr-elo-delta ' + (mine.delta >= 0 ? 'pos' : 'neg')
                            }
                          >
                            {mine.delta >= 0 ? `+${mine.delta}` : mine.delta} ELO
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          ) : modal === 'guide' ? (
            <ol>
              {[...categories].reverse().map((v, j) => (
                <li key={v}>
                  <b>{handName(9 - j)}</b>
                  <code>
                    {
                      [
                        'A K Q J 10',
                        '9 8 7 6 5',
                        'A A A A 2',
                        'K K K 2 2',
                        'A J 8 5 2',
                        '8 7 6 5 4',
                        '9 9 9 4 2',
                        'K K 8 8 2',
                        'J J 9 4 2',
                        'A 9 7 4 2',
                      ][j]
                    }
                  </code>
                </li>
              ))}
            </ol>
          ) : modal === 'settings' ? (
            <div className="pr-grid">{appearance}</div>
          ) : (
            <button
              className="pr-gold"
              onClick={() => {
                dlg.current?.close();
                game.leave();
              }}
            >
              {t('exit')}
            </button>
          )}
        </section>
      </dialog>
    </main>
  );
}
