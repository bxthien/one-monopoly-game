import React, { useState } from 'react';
import { Anchor, ArrowLeft, BookOpen, Volume2, VolumeX } from 'lucide-react';
import { LanguageToggle } from '../../components/LanguageToggle.js';
import { ManifestLobby } from './ManifestLobby.js';
import { Choice, ManifestTable } from './ManifestTable.js';
import { useManifestRoom } from './useManifestRoom.js';
import { useWords } from './words.js';
import { unlock } from './manifestAudio.js';
import './manifest.css';
export default function ManifestApp({
  onBackToHub,
}: {
  onBackToHub?: () => void;
}) {
  const ctl = useManifestRoom(),
    t = useWords(),
    [modal, setModal] = useState(''),
    [mute, setMute] = useState(localStorage.getItem('manifest.mute') === '1');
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
        </div>
      </header>
      {ctl.error && (
        <p className="mf-error" role="alert">
          {t(ctl.error === 'offline' ? 'offline' : 'error')}
        </p>
      )}
      {ctl.table?.game ? (
        <ManifestTable ctl={ctl} />
      ) : (
        <ManifestLobby ctl={ctl} />
      )}
      {modal && (
        <Choice
          label={t(modal === 'guide' ? 'guide' : 'leave')}
          close={() => setModal('')}
        >
          {modal === 'guide' ? (
            (['help', 'helpOne', 'helpFour', 'helpScore'] as const).map((k) => (
              <p key={k}>{t(k)}</p>
            ))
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
