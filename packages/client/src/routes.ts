export type AppRoute =
  | { kind: 'hub' }
  | { kind: 'admin' }
  | { kind: 'hall-of-fame'; initialGame?: string }
  | { kind: 'profile'; userId?: string }
  | { kind: 'redirect'; to: string }
  | { kind: 'game'; gameId: string };

export const GAME_ROUTE_PATHS: Record<string, string> = {
  'intermodal-dispatch': '/intermodal-dispatch',
  manifest: '/manifest',
  poker: '/poker',
  monopoly: '/monopoly',
  'fleet-merge': '/fleet-merge',
  battleship: '/battleship',
  'harbor-stack': '/harbor-stack',
  'harbor-race': '/harbor-race',
  'cargo-balance': '/cargo-balance',
};

export function resolveAppRoute(pathname: string, search: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') {
    const params = new URLSearchParams(search);
    if (params.get('watch') || params.get('room')) {
      return { kind: 'redirect', to: `/monopoly${search}` };
    }
    return { kind: 'hub' };
  }

  if (normalized === '/admin') {
    return { kind: 'admin' };
  }

  if (normalized === '/hall-of-fame') {
    const params = new URLSearchParams(search);
    return { kind: 'hall-of-fame', initialGame: params.get('game') ?? undefined };
  }

  if (normalized === '/profile') {
    return { kind: 'profile' };
  }

  if (normalized.startsWith('/profile/')) {
    const rawId = normalized.slice('/profile/'.length).trim();
    return { kind: 'profile', userId: rawId ? decodeURIComponent(rawId) : undefined };
  }

  for (const [gameId, routePath] of Object.entries(GAME_ROUTE_PATHS)) {
    if (normalized === routePath) {
      return { kind: 'game', gameId };
    }
  }

  return { kind: 'hub' };
}
