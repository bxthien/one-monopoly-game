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
  HallOfFameService,
  isSoloGame,
  isValidHallFilter,
} from './hallOfFame.js';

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

  const app = fastify({ logger: true });
  const adminKey = process.env.ADMIN_KEY || 'one-admin';
  const gamesConfigPath =
    process.env.GAMES_CONFIG_PATH || path.resolve(__dirname, '../data/games-config.json');
  const pokerEloPath =
    process.env.POKER_ELO_PATH || path.resolve(__dirname, '../data/poker-elo.json');
  const hallOfFamePath =
    process.env.HALL_OF_FAME_PATH || path.resolve(__dirname, '../data/hall-of-fame.json');
  const gameConfigStore = new GameConfigStore(['monopoly', 'battleship', 'harbor-stack', 'harbor-race', 'fleet-merge', 'cargo-balance', 'poker', 'manifest'], gamesConfigPath);
  const authService = createSupabaseAuthService();
  const pokerEloStore = createPokerEloStore(authService.client, pokerEloPath);
  const hallOfFame = new HallOfFameService(authService.client, hallOfFamePath, pokerEloPath);

  await app.register(fastifyCors, {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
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

  // Multi-game Hall of Fame & Solo High-Score submission
  app.get<{ Querystring: { game?: string; limit?: string } }>(
    '/api/hall-of-fame',
    async (req, reply) => {
      const gameParam = String(req.query?.game ?? 'all').trim();
      if (!isValidHallFilter(gameParam)) {
        return reply.code(400).send({ error: 'invalid_game' });
      }
      const token = extractBearerToken(req.headers.authorization);
      const verified = await authService.verifyToken(token);
      const limit = Number(req.query?.limit) || 50;
      return hallOfFame.getHallOfFame(gameParam, limit, verified?.id ?? null);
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

  // Admin game toggle endpoints
  app.get('/api/admin/games', async (req, reply) => {
    const provided = String(req.headers['x-admin-key'] ?? '');
    if (provided !== adminKey) {
      return reply.code(401).send({ error: 'Invalid admin key' });
    }
    return { games: gameConfigStore.getAll() };
  });

  app.patch<{ Params: { gameId: string }; Body: { enabled?: boolean } }>(
    '/api/admin/games/:gameId',
    async (req, reply) => {
      const provided = String(req.headers['x-admin-key'] ?? '');
      if (provided !== adminKey) {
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
  const { io } = setupSocketServer(app.server, {
    isEnabled: () => gameConfigStore.isEnabled('monopoly'),
    auth: authService,
    hallOfFame,
  });
  app.server.once(
    'close',
    registerPokerSocket(io, () => gameConfigStore.isEnabled('poker'), {
      auth: authService,
      eloStore: pokerEloStore,
    }),
  );
  app.server.once('close', registerManifestSocket(io, {
    isEnabled: () => gameConfigStore.isEnabled('manifest'), auth: authService, hallOfFame,
  }));
  registerBattleshipSocket(io, {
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
