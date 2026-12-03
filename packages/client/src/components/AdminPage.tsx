import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.js';
import { LanguageToggle } from './LanguageToggle.js';
import { GAME_REGISTRY, getGameIcon } from '../registry.js';

export interface GameConfigEntry {
  enabled: boolean;
  updatedAt?: string;
}

interface AdminPageProps {
  onBackToHub: () => void;
  onOpenGame: (path: string) => void;
  onConfigUpdated: (games: Record<string, GameConfigEntry>) => void;
}

const ADMIN_KEY_STORAGE = 'one_games_admin_key';

export const AdminPage: React.FC<AdminPageProps> = ({
  onBackToHub,
  onOpenGame,
  onConfigUpdated,
}) => {
  const { pick } = useI18n();
  const [adminKey, setAdminKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [keyInput, setKeyInput] = useState(adminKey || 'one-admin');
  const [games, setGames] = useState<Record<string, GameConfigEntry> | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busyGameId, setBusyGameId] = useState<string | null>(null);

  const fetchAdminGames = useCallback(
    async (keyToUse: string) => {
      try {
        const res = await fetch('/api/admin/games', {
          headers: { 'x-admin-key': keyToUse },
        });
        if (!res.ok) {
          setAuthError(
            pick({
              en: 'Invalid admin key.',
              vi: 'Mã Admin không đúng.',
              ko: '관리자 키가 올바르지 않습니다.',
              zh: '管理员密钥无效。',
            })
          );
          setGames(null);
          return false;
        }
        const data = (await res.json()) as { games: Record<string, GameConfigEntry> };
        setGames(data.games);
        onConfigUpdated(data.games);
        setAuthError(null);
        return true;
      } catch {
        setAuthError(
          pick({
            en: 'Unable to reach server.',
            vi: 'Không thể kết nối máy chủ.',
            ko: '서버에 연결할 수 없습니다.',
            zh: '无法连接服务器。',
          })
        );
        return false;
      }
    },
    [onConfigUpdated, pick]
  );

  useEffect(() => {
    if (adminKey) {
      fetchAdminGames(adminKey);
    }
  }, [adminKey, fetchAdminGames]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await fetchAdminGames(keyInput.trim());
    if (ok) {
      const clean = keyInput.trim();
      setAdminKey(clean);
      try {
        sessionStorage.setItem(ADMIN_KEY_STORAGE, clean);
      } catch {
        // ignore
      }
    }
  };

  const handleToggle = async (gameId: string, nextEnabled: boolean) => {
    setBusyGameId(gameId);
    try {
      const res = await fetch(`/api/admin/games/${encodeURIComponent(gameId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { games: Record<string, GameConfigEntry> };
        setGames(data.games);
        onConfigUpdated(data.games);
      } else if (res.status === 401) {
        setAdminKey('');
        setGames(null);
      }
    } finally {
      setBusyGameId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              <ArrowLeft size={14} />
              {pick({ en: 'Games', vi: 'Trang chủ', ko: '홈', zh: '大厅' })}
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                <ShieldCheck size={17} />
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-black text-slate-900">
                  {pick({ en: 'Game Admin Console', vi: 'Quản trị Trò chơi', ko: '게임 관리자', zh: '游戏管理控制台' })}
                </h1>
                <p className="text-[11px] text-slate-500">
                  {pick({ en: 'Enable or disable games live', vi: 'Bật / tắt các game trực tiếp', ko: '게임 활성화 / 비활성화', zh: '实时启用或停用游戏' })}
                </p>
              </div>
            </div>
          </div>
          <LanguageToggle />
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 py-8">
        {!games ? (
          <form
            onSubmit={handleUnlock}
            className="max-w-md mx-auto rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#E1007A]/10 text-[#E1007A] flex items-center justify-center">
                <Lock size={20} />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">
                  {pick({ en: 'Admin Authentication', vi: 'Xác thực Admin', ko: '관리자 인증', zh: '管理员验证' })}
                </h2>
                <p className="text-xs text-slate-500">
                  {pick({
                    en: 'Enter admin key (default: one-admin)',
                    vi: 'Nhập mã Admin (mặc định: one-admin)',
                    ko: '관리자 키 입력 (기본값: one-admin)',
                    zh: '输入管理员密钥（默认：one-admin）',
                  })}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                {pick({ en: 'Admin Key', vi: 'Mã Admin', ko: '관리자 키', zh: '管理员密钥' })}
              </label>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  data-testid="admin-key-input"
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#E1007A]"
                />
              </div>
            </div>

            {authError && (
              <p className="text-xs font-bold text-rose-600">{authError}</p>
            )}

            <button
              type="submit"
              data-testid="admin-unlock-btn"
              className="w-full py-2.5 rounded-xl bg-[#E1007A] hover:bg-[#c5006b] text-white font-extrabold text-sm transition-colors"
            >
              {pick({ en: 'Unlock Console', vi: 'Mở khóa', ko: '잠금 해제', zh: '解锁控制台' })}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                {pick({ en: 'Registered Games', vi: 'Danh sách Game', ko: '등록된 게임', zh: '已注册游戏' })}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAdminKey('');
                  setGames(null);
                  try {
                    sessionStorage.removeItem(ADMIN_KEY_STORAGE);
                  } catch {
                    // ignore
                  }
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                {pick({ en: 'Lock', vi: 'Khóa lại', ko: '잠그기', zh: '锁定' })}
              </button>
            </div>

            <div className="space-y-3">
              {GAME_REGISTRY.map((game) => {
                const Icon = getGameIcon(game.icon);
                const entry = games[game.id] ?? { enabled: true };
                const isBusy = busyGameId === game.id;
                return (
                  <div
                    key={game.id}
                    data-testid={`admin-row-${game.id}`}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                          entry.enabled
                            ? 'bg-[#E1007A]/10 text-[#E1007A]'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        <Icon size={22} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-black text-slate-900">
                            {pick(game.title)}
                          </h3>
                          <span
                            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                              entry.enabled
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {entry.enabled
                              ? pick({ en: 'Active', vi: 'Đang mở', ko: '활성', zh: '已启用' })
                              : pick({ en: 'Disabled', vi: 'Đang tắt', ko: '비활성', zh: '已停用' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{pick(game.subtitle)}</p>
                        {entry.updatedAt && (
                          <p className="text-[11px] text-slate-400 mt-1">
                            Updated: {new Date(entry.updatedAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <button
                        type="button"
                        disabled={!entry.enabled}
                        onClick={() => onOpenGame(game.path)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-700"
                      >
                        <ExternalLink size={13} />
                        {pick({ en: 'Open', vi: 'Mở', ko: '열기', zh: '打开' })}
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={entry.enabled}
                        disabled={isBusy}
                        data-testid={`admin-toggle-${game.id}`}
                        onClick={() => handleToggle(game.id, !entry.enabled)}
                        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                          entry.enabled ? 'bg-[#E1007A]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                            entry.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
