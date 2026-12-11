import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { GameHub } from './components/GameHub.js';
import type { GameConfigEntry } from './components/AdminPage.js';
import { useI18n } from './i18n/I18nContext.js';
import { GAME_REGISTRY } from './registry.js';
import { resolveAppRoute, type AppRoute } from './routes.js';

const AdminPage = lazy(() =>
  import('./components/AdminPage.js').then((m) => ({ default: m.AdminPage }))
);
const HallOfFamePage = lazy(() =>
  import('./components/HallOfFamePage.js').then((m) => ({ default: m.HallOfFamePage }))
);
const ProfilePage = lazy(() =>
  import('./components/ProfilePage.js').then((m) => ({ default: m.ProfilePage }))
);

function readRoute(): AppRoute {
  return resolveAppRoute(window.location.pathname, window.location.search);
}

export const App: React.FC = () => {
  const { lang, pick } = useI18n();
  const [route, setRoute] = useState<AppRoute>(() => readRoute());
  const [gamesConfig, setGamesConfig] = useState<Record<string, GameConfigEntry>>({});

  const refreshGamesConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/games');
      if (res.ok) {
        const data = (await res.json()) as { games: Record<string, GameConfigEntry> };
        setGamesConfig(data.games ?? {});
      }
    } catch {
      // Keep default enabled on transient network failure
    }
  }, []);

  const navigate = useCallback(
    (to: string, replace = false) => {
      if (replace) {
        window.history.replaceState(null, '', to);
      } else {
        window.history.pushState(null, '', to);
      }
      setRoute(readRoute());
      refreshGamesConfig();
    },
    [refreshGamesConfig]
  );

  useEffect(() => {
    refreshGamesConfig();
  }, [refreshGamesConfig]);

  useEffect(() => {
    if (route.kind === 'admin') {
      document.title = 'Game Admin — ONE Maritime Games';
    } else if (route.kind === 'hall-of-fame') {
      document.title =
        lang === 'vi'
          ? 'Bảng Danh Vọng — ONE Maritime Games'
          : 'Hall of Fame — ONE Maritime Games';
    } else if (route.kind === 'profile') {
      document.title =
        lang === 'vi'
          ? 'Hồ Sơ Thuyền Trưởng — ONE Maritime Games'
          : 'Captain Profile — ONE Maritime Games';
    } else if (route.kind === 'game') {
      const entry = GAME_REGISTRY.find((g) => g.id === route.gameId);
      document.title = entry
        ? `${entry.title[lang] ?? entry.title.en} — ONE Maritime Games`
        : 'ONE Maritime Games';
    } else {
      document.title = 'ONE Maritime Games';
    }
  }, [route, lang]);

  useEffect(() => {
    if (route.kind === 'redirect') {
      navigate(route.to, true);
    }
  }, [route, navigate]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(readRoute());
      refreshGamesConfig();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [refreshGamesConfig]);

  if (route.kind === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm font-semibold">
            Loading Admin Console...
          </div>
        }
      >
        <AdminPage
          onBackToHub={() => navigate('/')}
          onOpenGame={(path) => navigate(path)}
          onConfigUpdated={(next) => setGamesConfig(next)}
        />
      </Suspense>
    );
  }

  if (route.kind === 'hall-of-fame') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#07151d] text-slate-300 text-sm font-semibold">
            Loading Hall of Fame...
          </div>
        }
      >
        <HallOfFamePage
          initialGame={route.initialGame}
          onBackToHub={() => navigate('/')}
          onOpenGame={(path) => navigate(path)}
          onOpenProfile={(uid) => navigate(uid ? `/profile/${encodeURIComponent(uid)}` : '/profile')}
        />
      </Suspense>
    );
  }

  if (route.kind === 'profile') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#06101d] text-slate-300 text-sm font-semibold">
            Loading Captain Profile...
          </div>
        }
      >
        <ProfilePage
          targetUserId={route.userId}
          onBackToHub={() => navigate('/')}
          onOpenHallOfFame={() => navigate('/hall-of-fame')}
          onOpenGame={(path) => navigate(path)}
          onSelectUser={(uid) => navigate(uid ? `/profile/${encodeURIComponent(uid)}` : '/profile')}
        />
      </Suspense>
    );
  }

  if (route.kind === 'game') {
    const entry = GAME_REGISTRY.find((g) => g.id === route.gameId);
    if (entry) {
      if (gamesConfig[entry.id]?.enabled === false) {
        return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-center">
            <div className="max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h1 className="text-xl font-black text-slate-900">{entry.title[lang]}</h1>
              <p className="text-sm text-slate-600">
                {pick({ en: 'This game is currently disabled by an administrator.', vi: 'Quản trị viên đã tạm khóa trò chơi này.', ko: '관리자가 이 게임을 일시 중지했습니다.', zh: '管理员已暂时停用此游戏。' })}
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-4 py-2 rounded-xl bg-[#E1007A] text-white text-sm font-bold"
              >
                {pick({ en: 'Back to Games', vi: 'Về cổng game', ko: '게임 목록으로', zh: '返回游戏大厅' })}
              </button>
            </div>
          </div>
        );
      }
      const GameComponent = entry.Component;
      return (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm font-semibold">
              {pick({ en: `Loading ${entry.title.en}…`, vi: `Đang tải ${entry.title.vi}…`, ko: `${entry.title.ko} 불러오는 중…`, zh: `正在加载${entry.title.zh}…` })}
            </div>
          }
        >
          <GameComponent onBackToHub={() => navigate('/')} />
        </Suspense>
      );
    }
  }

  return (
    <GameHub
      gamesConfig={gamesConfig}
      onSelectGame={(path) => navigate(path)}
      onOpenAdmin={() => navigate('/admin')}
      onOpenHallOfFame={() => navigate('/hall-of-fame')}
      onOpenProfile={(uid) => navigate(uid ? `/profile/${encodeURIComponent(uid)}` : '/profile')}
    />
  );
};
