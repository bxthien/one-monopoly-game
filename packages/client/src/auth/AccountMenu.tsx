import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, LogOut, Pencil, UserRound } from 'lucide-react';
import { getRankTier } from '@one-games/poker-shared';
import { useI18n } from '../i18n/I18nContext.js';
import { TierCrest } from '../components/RankBadges.js';
import { useAuth } from './AuthContext.js';
import './account-menu.css';

const GoogleMark = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
    />
    <path
      fill="#34A853"
      d="M3.5 7.4l3.2 2.3C7.5 7.7 9.6 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
    />
    <path
      fill="#FBBC05"
      d="M12 21.6c2.5 0 4.7-.8 6.3-2.3l-3-2.4c-.8.6-1.9 1-3.3 1-2.5 0-4.6-1.7-5.4-4l-3.2 2.5c1.6 3.1 4.8 5.2 8.6 5.2z"
    />
    <path
      fill="#4285F4"
      d="M21.6 14.3c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3l3 2.4c1.8-1.6 3.3-4.1 3.3-8z"
    />
  </svg>
);

const TIER_LABELS: Record<string, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  grand_royale: 'Grand Royale',
};

export const AccountMenu: React.FC<{ variant?: 'hub' | 'poker' }> = ({ variant = 'hub' }) => {
  const { pick } = useI18n();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setEditing(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!auth.profile) {
    return (
      <div ref={wrapRef} className={`acct-wrap acct-${variant}`}>
        <button
          type="button"
          className="acct-google-btn"
          data-testid="google-signin-btn"
          disabled={auth.loading}
          onClick={() => {
            if (!auth.configured) {
              setNotice(
                pick({
                  en: 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to .env to enable Google Sign-In.',
                  vi: 'Thêm VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY vào file .env để bật Đăng nhập Google.',
                  ko: '.env에 VITE_SUPABASE_URL과 VITE_SUPABASE_ANON_KEY를 설정하세요.',
                  zh: '请在 .env 中配置 VITE_SUPABASE_URL 与 VITE_SUPABASE_ANON_KEY。',
                }),
              );
              setOpen((v) => !v);
              return;
            }
            void auth.signInWithGoogle();
          }}
        >
          <GoogleMark />
          <span className="acct-btn-label">
            {pick({
              en: 'Sign in',
              vi: 'Đăng nhập Google',
              ko: 'Google 로그인',
              zh: 'Google 登录',
            })}
          </span>
        </button>

        {open && notice && (
          <div className="acct-popover" role="status">
            <p className="acct-notice">{notice}</p>
          </div>
        )}
      </div>
    );
  }

  const tier = getRankTier(auth.profile.elo);

  return (
    <div ref={wrapRef} className={`acct-wrap acct-${variant}`}>
      <button
        type="button"
        className="acct-pill"
        data-testid="account-menu-btn"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setDraftName(auth.profile?.displayName ?? '');
        }}
      >
        {auth.profile.avatarUrl ? (
          <img
            src={auth.profile.avatarUrl}
            alt={auth.profile.displayName}
            className="acct-avatar"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="acct-avatar acct-initial">
            {auth.profile.displayName.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="acct-name">{auth.profile.displayName}</span>
        <span
          className="acct-elo-chip"
          style={{ color: tier.color, background: tier.bg }}
        >
          {auth.profile.elo}
        </span>
        <ChevronDown size={13} className="acct-caret" />
      </button>

      {open && (
        <div className="acct-popover" role="menu">
          <div className="acct-card-head">
            {auth.profile.avatarUrl ? (
              <img
                src={auth.profile.avatarUrl}
                alt={auth.profile.displayName}
                className="acct-avatar-lg"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="acct-avatar-lg acct-initial">
                {auth.profile.displayName.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="acct-meta">
              {editing ? (
                <form
                  className="acct-edit-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSaving(true);
                    const ok = await auth.updateDisplayName(draftName);
                    setSaving(false);
                    if (ok) setEditing(false);
                  }}
                >
                  <input
                    maxLength={20}
                    minLength={2}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" disabled={saving} aria-label="Save">
                    <Check size={14} />
                  </button>
                </form>
              ) : (
                <div className="acct-name-row">
                  <strong>{auth.profile.displayName}</strong>
                  <button
                    type="button"
                    className="acct-mini-btn"
                    title={pick({ en: 'Edit name', vi: 'Đổi tên hiển thị', ko: '이름 변경', zh: '修改昵称' })}
                    onClick={() => {
                      setDraftName(auth.profile?.displayName ?? '');
                      setEditing(true);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                </div>
              )}
              <div className="acct-tier-line" style={{ color: tier.color }}>
                <TierCrest tier={tier.id} size={18} />
                <span>
                  Poker · {TIER_LABELS[tier.id]} ({auth.profile.elo} ELO)
                </span>
              </div>
            </div>
          </div>

          <div className="acct-stats">
            <div>
              <span>Peak</span>
              <b>{auth.profile.peakElo}</b>
            </div>
            <div>
              <span>{pick({ en: 'Games', vi: 'Trận', ko: '경기', zh: '场次' })}</span>
              <b>{auth.profile.gamesPlayed}</b>
            </div>
            <div>
              <span>{pick({ en: 'Wins', vi: 'Thắng', ko: '승리', zh: '胜场' })}</span>
              <b>{auth.profile.wins}</b>
            </div>
          </div>

          <button
            type="button"
            className="acct-signout"
            style={{ marginBottom: 6, color: '#99f6e4', borderColor: 'rgba(45, 212, 191, 0.35)' }}
            onClick={() => {
              setOpen(false);
              window.history.pushState(null, '', '/profile');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
          >
            <UserRound size={14} />
            <span>{pick({ en: 'My Profile', vi: 'Hồ sơ của tôi', ko: '내 프로필', zh: '我的档案' })}</span>
          </button>

          <button
            type="button"
            className="acct-signout"
            onClick={() => {
              setOpen(false);
              void auth.signOut();
            }}
          >
            <LogOut size={14} />
            <span>{pick({ en: 'Sign out', vi: 'Đăng xuất', ko: '로그아웃', zh: '退出登录' })}</span>
          </button>
        </div>
      )}
    </div>
  );
};
