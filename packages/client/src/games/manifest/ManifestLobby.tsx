import React, { useState } from 'react';
import {
  ArrowUpRight,
  SlidersHorizontal,
  Users,
  Copy,
  Plus,
  Minus,
} from 'lucide-react';
import {
  defaultRules,
  type ManifestRules,
  type BotLevel,
} from '@one-games/manifest-shared';
import { useAuth } from '../../auth/AuthContext.js';
import { useWords } from './words.js';
import type { useManifestRoom } from './useManifestRoom.js';
type Controller = ReturnType<typeof useManifestRoom>;
function Rules({
  rules,
  set,
}: {
  rules: ManifestRules;
  set: (v: ManifestRules) => void;
}) {
  const t = useWords();
  return (
    <details className="mf-settings">
      <summary>
        <SlidersHorizontal size={15} />
        {t('rules')}
      </summary>
      <div className="mf-fields">
        <label>
          {t('format')}
          <select
            aria-label={t('format')}
            value={+rules.race}
            onChange={(e) => set({ ...rules, race: e.target.value === '1' })}
          >
            <option value="0">{t('quick')}</option>
            <option value="1">{t('race')}</option>
          </select>
        </label>
        <label>
          {t('timer')}
          <select
            aria-label={t('timer')}
            value={rules.timer}
            onChange={(e) => set({ ...rules, timer: +e.target.value })}
          >
            {[15, 20, 30, 0].map((n) => (
              <option key={n} value={n}>
                {n ? n + 's' : t('none')}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(['stacking', 'jump', 'sevenZero', 'chaos'] as const).map((k) => (
        <label className="mf-check" key={k}>
          <input
            type="checkbox"
            checked={rules[k]}
            onChange={(e) => set({ ...rules, [k]: e.target.checked })}
          />
          {t(k)}
        </label>
      ))}
    </details>
  );
}
export function ManifestLobby({ ctl }: { ctl: Controller }) {
  const t = useWords(),
    auth = useAuth(),
    r = ctl.table,
    [code, setCode] = useState(
      new URLSearchParams(location.search).get('room') ?? '',
    ),
    [online, setOnline] = useState(!!code),
    [name, setName] = useState(''),
    [n, setN] = useState(4),
    [level, setLevel] = useState<BotLevel>('admiral'),
    [rules, setRules] = useState({ ...defaultRules }),
    [copied, setCopied] = useState(false);
  const player = name.trim() || auth.profile?.displayName || t('guest');
  const bots = (
    <label>
      {t('bot')}
      <select
        aria-label={t('bot')}
        value={level}
        onChange={(e) => setLevel(e.target.value as BotLevel)}
      >
        <option value="cadet">{t('cadet')}</option>
        <option value="admiral">{t('admiral')}</option>
      </select>
    </label>
  );
  return (
    <div className="mf-lobby">
      <div className="mf-hero">
        <img src="/images/manifest-cover.webp" alt="" />
        <div>
          <h1>
            ONE
            <br />
            <em>Manifest</em>
          </h1>
          <p>{t('intro')}</p>
        </div>
      </div>
      <section className="mf-panel">
        {r ? (
          <>
            <div className="mf-code">
              <div>
                <small>{t('code')}</small>
                <h2>{r.code}</h2>
              </div>
              <button
                title={t('invite')}
                onClick={async () => {
                  const u = location.origin + '/manifest?room=' + r.code;
                  try {
                    await navigator.clipboard.writeText(u);
                    setCopied(true);
                  } catch {
                    window.prompt(t('invite'), u);
                  }
                }}
              >
                <Copy size={16} />
                {t(copied ? 'copied' : 'invite')}
              </button>
            </div>
            <ol className="mf-list">
              {r.members.map((p, i) => (
                <li key={i}>
                  <Users size={16} />
                  <b>{p.name}</b>
                  <small>{p.bot ? t(p.bot) : p.ranked ? 'ELO' : '●'}</small>
                  {r.host && p.bot && (
                    <button
                      aria-label={t('remove')}
                      onClick={() => ctl.request('remove', i)}
                    >
                      <Minus size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {r.host ? (
              <>
                {r.members.length < 6 && (
                  <div className="mf-fields">
                    {bots}
                    <button onClick={() => ctl.request('bot', level)}>
                      <Plus size={16} />
                      {t('add')}
                    </button>
                  </div>
                )}
                <Rules rules={r.rules} set={(v) => ctl.request('rules', v)} />
                <button
                  className="mf-primary"
                  disabled={r.members.length < 2}
                  onClick={() => ctl.request('start')}
                >
                  {t('start')} <ArrowUpRight />
                </button>
              </>
            ) : (
              <p>
                {t('waiting')} {r.members[0].name}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="mf-tabs">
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
            <label>
              {t('name')}
              <input
                maxLength={20}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={auth.profile?.displayName ?? t('guest')}
              />
            </label>
            {!online && (
              <div className="mf-fields">
                <label>
                  {t('seats')}
                  <select
                    aria-label={t('seats')}
                    value={n}
                    onChange={(e) => setN(+e.target.value)}
                  >
                    {[2, 3, 4, 5, 6].map((i) => (
                      <option key={i}>{i}</option>
                    ))}
                  </select>
                </label>
                {bots}
              </div>
            )}
            <Rules rules={rules} set={setRules} />
            <button
              className="mf-primary"
              disabled={ctl.busy}
              onClick={() =>
                online
                  ? ctl.connect('create', player, code, rules)
                  : ctl.start(player, rules, n, level, auth.profile?.avatarUrl)
              }
            >
              {t(online ? 'create' : 'start')} <ArrowUpRight />
            </button>
            {online && (
              <div className="mf-fields">
                <input
                  aria-label={t('code')}
                  maxLength={6}
                  placeholder={t('code')}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <button
                  disabled={ctl.busy || code.length !== 6}
                  onClick={() => ctl.connect('join', player, code)}
                >
                  {t('join')}
                </button>
              </div>
            )}
          </>
        )}
        {(online || r) && <small>{t('ranked')}</small>}
      </section>
    </div>
  );
}
