import fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyCors from '@fastify/cors';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { setupSocketServer } from './socketServer.js';
import { registerBattleshipSocket } from './battleship/socketNamespace.js';
import { registerManifestSocket } from './manifest/socketNamespace.js';
import { registerPokerSocket } from './poker/socketNamespace.js';
import { GameConfigStore } from './gameConfig.js';
import { registerHarborRaceSocket } from './harbor-race/socketNamespace.js';
import { injectShareMeta, resolveRequestOrigin, resolveShareMeta } from './ogMeta.js';
import {
  createSupabaseAuthService,
  extractBearerToken,
  loadLocalEnv,
} from './auth/supabaseAuth.js';
import { createPokerEloStore } from './poker/eloStore.js';
import {
  ALL_GAMES,
  HallOfFameService,
  isSoloGame,
  isValidHallFilter,
  isValidSeasonFilter,
  type GameId,
} from './hallOfFame.js';
import {
  createAdminAuthenticator,
  type AdminRoomSummary,
} from './admin/adminAuth.js';
import type { PokerRooms } from './poker/roomManager.js';
import type { ManifestRooms } from './manifest/roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getLocalIpAddress(): string {
  const interfaces = os.networkInterfaces();
  // Ưu tiên en0 (Wi-Fi trên macOS)
  if (interfaces['en0']) {
    const en0Ipv4 = interfaces['en0'].find((i) => i.family === 'IPv4' && !i.internal);
    if (en0Ipv4) return en0Ipv4.address;
  }
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('172.16.')) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

async function start() {
  loadLocalEnv([
    path.resolve(__dirname, '../../..'),
    path.resolve(__dirname, '..'),
  ]);

  const serverStartedAt = Date.now();
  const app = fastify({ logger: true });
  const adminKey = process.env.ADMIN_KEY || 'one-admin';
  const gamesConfigPath =
    process.env.GAMES_CONFIG_PATH || path.resolve(__dirname, '../data/games-config.json');
  const pokerEloPath =
    process.env.POKER_ELO_PATH || path.resolve(__dirname, '../data/poker-elo.json');
  const hallOfFamePath =
    process.env.HALL_OF_FAME_PATH || path.resolve(__dirname, '../data/hall-of-fame.json');
  const gameConfigStore = new GameConfigStore(['monopoly', 'battleship', 'harbor-stack', 'harbor-race', 'fleet-merge', 'cargo-balance', 'poker', 'manifest', 'intermodal-dispatch'], gamesConfigPath);
  const authService = createSupabaseAuthService();
  const adminAuth = createAdminAuthenticator({ adminKey, authService });
  const pokerEloStore = createPokerEloStore(authService.client, pokerEloPath);
  const hallOfFame = new HallOfFameService(authService.client, hallOfFamePath, pokerEloPath);

  await app.register(fastifyCors, {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Health check route
  app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Public game availability config
  app.get('/api/games', async () => {
    return { games: gameConfigStore.getAll() };
  });

  // Platform Auth & Profile endpoints (Google via Supabase)
  app.get('/api/auth/config', async () => {
    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const supabaseAnonKey = (
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      ''
    ).trim();
    return {
      configured: Boolean(supabaseUrl && supabaseAnonKey),
      supabaseUrl,
      supabaseAnonKey,
    };
  });

  app.get('/api/auth/me', async (req) => {
    const token = extractBearerToken(req.headers.authorization);
    const verified = await authService.verifyToken(token);
    if (!verified) {
      return {
        authenticated: false,
        authEnabled: authService.enabled,
        profile: null,
      };
    }
    const profile = await pokerEloStore.ensureProfile(verified);
    return {
      authenticated: true,
      authEnabled: authService.enabled,
      profile,
    };
  });

  app.patch<{ Body: { displayName?: string } }>('/api/auth/profile', async (req, reply) => {
    const token = extractBearerToken(req.headers.authorization);
    const verified = await authService.verifyToken(token);
    if (!verified) {
      return reply.code(401).send({ error: 'unauthorized' });
    }
    try {
      await pokerEloStore.ensureProfile(verified);
      const profile = await pokerEloStore.updateDisplayName(
        verified.id,
        String(req.body?.displayName ?? ''),
      );
      return { profile };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'invalid_name',
      });
    }
  });

  // Poker ELO Leaderboard & Match History endpoints
  app.get<{ Querystring: { limit?: string } }>('/api/poker/leaderboard', async (req) => {
    const token = extractBearerToken(req.headers.authorization);
    const verified = await authService.verifyToken(token);
    const limit = Number(req.query?.limit) || 50;
    return pokerEloStore.getLeaderboard(limit, verified?.id ?? null);
  });

  app.get('/api/poker/history', async (req, reply) => {
    const token = extractBearerToken(req.headers.authorization);
    const verified = await authService.verifyToken(token);
    if (!verified) {
      return reply.code(401).send({ error: 'unauthorized' });
    }
    const matches = await pokerEloStore.getPlayerHistory(verified.id, 20);
    return { matches };
  });

  // Multi-game Hall of Fame & Solo High-Score submission (All-Time + Monthly Seasons)
  app.get<{ Querystring: { game?: string; season?: string; limit?: string } }>(
    '/api/hall-of-fame',
    async (req, reply) => {
      const gameParam = String(req.query?.game ?? 'all').trim();
      if (!isValidHallFilter(gameParam)) {
        return reply.code(400).send({ error: 'invalid_game' });
      }
      const seasonParam = String(req.query?.season ?? 'all').trim();
      if (!isValidSeasonFilter(seasonParam)) {
        return reply.code(400).send({ error: 'invalid_season' });
      }
      const token = extractBearerToken(req.headers.authorization);
      const verified = await authService.verifyToken(token);
      const limit = Number(req.query?.limit) || 50;
      return hallOfFame.getHallOfFame(gameParam, limit, verified?.id ?? null, seasonParam);
    },
  );

  app.post<{ Body: { gameId?: string; score?: number } }>(
    '/api/hall-of-fame/score',
    async (req, reply) => {
      const token = extractBearerToken(req.headers.authorization);
      const verified = await authService.verifyToken(token);
      if (!verified) {
        return reply.code(401).send({ error: 'unauthorized' });
      }
      const gameId = String(req.body?.gameId ?? '');
      const score = Number(req.body?.score ?? 0);
      if (!isSoloGame(gameId)) {
        return reply.code(400).send({ error: 'invalid_solo_game' });
      }
      try {
        const result = await hallOfFame.submitSoloScore(verified, gameId, score);
        return { ok: true, ...result };
      } catch (err) {
        return reply.code(400).send({
          error: err instanceof Error ? err.message : 'invalid_score',
        });
      }
    },
  );

  // Public Live Waiting Rooms for Game Hub (excludes hidden Poker; only open lobbies with available seats)
  const PUBLIC_ROOM_MAX_PLAYERS: Record<string, number> = {
    monopoly: 4,
    battleship: 2,
    'harbor-race': 4,
    manifest: 6,
  };

  app.get('/api/rooms/public', async () => {
    const live = getLiveAdminOverview();
    const rooms = live.rooms
      .filter((r) => {
        if (r.gameId === 'poker') return false;
        if (!gameConfigStore.isEnabled(r.gameId)) return false;
        if (r.status !== 'lobby') return false;
        if (r.humanCount < 1) return false;
        const maxPlayers = PUBLIC_ROOM_MAX_PLAYERS[r.gameId] ?? 4;
        return r.players.length < maxPlayers;
      })
      .map((r) => {
        const host = r.players.find((p) => !p.isBot) ?? r.players[0];
        const maxPlayers = PUBLIC_ROOM_MAX_PLAYERS[r.gameId] ?? 4;
        return {
          gameId: r.gameId,
          roomId: r.roomId,
          hostName: host?.name ?? 'Captain',
          playerCount: r.players.length,
          maxPlayers,
          humanCount: r.humanCount,
          botCount: r.botCount,
          joinPath: `/${r.gameId}?room=${encodeURIComponent(r.roomId)}`,
        };
      });
    return {
      onlineSockets: live.onlineSockets,
      rooms,
    };
  });

  // Public Player Search & Player Profile endpoints (view own profile or any other player's profile)
  app.get<{ Querystring: { q?: string; limit?: string } }>(
    '/api/players/search',
    async (req) => {
      const q = String(req.query?.q ?? '').trim();
      const limit = Number(req.query?.limit) || 16;
      const players = await hallOfFame.searchPlayers(q, limit);
      return { players };
    },
  );

  app.get('/api/profile/me', async (req, reply) => {
    const token = extractBearerToken(req.headers.authorization);
    const verified = await authService.verifyToken(token);
    if (!verified) {
      return reply.code(401).send({ error: 'unauthorized' });
    }
    await pokerEloStore.ensureProfile(verified);
    const payload = await hallOfFame.getPlayerProfile(verified.id, verified.id);
    if (!payload) {
      return reply.code(404).send({ error: 'profile_not_found' });
    }
    return payload;
  });

  app.get<{ Params: { userId: string } }>(
    '/api/profile/:userId',
    async (req, reply) => {
      const targetId = String(req.params.userId ?? '').trim();
      if (!targetId) {
        return reply.code(400).send({ error: 'invalid_user_id' });
      }
      const token = extractBearerToken(req.headers.authorization);
      const verified = await authService.verifyToken(token);
      if (verified && verified.id === targetId) {
        await pokerEloStore.ensureProfile(verified);
      }
      const payload = await hallOfFame.getPlayerProfile(targetId, verified?.id ?? null);
      if (!payload) {
        return reply.code(404).send({ error: 'profile_not_found' });
      }
      return payload;
    },
  );

  // Mutable references populated once Socket.IO namespaces are registered below
  let getLiveAdminOverview: () => { onlineSockets: number; rooms: AdminRoomSummary[] } = () => ({
    onlineSockets: 0,
    rooms: [],
  });
  let forceCloseAnyRoom: (gameId: string, roomId: string) => boolean = () => false;

  // Admin session check (supports both Google Admin via ADMIN_EMAILS & fallback x-admin-key)
  app.get('/api/admin/session', async (req) => {
    return adminAuth.authenticate(req.headers);
  });

  // Admin live server overview, services & active rooms
  app.get('/api/admin/overview', async (req, reply) => {
    const authRes = await adminAuth.authenticate(req.headers);
    if (!authRes.authorized) {
      return reply.code(401).send({ error: 'Unauthorized admin access' });
    }
    const live = getLiveAdminOverview();
    const mem = process.memoryUsage();
    const roomsByGame: Record<string, number> = {
      monopoly: 0,
      battleship: 0,
      'harbor-race': 0,
      poker: 0,
      manifest: 0,
    };
    for (const r of live.rooms) {
      roomsByGame[r.gameId] = (roomsByGame[r.gameId] ?? 0) + 1;
    }
    return {
      auth: authRes,
      server: {
        uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
        startedAt: new Date(serverStartedAt).toISOString(),
        nodeVersion: process.version,
        memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
        memoryHeapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        memoryHeapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
        onlineSockets: live.onlineSockets,
        totalActiveRooms: live.rooms.length,
        roomsByGame,
      },
      services: {
        supabaseConfigured: Boolean(authService.client),
        storageMode: authService.client ? 'supabase' : 'local',
        googleAuthEnabled: authService.enabled,
        googleAdminConfigured: adminAuth.googleAdminConfigured,
        adminEmailsCount: adminAuth.adminEmailsCount,
      },
      games: gameConfigStore.getAll(),
      rooms: live.rooms,
    };
  });

  // Admin game toggle endpoints
  app.get('/api/admin/games', async (req, reply) => {
    const authRes = await adminAuth.authenticate(req.headers);
    if (!authRes.authorized) {
      return reply.code(401).send({ error: 'Invalid admin key' });
    }
    return { games: gameConfigStore.getAll() };
  });

  app.post<{ Body: { enabled?: boolean } }>(
    '/api/admin/games/bulk',
    async (req, reply) => {
      const authRes = await adminAuth.authenticate(req.headers);
      if (!authRes.authorized) {
        return reply.code(401).send({ error: 'Unauthorized admin access' });
      }
      if (typeof req.body?.enabled !== 'boolean') {
        return reply.code(400).send({ error: 'Body must include boolean enabled' });
      }
      for (const id of Object.keys(gameConfigStore.getAll())) {
        gameConfigStore.setEnabled(id, req.body.enabled);
      }
      return { games: gameConfigStore.getAll() };
    },
  );

  app.patch<{ Params: { gameId: string }; Body: { enabled?: boolean } }>(
    '/api/admin/games/:gameId',
    async (req, reply) => {
      const authRes = await adminAuth.authenticate(req.headers);
      if (!authRes.authorized) {
        return reply.code(401).send({ error: 'Invalid admin key' });
      }
      const { gameId } = req.params;
      if (typeof req.body?.enabled !== 'boolean') {
        return reply.code(400).send({ error: 'Body must include boolean enabled' });
      }
      try {
        const entry = gameConfigStore.setEnabled(gameId, req.body.enabled);
        return { gameId, ...entry, games: gameConfigStore.getAll() };
      } catch (err) {
        return reply.code(404).send({
          error: err instanceof Error ? err.message : 'Unknown game',
        });
      }
    }
  );

  // Admin force-close stuck room
  app.delete<{ Params: { gameId: string; roomId: string } }>(
    '/api/admin/rooms/:gameId/:roomId',
    async (req, reply) => {
      const authRes = await adminAuth.authenticate(req.headers);
      if (!authRes.authorized) {
        return reply.code(401).send({ error: 'Unauthorized admin access' });
      }
      const closed = forceCloseAnyRoom(req.params.gameId, req.params.roomId);
      if (!closed) {
        return reply.code(404).send({ error: 'Room not found' });
      }
      return { ok: true, gameId: req.params.gameId, roomId: req.params.roomId };
    },
  );

  // Admin Hall of Fame & ELO rating management
  app.get<{ Querystring: { game?: string; search?: string } }>(
    '/api/admin/ratings',
    async (req, reply) => {
      const authRes = await adminAuth.authenticate(req.headers);
      if (!authRes.authorized) {
        return reply.code(401).send({ error: 'Unauthorized admin access' });
      }
      const gameParam = String(req.query?.game ?? 'all').trim();
      if (!isValidHallFilter(gameParam)) {
        return reply.code(400).send({ error: 'invalid_game' });
      }
      const ratings = await hallOfFame.adminListRatings(
        gameParam,
        String(req.query?.search ?? ''),
      );
      return { ratings, storageMode: authService.client ? 'supabase' : 'local' };
    },
  );

  app.patch<{
    Body: { userId?: string; gameId?: string; elo?: number; bestScore?: number; reset?: boolean };
  }>('/api/admin/ratings', async (req, reply) => {
    const authRes = await adminAuth.authenticate(req.headers);
    if (!authRes.authorized) {
      return reply.code(401).send({ error: 'Unauthorized admin access' });
    }
    const userId = String(req.body?.userId ?? '').trim();
    const gameId = String(req.body?.gameId ?? '').trim() as GameId;
    if (!userId || !(ALL_GAMES as readonly string[]).includes(gameId)) {
      return reply.code(400).send({ error: 'invalid_target' });
    }
    try {
      await hallOfFame.adminUpdateRating(userId, gameId, {
        elo: req.body?.elo,
        bestScore: req.body?.bestScore,
        reset: req.body?.reset,
      });
      return { ok: true };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'update_failed',
      });
    }
  });

  app.delete<{ Body: { userId?: string; gameId?: string } }>(
    '/api/admin/ratings',
    async (req, reply) => {
      const authRes = await adminAuth.authenticate(req.headers);
      if (!authRes.authorized) {
        return reply.code(401).send({ error: 'Unauthorized admin access' });
      }
      const userId = String(req.body?.userId ?? '').trim();
      const gameId = String(req.body?.gameId ?? '').trim() as GameId;
      if (!userId || !(ALL_GAMES as readonly string[]).includes(gameId)) {
        return reply.code(400).send({ error: 'invalid_target' });
      }
      try {
        await hallOfFame.adminDeleteRating(userId, gameId);
        return { ok: true };
      } catch (err) {
        return reply.code(400).send({
          error: err instanceof Error ? err.message : 'delete_failed',
        });
      }
    },
  );

  // Network info for LAN multiplayer
  app.get('/api/network-info', async () => {
    const PORT = Number(process.env.PORT) || 3000;
    const lanIp = getLocalIpAddress();
    return {
      lanIp,
      port: PORT,
      lanUrl: `http://${lanIp}:${PORT}`,
    };
  });

  // Serve Client Build (if exists)
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  const indexHtmlPath = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(clientDistPath)) {
    const cachedIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf-8')
      : null;

    const sendSpaHtml = (req: { url: string; headers: Record<string, string | string[] | undefined>; protocol?: string }, reply: any) => {
      if (!cachedIndexHtml) {
        return reply
          .header('Cache-Control', 'no-cache, no-store, must-revalidate')
          .sendFile('index.html');
      }
      const origin = resolveRequestOrigin(req.headers, req.protocol || 'http');
      const meta = resolveShareMeta(req.url, origin);
      const html = injectShareMeta(cachedIndexHtml, meta);
      return reply
        .type('text/html; charset=utf-8')
        .header('Cache-Control', 'no-cache, no-store, must-revalidate')
        .send(html);
    };

    await app.register(fastifyStatic, {
      root: clientDistPath,
      prefix: '/',
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (filePath.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=3600');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (
          filePath.includes(`${path.sep}images${path.sep}`) ||
          filePath.includes(`${path.sep}models${path.sep}`) ||
          filePath.includes(`${path.sep}icons${path.sep}`)
        ) {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    });

    app.get('/', (req, reply) => sendSpaHtml(req, reply));

    app.setNotFoundHandler((req, reply) => {
      const urlPath = req.url.split('?')[0];
      if (
        urlPath.startsWith('/assets/') ||
        urlPath.startsWith('/images/') ||
        urlPath.startsWith('/icons/') ||
        urlPath.startsWith('/models/') ||
        urlPath.startsWith('/api/') ||
        /\.(js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|glb|woff2?|webmanifest)$/i.test(urlPath)
      ) {
        return reply.code(404).send({ error: 'Not Found' });
      }
      return sendSpaHtml(req, reply);
    });
  }

  // Setup Socket.io on Fastify's raw http server
  const { io, roomManager: monopolyRooms } = setupSocketServer(app.server, {
    isEnabled: () => gameConfigStore.isEnabled('monopoly'),
    auth: authService,
    hallOfFame,
  });
  let pokerRooms: PokerRooms | null = null;
  app.server.once(
    'close',
    registerPokerSocket(io, () => gameConfigStore.isEnabled('poker'), {
      auth: authService,
      eloStore: pokerEloStore,
      hallOfFame,
      onManager: (m) => {
        pokerRooms = m;
      },
    }),
  );
  let manifestRooms: ManifestRooms | null = null;
  app.server.once('close', registerManifestSocket(io, {
    isEnabled: () => gameConfigStore.isEnabled('manifest'),
    auth: authService,
    hallOfFame,
    onManager: (m) => {
      manifestRooms = m;
    },
  }));
  const { roomManager: battleshipRooms } = registerBattleshipSocket(io, {
    isEnabled: () => gameConfigStore.isEnabled('battleship'),
    auth: authService,
    hallOfFame,
  });
  const { roomManager: harborRaceRooms } = registerHarborRaceSocket(io, {
    isEnabled: () => gameConfigStore.isEnabled('harbor-race'),
    auth: authService,
    hallOfFame,
  });
  app.server.once('close', () => harborRaceRooms.disposeAll());

  getLiveAdminOverview = () => {
    const rooms: AdminRoomSummary[] = [
      ...monopolyRooms.listAdminRooms(),
      ...battleshipRooms.listAdminRooms(),
      ...harborRaceRooms.listAdminRooms(),
    ];
    if (pokerRooms) {
      for (const r of pokerRooms.rooms.values()) {
        const players = r.members.map((m) => ({
          name: m.name,
          isBot: Boolean(m.bot),
          isOnline: Boolean(m.socket) || Boolean(m.bot),
        }));
        const status: 'lobby' | 'playing' | 'finished' =
          !r.state || r.state.phase === 'lobby'
            ? 'lobby'
            : r.eloSettled
              ? 'finished'
              : 'playing';
        rooms.push({
          gameId: 'poker',
          roomId: r.code,
          status,
          humanCount: players.filter((p) => !p.isBot).length,
          botCount: players.filter((p) => p.isBot).length,
          spectatorCount: 0,
          players,
        });
      }
    }
    if (manifestRooms) {
      for (const r of manifestRooms.rooms.values()) {
        const players = r.members.map((m) => ({
          name: m.name,
          isBot: Boolean(m.bot),
          isOnline: Boolean(m.socket) || Boolean(m.bot),
        }));
        const status: 'lobby' | 'playing' | 'finished' = !r.game
          ? 'lobby'
          : r.game.phase === 'finished'
            ? 'finished'
            : 'playing';
        rooms.push({
          gameId: 'manifest',
          roomId: r.code,
          status,
          humanCount: players.filter((p) => !p.isBot).length,
          botCount: players.filter((p) => p.isBot).length,
          spectatorCount: 0,
          players,
        });
      }
    }
    const onlineSockets = io.engine?.clientsCount ?? 0;
    return { onlineSockets, rooms };
  };

  forceCloseAnyRoom = (gameId, roomId) => {
    const clean = roomId.trim().toUpperCase();
    if (gameId === 'monopoly') {
      const closed = monopolyRooms.forceCloseRoom(clean);
      if (closed) io.to(clean).emit('room:kicked');
      return closed;
    }
    if (gameId === 'battleship') {
      return battleshipRooms.forceCloseRoom(clean);
    }
    if (gameId === 'harbor-race') {
      return harborRaceRooms.forceCloseRoom(clean);
    }
    if (gameId === 'poker' && pokerRooms) {
      const room = pokerRooms.rooms.get(clean);
      if (!room) return false;
      for (const m of room.members) {
        if (m.socket) io.of('/poker').to(m.socket).emit('replaced');
      }
      pokerRooms.dispose(room);
      return true;
    }
    if (gameId === 'manifest' && manifestRooms) {
      const room = manifestRooms.rooms.get(clean);
      if (!room) return false;
      for (const m of room.members) {
        if (m.socket) io.of('/manifest').to(m.socket).emit('replaced');
      }
      manifestRooms.dispose(room);
      return true;
    }
    return false;
  };

  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';

  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`🚢 ONE Monopoly Server is navigating at http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
