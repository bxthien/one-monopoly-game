import React from 'react';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.js';
import { LanguageToggle } from './LanguageToggle.js';
import { GAME_REGISTRY, getGameIcon } from '../registry.js';
import type { GameConfigEntry } from './AdminPage.js';

interface GameHubProps {
  gamesConfig: Record<string, GameConfigEntry>;
  onSelectGame: (path: string) => void;
  onOpenAdmin: () => void;
}

export const GameHub: React.FC<GameHubProps> = ({
  gamesConfig,
  onSelectGame,
  onOpenAdmin,
}) => {
  const { pick } = useI18n();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-pink-50/40 to-sky-50 text-slate-900 flex flex-col">
      <header className="w-full border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#E1007A] text-white font-black tracking-tight shadow-sm">
              ONE
            </span>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                {pick({
                  en: 'ONE Maritime Games',
                  vi: 'Cổng Game Hàng Hải ONE',
                  ko: 'ONE 해상 게임 허브',
                  zh: 'ONE 海运游戏大厅',
                })}
              </h1>
              <p className="text-xs text-slate-500">
                {pick({
                  en: 'Multiplayer & AI Tabletop Arcade',
                  vi: 'Chơi cùng bạn bè hoặc đấu Bot trực tuyến',
                  ko: '멀티플레이어 & AI 보드게임',
                  zh: '多人实时对战与 AI 桌面游戏',
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAdmin}
              data-testid="hub-admin-btn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600"
            >
              <ShieldCheck size={14} />
              <span className="hidden sm:inline">Admin</span>
            </button>
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 py-10 flex flex-col justify-center">
        <div className="mb-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mb-2">
            {pick({
              en: 'Choose a game to set sail',
              vi: 'Chọn trò chơi để ra khơi',
              ko: '플레이할 게임을 선택하세요',
              zh: '选择一款游戏起航',
            })}
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            {pick({
              en: 'Each game runs in its own independent room & lobby. Pick a title below to create or join a match.',
              vi: 'Mỗi trò chơi có phòng chờ và luật chơi độc lập. Chọn một game bên dưới để tạo phòng hoặc đấu với Bot.',
              ko: '각 게임은 독립된 대기실과 규칙으로 운영됩니다.',
              zh: '每款游戏均拥有独立的房间与大厅系统。',
            })}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {GAME_REGISTRY.map((game) => {
            const Icon = getGameIcon(game.icon);
            const isEnabled = gamesConfig[game.id]?.enabled !== false;
            return (
              <button
                key={game.id}
                type="button"
                disabled={!isEnabled}
                data-testid={`hub-game-${game.id}`}
                onClick={() => isEnabled && onSelectGame(game.path)}
                className={`group text-left rounded-2xl border p-6 shadow-sm transition-all duration-200 flex flex-col justify-between gap-5 ${
                  isEnabled
                    ? 'border-slate-200 bg-white hover:shadow-xl hover:border-[#E1007A]/50'
                    : 'border-slate-200 bg-slate-100/80 opacity-65 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                        isEnabled
                          ? 'bg-[#E1007A]/10 text-[#E1007A] group-hover:bg-[#E1007A] group-hover:text-white'
                          : 'bg-slate-200 text-slate-400'
                      }`}
                    >
                      <Icon size={24} />
                    </div>
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                        isEnabled
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isEnabled
                        ? game.badge
                        : pick({ en: 'Disabled', vi: 'Đang tạm khóa', ko: '비활성', zh: '已停用' })}
                    </span>
                  </div>
                  <h3
                    className={`text-xl font-black mb-1.5 transition-colors ${
                      isEnabled ? 'text-slate-900 group-hover:text-[#E1007A]' : 'text-slate-500'
                    }`}
                  >
                    {pick(game.title)}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {pick(game.subtitle)}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>{pick(game.meta)}</span>
                  {isEnabled ? (
                    <span className="inline-flex items-center gap-1 text-[#E1007A] font-bold group-hover:translate-x-1 transition-transform">
                      {pick({ en: 'Play now', vi: 'Vào chơi', ko: '시작하기', zh: '立即开始' })}
                      <ArrowRight size={15} />
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400 font-bold">
                      <Lock size={13} />
                      {pick({ en: 'Maintenance', vi: 'Bảo trì', ko: '점검 중', zh: '维护中' })}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
