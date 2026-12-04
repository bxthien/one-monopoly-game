import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { GameHub } from './components/GameHub.js';
import type { GameConfigEntry } from './components/AdminPage.js';
import { useI18n } from './i18n/I18nContext.js';
import { GAME_REGISTRY } from './registry.js';
import { resolveAppRoute, type AppRoute } from './routes.js';

const AdminPage = lazy(() =>
  import('./components/AdminPage.js').then((m) => ({ default: m.AdminPage }))
);

function readRoute(): AppRoute {
  return resolveAppRoute(window.location.pathname, window.location.search);
}

export const App: React.FC = () => {
  const { lang } = useI18n();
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

  if (route.kind === 'game') {
    const entry = GAME_REGISTRY.find((g) => g.id === route.gameId);
    if (entry) {
      if (gamesConfig[entry.id]?.enabled === false) {
        return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-center">
            <div className="max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h1 className="text-xl font-black text-slate-900">{entry.title.en}</h1>
              <p className="text-sm text-slate-600">
                This game is currently disabled by an administrator.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-4 py-2 rounded-xl bg-[#E1007A] text-white text-sm font-bold"
              >
                Back to Games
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
              Loading {entry.title.en}...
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
    />
  );
};
