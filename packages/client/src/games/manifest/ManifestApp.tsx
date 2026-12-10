import React, { useCallback, useEffect, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_ELO, getRankTier, type RankTierId } from '@one-games/poker-shared';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { AccountMenu } from '../../auth/AccountMenu.js';
import { useAuth } from '../../auth/AuthContext.js';
import { useI18n } from '../../i18n/I18nContext.js';
import {
  AchievementMedal,
  TIER_META,
  TierCrest,
  type AchievementBadgeId,
} from '../../components/RankBadges.js';
import { ManifestLobby } from './ManifestLobby.js';
import { Choice, ManifestTable } from './ManifestTable.js';
import { useManifestRoom } from './useManifestRoom.js';
import { useWords } from './words.js';
import { unlock } from './manifestAudio.js';
import './manifest.css';

export interface ManifestHallEntry {
  rank: number;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  streak: number;
  tier: RankTierId;
  badges: AchievementBadgeId[];
}

interface ManifestHallData {
  entries: ManifestHallEntry[];
  me: ManifestHallEntry | null;
  totalRankedPlayers: number;
}

function apiBase(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  return env.VITE_SERVER_URL?.replace(/\/$/, '') ?? '';
}

export default function ManifestApp({
  onBackToHub,
}: {
  onBackToHub?: () => void;
}) {
  const auth = useAuth();
  const { lang } = useI18n();
  const [hall, setHall] = useState<ManifestHallData | null>(null);
  const [hallLoading, setHallLoading] = useState(false);

  const loadHall = useCallback(async () => {
    setHallLoading(true);
    try {
      const headers: Record<string, string> = auth.accessToken
        ? { Authorization: `Bearer ${auth.accessToken}` }
        : {};
      const res = await fetch(`${apiBase()}/api/hall-of-fame?game=manifest&limit=30`, {
        headers,
      });
      if (!res.ok) return;
      const data = (await res.json()) as ManifestHallData;
      setHall(data);
    } catch {
      /* ignore transient fetch failure */
    } finally {
      setHallLoading(false);
    }
  }, [auth.accessToken]);

  useEffect(() => {
    void loadHall();
  }, [loadHall]);

  const ctl = useManifestRoom(() => {
    void loadHall();
    void auth.refreshProfile();
  });
  const t = useWords();
  const [modal, setModal] = useState<'guide' | 'leave' | 'leaderboard' | ''>('');
  const [mute, setMute] = useState(localStorage.getItem('manifest.mute') === '1');

  const openLeaderboard = () => {
    setModal('leaderboard');
    void loadHall();
  };

  return (
    <main
      className="mf"
      onPointerDownCapture={unlock}
      onKeyDownCapture={unlock}
    >
      <header>
        <button
          aria-label={t(ctl.table ? 'leave' : 'back')}
          onClick={() => (ctl.table ? setModal('leave') : onBackToHub?.())}
        >
          <ArrowLeft size={17} />
        </button>
        <div className="mf-wordmark">
          <Anchor size={20} /> ONE MANIFEST
        </div>
        <div className="mf-tools">
          <button
            className="mf-hof-btn"
            aria-label={t('leaderboard')}
            title={t('leaderboard')}
            onClick={openLeaderboard}
          >
            <Trophy size={16} />
            <span className="mf-hof-label">{t('leaderboard')}</span>
          </button>
          <button aria-label={t('guide')} onClick={() => setModal('guide')}>
            <BookOpen size={17} />
          </button>
          <button
            aria-label={t('sound')}
            aria-pressed={!mute}
            onClick={() => {
              localStorage.setItem('manifest.mute', mute ? '0' : '1');
              setMute(!mute);
            }}
          >
            {mute ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <LanguageToggle variant="light" />
          <div className="mf-account-slot">
            <AccountMenu variant="hub" />
          </div>
        </div>
      </header>
      {ctl.error && (
        <p className="mf-error" role="alert">
          {t(ctl.error === 'offline' ? 'offline' : 'error')}
        </p>
      )}
      {ctl.table?.game ? (
        <ManifestTable ctl={ctl} onOpenLeaderboard={openLeaderboard} />
      ) : (
        <ManifestLobby
          ctl={ctl}
          myStanding={hall?.me ?? null}
          onOpenLeaderboard={openLeaderboard}
        />
      )}
      {modal && (
        <Choice
          label={
            modal === 'guide'
              ? t('guide')
              : modal === 'leaderboard'
                ? t('leaderboard')
                : t('leave')
          }
          close={() => setModal('')}
          wide={modal === 'leaderboard'}
        >
          {modal === 'guide' ? (
            (['help', 'helpOne', 'helpFour', 'helpScore'] as const).map((k) => (
              <p key={k}>{t(k)}</p>
            ))
          ) : modal === 'leaderboard' ? (
            <div className="mf-lb">
              {auth.profile && (
                <div className="mf-lb-me">
                  <TierCrest
                    tier={hall?.me?.tier ?? getRankTier(DEFAULT_ELO).id}
                    size={30}
                  />
                  <div className="mf-lb-me-info">
                    <small>{t('myRank')}</small>
                    <strong>
                      {hall?.me
                        ? `#${hall.me.rank} · ${hall.me.elo} ${t('elo')} (${TIER_META[hall.me.tier].name[lang]})`
                        : `${DEFAULT_ELO} ${t('elo')} (${TIER_META[getRankTier(DEFAULT_ELO).id].name[lang]})`}
                    </strong>
                    {hall?.me ? (
                      <span>
                        {hall.me.wins} {t('wins')} / {hall.me.gamesPlayed} {t('games')}
                      </span>
                    ) : (
                      <span>{t('unranked')}</span>
                    )}
                  </div>
                </div>
              )}
              {hallLoading && !hall ? (
                <p className="mf-lb-empty">…</p>
              ) : hall && hall.entries.length > 0 ? (
                <div className="mf-lb-scroll">
                  <table className="mf-lb-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{t('seats')}</th>
                        <th>{t('elo')}</th>
                        <th>
                          {t('wins')}/{t('games')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {hall.entries.map((entry) => (
                        <tr
                          key={entry.userId}
                          className={
                            entry.userId === auth.profile?.userId ? 'is-me' : ''
                          }
                        >
                          <td className="mf-lb-rank">#{entry.rank}</td>
                          <td>
                            <div className="mf-lb-player">
                              <TierCrest tier={entry.tier} size={20} />
                              <span>{entry.displayName}</span>
                              {entry.badges.slice(0, 3).map((b) => (
                                <AchievementMedal key={b} badge={b} lang={lang} size={15} />
                              ))}
                            </div>
                          </td>
                          <td className="mf-lb-elo">{entry.elo}</td>
                          <td className="mf-lb-rec">
                            {entry.wins}/{entry.gamesPlayed}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mf-lb-empty">{t('noEntries')}</p>
              )}
              <a
                className="mf-lb-link"
                href="/hall-of-fame?game=manifest"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({}, '', '/hall-of-fame?game=manifest');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
              >
                <Trophy size={15} />
                {t('openHall')}
                <ArrowUpRight size={15} />
              </a>
            </div>
          ) : (
            <button
              className="mf-primary"
              onClick={() => {
                ctl.leave();
                setModal('');
              }}
            >
              {t('leave')}
            </button>
          )}
        </Choice>
      )}
    </main>
  );
}
